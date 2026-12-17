"use client";

import {
  Clipboard,
  Download,
  Eye,
  EyeOff,
  FileUp,
  Play,
  Square,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import * as React from "react";
import { toast } from "sonner";

import { useToolTextOutput } from "@/components/layout/tool-workspace-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { WorkspaceTextarea } from "@/features/tools/workspace-fields";
import type { Locale } from "@/lib/i18n/config";
import {
  pemDerConverterArtifactCopyFor,
  pemDerConverterCopyFor,
  pemDerConverterErrorCopyFor,
  pemDerConverterRoleCopyFor,
} from "@/lib/i18n/tool-copy/pem-der-converter";
import type {
  PkiArtifactType,
  PkiFormatRequest,
  PkiFormatResult,
} from "@/lib/tools/pki-format/types";
import { pkiFormatInputByteLimit } from "@/lib/tools/pki-format/types";
import { getToolHref } from "@/lib/tools/registry";
import type { ToolError, ToolExecutor } from "@/lib/tools/types";
import { downloadBytes } from "../download-shared";
import { copyText, downloadText } from "../text/text-tool-shared";
import { pemDerWorkerExecutor } from "./worker-executor";
import { ToolErrorAlert } from "../tool-feedback-shared";

type ConvertedResult = Extract<PkiFormatResult, { status: "converted" }>;

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  const errors = pemDerConverterErrorCopyFor(locale);
  if (error.code === "CANCELLED") return errors.cancelled;
  if (error.path === "timeout") return errors.timeout;
  if (error.path === "worker") return errors.worker;
  if (error.code === "LIMIT_EXCEEDED") return errors.limitExceeded;
  if (error.code === "EMPTY_INPUT") return errors.emptyInput;
  if (error.message.includes("Encrypted private"))
    return errors.encryptedPrivate;
  if (error.message.includes("PKCS#1") || error.message.includes("SEC1")) {
    return errors.legacyKey;
  }
  if (error.message.includes("single PEM")) return errors.multiplePem;
  if (error.path === "artifactHint") return errors.artifactMismatch;
  return errors.fallback;
}

function fileStem(type: PkiArtifactType) {
  if (type === "x509-certificate") return "certificate";
  if (type === "pkcs10-csr") return "request";
  if (type === "spki-public-key") return "public-key";
  return "private-key";
}

function inspectorHref(type: PkiArtifactType, locale: Locale) {
  if (type === "x509-certificate") {
    return getToolHref(locale, "certificate-inspector");
  }
  if (type === "pkcs10-csr") return getToolHref(locale, "csr-inspector");
  if (type === "spki-public-key") {
    return getToolHref(locale, "key-pair-workbench");
  }
  return null;
}

