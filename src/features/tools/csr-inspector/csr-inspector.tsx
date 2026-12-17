"use client";

import {
  Clipboard,
  Download,
  FileKey2,
  FileUp,
  Play,
  ShieldAlert,
  ShieldCheck,
  Square,
  Trash2,
} from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { useToolExecutionHistory } from "@/components/layout/tool-history-provider";
import { useToolTextOutput } from "@/components/layout/tool-workspace-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { WorkspaceTextarea as Textarea } from "@/features/tools/workspace-fields";
import type { Locale } from "@/lib/i18n/config";
import { formatLocalizedCopy } from "@/lib/i18n/copy";
import {
  csrInspectorCopyFor,
  csrInspectorErrorCopyFor,
  csrInspectorFindingCopyFor,
} from "@/lib/i18n/tool-copy/csr-inspector";
import type {
  CsrFinding,
  CsrInspectionRequest,
  CsrInspectionResult,
} from "@/lib/tools/csr/types";
import { csrInputByteLimit } from "@/lib/tools/csr/types";
import type { ToolError, ToolExecutor } from "@/lib/tools/types";
import { copyText, downloadText } from "../text/text-tool-shared";
import { csrWorkerExecutor } from "./worker-executor";
import { ToolErrorAlert } from "../tool-feedback-shared";

function findingMessage(finding: CsrFinding, locale: Locale) {
  const copy = csrInspectorFindingCopyFor(locale);
  const detail = finding.details ?? {};
  switch (finding.code) {
    case "WEAK_SIGNATURE_HASH":
      return formatLocalizedCopy(copy.WEAK_SIGNATURE_HASH, {
        algorithm: String(detail.algorithm ?? ""),
      });
    case "WEAK_RSA_KEY":
      return formatLocalizedCopy(copy.WEAK_RSA_KEY, {
        bits: String(detail.bits ?? 0),
      });
    case "UNSUPPORTED_PUBLIC_KEY":
      return formatLocalizedCopy(copy.UNSUPPORTED_PUBLIC_KEY, {
        algorithm: String(detail.algorithm ?? "unknown"),
      });
    case "UNKNOWN_CRITICAL_EXTENSION":
    case "DUPLICATE_EXTENSION":
      return formatLocalizedCopy(copy[finding.code], {
        oid: String(detail.oid ?? "unknown"),
      });
    default:
      return copy[finding.code];
  }
}

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  const errors = csrInspectorErrorCopyFor(locale);
  if (error.code === "CANCELLED") return errors.cancelled;
  if (error.path === "timeout") return errors.timeout;
  if (error.path === "worker") return errors.worker;
  if (error.code === "LIMIT_EXCEEDED") return errors.limitExceeded;
  if (error.code === "EMPTY_INPUT") return errors.emptyInput;
  if (error.message.includes("Private keys")) return errors.privateKey;
  if (error.message.includes("certificates")) return errors.certificate;
  if (error.message.includes("Multiple")) return errors.multiple;
  if (error.message.includes("Web Crypto")) return errors.webCrypto;
  return errors.fallback;
}

function keyDescription(result: CsrInspectionResult) {
  const key = result.report.publicKey;
  if (key.kind === "rsa") return `RSA ${key.modulusLength ?? "?"}`;
  if (key.kind === "ec") return `EC ${key.namedCurve ?? "?"}`;
  return key.name;
}