export function PemDerConverter({
  locale,
  executor = pemDerWorkerExecutor,
}: {
  locale: Locale;
  executor?: ToolExecutor<PkiFormatRequest, PkiFormatResult>;
}) {
  const copy = pemDerConverterCopyFor(locale);
  const errors = pemDerConverterErrorCopyFor(locale);
  const artifactCopy = pemDerConverterArtifactCopyFor(locale);
  const roleCopy = pemDerConverterRoleCopyFor(locale);
  const [source, setSource] = React.useState("");
  const [file, setFile] = React.useState<{
    name: string;
    bytes: Uint8Array<ArrayBuffer>;
  } | null>(null);
  const [result, setResult] = React.useState<ConvertedResult | null>(null);
  const [candidates, setCandidates] = React.useState<PkiArtifactType[]>([]);
  const [artifactHint, setArtifactHint] = React.useState<PkiArtifactType | "">(
    "",
  );
  const [privateVisible, setPrivateVisible] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [running, setRunning] = React.useState(false);
  const fileRef = React.useRef<HTMLInputElement>(null);
  const controllerRef = React.useRef<AbortController | null>(null);

  useToolTextOutput(
    result && !result.report.privateMaterial ? result.normalizedPem : "",
  );

  React.useEffect(() => () => controllerRef.current?.abort(), []);

  function resetOutput() {
    setResult(null);
    setCandidates([]);
    setArtifactHint("");
    setPrivateVisible(false);
    setError(null);
  }

  async function run(hint?: PkiArtifactType) {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setRunning(true);
    setError(null);
    setPrivateVisible(false);
    const request: PkiFormatRequest = {
      source: file
        ? { kind: "file", bytes: file.bytes, fileName: file.name }
        : { kind: "text", text: source },
      ...(hint ? { artifactHint: hint } : {}),
    };
    const next = await executor.execute(request, { signal: controller.signal });
    if (controller.signal.aborted) return;
    setRunning(false);
    if (!next.ok) {
      setResult(null);
      setCandidates([]);
      if (next.error.code !== "CANCELLED") {
        setError(localizedError(next.error, locale));
      }
      return;
    }
    if (next.value.status === "ambiguous") {
      setResult(null);
      setCandidates(next.value.candidates);
      setArtifactHint(next.value.candidates[0] ?? "");
      return;
    }
    setCandidates([]);
    setArtifactHint("");
    setResult(next.value);
  }

  async function chooseFile(event: React.ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0];
    event.target.value = "";
    if (!selected) return;
    if (selected.size > pkiFormatInputByteLimit) {
      toast.error(errors.fileTooLarge);
      return;
    }
    try {
      setFile({
        name: selected.name,
        bytes: new Uint8Array(await selected.arrayBuffer()),
      });
      setSource("");
      resetOutput();
    } catch {
      toast.error(errors.fileReadFailed);
    }
  }

  function clear() {
    controllerRef.current?.abort();
    setRunning(false);
    setSource("");
    setFile(null);
    resetOutput();
  }

  function cancel() {
    controllerRef.current?.abort();
    setRunning(false);
  }

  const deepLink = result
    ? inspectorHref(result.report.artifactType, locale)
    : null;
  const stem = result ? fileStem(result.report.artifactType) : "pki-object";

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-muted/20 flex flex-wrap items-center gap-2 border-b p-3">
        <input
          ref={fileRef}
          className="sr-only"
          type="file"
          aria-label={copy.chooseFile}
          onChange={chooseFile}
        />
        <Button
          variant="outline"
          size="sm"
          onClick={() => fileRef.current?.click()}
        >
          <FileUp aria-hidden="true" />
          {copy.chooseFile}
        </Button>
        <Button size="sm" disabled={running} onClick={() => void run()}>
          <Play aria-hidden="true" />
          {copy.convert}
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={!running}
          onClick={cancel}
        >
          <Square aria-hidden="true" />
          {copy.cancel}
        </Button>
        <Button variant="ghost" size="sm" onClick={clear}>
          <Trash2 aria-hidden="true" />
          {copy.clear}
        </Button>
      </div>

      <div className="grid flex-1 gap-0 lg:grid-cols-2">
        <section className="flex min-h-[24rem] flex-col gap-3 border-b p-4 lg:border-r lg:border-b-0">
          {file ? (
            <div className="bg-muted/30 flex items-center justify-between rounded-md border p-3">
              <div>
                <div className="text-muted-foreground text-xs">
                  {copy.selectedFile}
                </div>
                <div className="font-medium">{file.name}</div>
                <div className="text-muted-foreground text-xs">
                  {file.bytes.byteLength.toLocaleString()} B
                </div>
              </div>
              <Button
                variant="ghost"
                size="icon"
                aria-label={copy.removeFile}
                onClick={() => {
                  setFile(null);
                  resetOutput();
                }}
              >
                <Trash2 aria-hidden="true" />
              </Button>
            </div>
          ) : (
            <WorkspaceTextarea
              aria-label={copy.input}
              className="min-h-80 flex-1 font-mono text-xs"
              value={source}
              placeholder={copy.placeholder}
              spellCheck={false}
              onChange={(event) => {
                setSource(event.target.value);
                resetOutput();
              }}
            />
          )}
          <p className="text-muted-foreground text-xs">{copy.privacy}</p>
          <p className="text-muted-foreground text-xs">{copy.offline}</p>
        </section>

        <section className="flex min-h-[24rem] flex-col gap-4 p-4">
          {error ? (
            <ToolErrorAlert as="div" variant="banner" className="text-sm">
              {error}
            </ToolErrorAlert>
          ) : null}

          {candidates.length ? (
            <div className="space-y-3 rounded-md border p-4">
              <p className="text-sm">{copy.ambiguity}</p>
              <Select
                value={artifactHint}
                onValueChange={(value) =>
                  setArtifactHint(value as PkiArtifactType)
                }
              >
                <SelectTrigger aria-label={copy.objectType}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {candidates.map((candidate) => (
                    <SelectItem key={candidate} value={candidate}>
                      {artifactCopy[candidate]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                disabled={!artifactHint || running}
                onClick={() => artifactHint && void run(artifactHint)}
              >
                {copy.confirm}
              </Button>
            </div>
          ) : null}

          {result ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-semibold">{copy.result}</h2>
                <Badge
                  variant={
                    result.report.privateMaterial ? "outline" : "secondary"
                  }
                  className={
                    result.report.privateMaterial
                      ? "border-amber-500/40 text-amber-700 dark:text-amber-300"
                      : undefined
                  }
                >
                  {artifactCopy[result.report.artifactType]}
                </Badge>
              </div>
              <dl className="grid gap-3 rounded-md border p-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-muted-foreground">{copy.sourceFormat}</dt>
                  <dd className="font-medium uppercase">
                    {result.report.sourceFormat}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">{copy.pemLabel}</dt>
                  <dd className="font-mono text-xs">
                    {result.report.pemLabel}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">{copy.size}</dt>
                  <dd>{result.report.byteLength.toLocaleString()} B</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-muted-foreground">{copy.algorithms}</dt>
                  {result.report.algorithms.map((algorithm) => (
                    <dd
                      key={`${algorithm.role}:${algorithm.oid}`}
                      className="font-mono text-xs"
                    >
                      {roleCopy[algorithm.role]}: {algorithm.oid}
                    </dd>
                  ))}
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-muted-foreground">{copy.fingerprint}</dt>
                  <dd className="font-mono text-xs break-all">
                    {result.report.sha256}
                  </dd>
                </div>
              </dl>

              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void copyText(result.reportJson, locale)}
                >
                  <Clipboard aria-hidden="true" />
                  {copy.copyJson}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void copyText(result.report.sha256, locale)}
                >
                  <Clipboard aria-hidden="true" />
                  {copy.copyFingerprint}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    downloadText(
                      result.reportJson,
                      `${stem}.json`,
                      "application/json;charset=utf-8",
                    )
                  }
                >
                  <Download aria-hidden="true" />
                  {copy.downloadJson}
                </Button>
                {deepLink ? (
                  <Button asChild variant="outline" size="sm">
                    <Link href={deepLink}>{copy.deepInspect}</Link>
                  </Button>
                ) : null}
              </div>

              {result.report.privateMaterial && !privateVisible ? (
                <div className="space-y-3 rounded-md border border-amber-500/30 bg-amber-500/5 p-4">
                  <p className="text-sm">{copy.privateHidden}</p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPrivateVisible(true)}
                  >
                    <Eye aria-hidden="true" />
                    {copy.showPrivate}
                  </Button>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-medium">{copy.pemOutput}</h3>
                    {result.report.privateMaterial ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setPrivateVisible(false)}
                      >
                        <EyeOff aria-hidden="true" />
                        {copy.hidePrivate}
                      </Button>
                    ) : null}
                  </div>
                  <Textarea
                    aria-label={copy.pemOutput}
                    className="min-h-44 font-mono text-xs"
                    readOnly
                    value={result.normalizedPem}
                  />
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void copyText(result.normalizedPem, locale)}
                >
                  <Clipboard aria-hidden="true" />
                  {copy.copyPem}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    downloadText(result.normalizedPem, `${stem}.pem`)
                  }
                >
                  <Download aria-hidden="true" />
                  {copy.downloadPem}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => downloadBytes(result.der, `${stem}.der`)}
                >
                  <Download aria-hidden="true" />
                  {copy.downloadDer}
                </Button>
              </div>
              <p className="text-muted-foreground text-xs">
                {copy.noEvaluation}
              </p>
            </>
          ) : !candidates.length && !error ? (
            <div className="text-muted-foreground m-auto max-w-sm text-center text-sm">
              {copy.placeholder}
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}