export function CsrInspector({
  locale,
  executor = csrWorkerExecutor,
}: {
  locale: Locale;
  executor?: ToolExecutor<CsrInspectionRequest, CsrInspectionResult>;
}) {
  const copy = csrInspectorCopyFor(locale);
  const errors = csrInspectorErrorCopyFor(locale);
  const [source, setSource] = React.useState("");
  const [file, setFile] = React.useState<{
    name: string;
    bytes: Uint8Array<ArrayBuffer>;
  } | null>(null);
  const [result, setResult] = React.useState<CsrInspectionResult | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [running, setRunning] = React.useState(false);
  const fileRef = React.useRef<HTMLInputElement>(null);
  const controllerRef = React.useRef<AbortController | null>(null);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  useToolTextOutput(result?.reportJson ?? "");

  React.useEffect(() => () => controllerRef.current?.abort(), []);
  React.useEffect(
    () =>
      registerRestore({
        kind: "csr-inspector",
        hasContent: () => Boolean(source || file || result),
        restore: (snapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "csr-inspector" ||
            !snapshot.state ||
            typeof snapshot.state !== "object"
          )
            return;
          const state = snapshot.state as Record<string, unknown>;
          if (typeof state.normalizedPem !== "string") return;
          setSource(state.normalizedPem);
          setFile(null);
          const restored = state.result as CsrInspectionResult | undefined;
          setResult(
            restored &&
              typeof restored.reportJson === "string" &&
              typeof restored.normalizedPem === "string"
              ? restored
              : null,
          );
          setError(null);
        },
      }),
    [file, registerRestore, result, source],
  );

  function resetResult() {
    setResult(null);
    setError(null);
  }

  async function inspect() {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setRunning(true);
    setError(null);
    const startedAt = Date.now();
    const next = await executor.execute(
      {
        source: file
          ? { kind: "file", bytes: file.bytes, fileName: file.name }
          : { kind: "text", text: source },
      },
      { signal: controller.signal },
    );
    if (controller.signal.aborted) return;
    setRunning(false);
    if (!next.ok) {
      setResult(null);
      if (next.error.code !== "CANCELLED")
        setError(localizedError(next.error, locale));
      return;
    }
    setResult(next.value);
    await recordSuccess({
      action: "analyze",
      startedAt,
      input: { sourceFormat: next.value.report.sourceFormat },
      output: {
        signatureStatus: next.value.report.signature.status,
        warningCount: next.value.report.findings.filter(
          (item) => item.severity === "warning",
        ).length,
      },
      detail: `${keyDescription(next.value)} · ${next.value.report.subject.displayName || "unnamed"}`,
      snapshot: {
        version: 1,
        kind: "csr-inspector",
        state: { normalizedPem: next.value.normalizedPem, result: next.value },
      },
    });
  }

  async function chooseFile(event: React.ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0];
    event.target.value = "";
    if (!selected) return;
    if (selected.size > csrInputByteLimit) {
      toast.error(errors.fileTooLarge);
      return;
    }
    try {
      setFile({
        name: selected.name,
        bytes: new Uint8Array(await selected.arrayBuffer()),
      });
      setSource("");
      resetResult();
    } catch {
      toast.error(errors.fileReadFailed);
    }
  }

  function clear() {
    controllerRef.current?.abort();
    setRunning(false);
    setSource("");
    setFile(null);
    setResult(null);
    setError(null);
  }

  const warningCount =
    result?.report.findings.filter((item) => item.severity === "warning")
      .length ?? 0;
  const signatureStatus = result
    ? result.report.signature.status === "valid"
      ? copy.valid
      : result.report.signature.status === "invalid"
        ? copy.invalid
        : copy.indeterminate
    : "";

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-muted/20 flex flex-wrap items-center gap-2 border-b p-3">
        <Button
          size="sm"
          variant="outline"
          onClick={() => fileRef.current?.click()}
        >
          <FileUp /> {copy.chooseFile}
        </Button>
        <input
          ref={fileRef}
          type="file"
          className="sr-only"
          accept=".pem,.csr,.der,application/pkcs10,text/plain,application/octet-stream"
          aria-label={copy.chooseFile}
          onChange={(event) => void chooseFile(event)}
        />
        <Button
          size="sm"
          disabled={running || (!file && !source.trim())}
          onClick={() => void inspect()}
        >
          <Play /> {copy.inspect}
        </Button>
        {running ? (
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              controllerRef.current?.abort();
              setRunning(false);
            }}
          >
            <Square /> {copy.cancel}
          </Button>
        ) : null}
        <Button size="sm" variant="ghost" onClick={clear}>
          <Trash2 /> {copy.clear}
        </Button>
        <div className="ml-auto flex flex-wrap gap-1">
          <Button
            size="sm"
            variant="ghost"
            disabled={!result}
            onClick={() => result && void copyText(result.reportJson, locale)}
          >
            <Clipboard /> {copy.copyReport}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={!result}
            onClick={() =>
              result &&
              downloadText(
                result.reportJson,
                "csr-report.json",
                "application/json;charset=utf-8",
              )
            }
          >
            <Download /> {copy.downloadReport}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={!result}
            onClick={() =>
              result &&
              downloadText(
                result.normalizedPem,
                "request.csr.pem",
                "application/pkcs10",
              )
            }
          >
            <Download /> {copy.downloadPem}
          </Button>
        </div>
      </div>

      <div className="border-b px-3 py-2 text-xs">
        <p className="font-medium text-amber-700 dark:text-amber-300">
          {copy.privacy}
        </p>
        <p className="text-muted-foreground mt-1">{copy.offline}</p>
      </div>
      {error ? <ToolErrorAlert variant="inline">{error}</ToolErrorAlert> : null}

      <div className="grid flex-1 lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)] lg:divide-x">
        <section className="min-w-0 p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <label htmlFor="csr-source" className="text-xs font-semibold">
              {copy.input}
            </label>
            {file ? (
              <Button
                size="sm"
                variant="ghost"
                aria-label={copy.removeFile}
                onClick={() => {
                  setFile(null);
                  resetResult();
                }}
              >
                <Trash2 /> {copy.removeFile}
              </Button>
            ) : null}
          </div>
          {file ? (
            <div className="bg-muted/30 rounded-md border p-3 text-xs">
              <FileKey2 className="mb-2 size-5" />
              <span>{copy.selectedFile}: </span>
              <span className="font-mono break-all">{file.name}</span>
              <p className="text-muted-foreground mt-1">
                {file.bytes.byteLength.toLocaleString()} bytes
              </p>
            </div>
          ) : (
            <Textarea
              id="csr-source"
              aria-label={copy.input}
              className="min-h-[32rem] resize-y font-mono text-xs break-all"
              placeholder={copy.placeholder}
              spellCheck={false}
              value={source}
              onChange={(event) => {
                setSource(event.target.value);
                resetResult();
              }}
            />
          )}
        </section>

        <section
          className="min-w-0 space-y-3 p-3"
          aria-label={copy.localFindings}
        >
          {!result ? (
            <p className="text-muted-foreground text-sm">{copy.empty}</p>
          ) : (
            <>
              <div className="rounded-md border p-3">
                <div className="flex flex-wrap items-center gap-2">
                  {warningCount ? (
                    <ShieldAlert className="size-4 text-amber-600" />
                  ) : (
                    <ShieldCheck className="size-4 text-emerald-600" />
                  )}
                  <h2 className="text-sm font-semibold">
                    {copy.localFindings}
                  </h2>
                  <Badge variant={warningCount ? "outline" : "secondary"}>
                    {warningCount
                      ? `${warningCount} ${copy.warnings}`
                      : copy.noWarnings}
                  </Badge>
                  <Badge variant="outline">{signatureStatus}</Badge>
                  <Badge variant="outline">{keyDescription(result)}</Badge>
                </div>
                <p className="text-muted-foreground mt-2 text-xs">
                  {copy.policyNotice}
                </p>
              </div>

              <ReportSection title={copy.identity}>
                <ReportRow
                  label={copy.subject}
                  value={result.report.subject.displayName || copy.none}
                />
              </ReportSection>

              <ReportSection title={copy.cryptography}>
                <ReportRow
                  label={copy.signature}
                  value={[
                    result.report.signature.name,
                    result.report.signature.hash,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                />
                <ReportRow
                  label={copy.signatureStatus}
                  value={signatureStatus}
                />
                <ReportRow
                  label={copy.publicKey}
                  value={keyDescription(result)}
                />
                <FingerprintRow
                  locale={locale}
                  label={copy.csrFingerprint}
                  value={result.report.fingerprints.csrSha256}
                />
                <FingerprintRow
                  locale={locale}
                  label={copy.spkiFingerprint}
                  value={result.report.fingerprints.spkiSha256}
                />
              </ReportSection>

              <ReportSection title={copy.attributes}>
                <ReportRow
                  label={copy.attributes}
                  value={
                    result.report.attributes
                      .map(
                        (item) =>
                          `${item.name ?? item.oid} · ${item.valueCount} value${item.valueCount === 1 ? "" : "s"}${item.sensitive ? " · redacted" : ""}`,
                      )
                      .join("\n") || copy.none
                  }
                  mono
                />
                <ReportRow
                  label={copy.challengePassword}
                  value={
                    result.report.challengePassword.present
                      ? copy.presentRedacted
                      : copy.notPresent
                  }
                />
              </ReportSection>

              <ReportSection title={copy.requestedExtensions}>
                <ReportRow
                  label={copy.sans}
                  value={
                    result.report.requestedExtensions.subjectAlternativeNames
                      .map(
                        (item) => `${item.type.toUpperCase()}: ${item.value}`,
                      )
                      .join("\n") || copy.none
                  }
                  mono
                />
                <ReportRow
                  label={copy.keyUsage}
                  value={
                    result.report.requestedExtensions.keyUsage.join(", ") ||
                    copy.none
                  }
                />
                <ReportRow
                  label={copy.extendedKeyUsage}
                  value={
                    result.report.requestedExtensions.extendedKeyUsage
                      .map((item) => item.name ?? item.oid)
                      .join(", ") || copy.none
                  }
                />
                <ReportRow
                  label={copy.constraints}
                  value={
                    result.report.requestedExtensions.basicConstraints
                      ? `${result.report.requestedExtensions.basicConstraints.ca ? copy.ca : copy.endEntity}${result.report.requestedExtensions.basicConstraints.pathLength === undefined ? "" : ` · pathLen ${result.report.requestedExtensions.basicConstraints.pathLength}`}`
                      : copy.none
                  }
                />
                <ReportRow
                  label={copy.unknownExtensions}
                  value={
                    result.report.requestedExtensions.unknown
                      .map(
                        (item) =>
                          `${item.oid}${item.critical ? " (critical)" : ""}`,
                      )
                      .join(", ") || copy.none
                  }
                />
              </ReportSection>

              <ReportSection title={copy.localFindings}>
                <ul className="space-y-2 sm:col-span-2">
                  {result.report.findings.map((finding, index) => (
                    <li
                      key={`${finding.code}-${index}`}
                      className={
                        finding.severity === "warning"
                          ? "rounded-md border border-amber-500/30 bg-amber-500/5 p-2 text-xs text-amber-800 dark:text-amber-200"
                          : "bg-muted/30 text-muted-foreground rounded-md border p-2 text-xs"
                      }
                    >
                      <span className="font-mono text-[10px]">
                        {finding.code}
                      </span>
                      <p className="mt-1">{findingMessage(finding, locale)}</p>
                    </li>
                  ))}
                </ul>
              </ReportSection>
            </>
          )}
        </section>
      </div>
    </div>
  );
}

function ReportSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-md border p-3">
      <h3 className="mb-3 text-sm font-semibold">{title}</h3>
      <dl className="grid gap-x-4 gap-y-2 text-xs sm:grid-cols-[auto_1fr]">
        {children}
      </dl>
    </section>
  );
}

function ReportRow({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd
        className={`${mono ? "font-mono" : ""} break-all whitespace-pre-wrap`}
      >
        {value}
      </dd>
    </>
  );
}

function FingerprintRow({
  locale,
  label,
  value,
}: {
  locale: Locale;
  label: string;
  value: string;
}) {
  const copy = csrInspectorCopyFor(locale);
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="flex min-w-0 items-start gap-1">
        <span className="min-w-0 flex-1 font-mono break-all">{value}</span>
        <Button
          size="icon"
          variant="ghost"
          className="size-7 shrink-0"
          aria-label={`${copy.copyPrefix} ${label}`}
          onClick={() => void copyText(value, locale)}
        >
          <Clipboard />
        </Button>
      </dd>
    </>
  );
}
