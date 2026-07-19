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
import type {
  CsrFinding,
  CsrInspectionRequest,
  CsrInspectionResult,
} from "@/lib/tools/csr/types";
import { csrInputByteLimit } from "@/lib/tools/csr/types";
import type { ToolError, ToolExecutor } from "@/lib/tools/types";
import { copyText, downloadText } from "../text/text-tool-shared";
import { csrWorkerExecutor } from "./worker-executor";

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    chooseFile: zh ? "选择 CSR 文件" : "Choose CSR file",
    inspect: zh ? "检查 CSR" : "Inspect CSR",
    cancel: zh ? "取消" : "Cancel",
    clear: zh ? "清空" : "Clear",
    copyReport: zh ? "复制 JSON 报告" : "Copy JSON report",
    downloadReport: zh ? "下载 JSON" : "Download JSON",
    downloadPem: zh ? "下载规范化 PEM" : "Download normalized PEM",
    input: zh ? "PKCS#10 CSR" : "PKCS#10 CSR",
    placeholder: zh
      ? "粘贴单个 -----BEGIN CERTIFICATE REQUEST----- PEM 块"
      : "Paste one -----BEGIN CERTIFICATE REQUEST----- PEM block",
    selectedFile: zh ? "已选择文件" : "Selected file",
    removeFile: zh ? "移除所选文件" : "Remove selected file",
    privacy: zh
      ? "CSR 仅在浏览器本地处理，可能包含姓名、邮箱、内部主机名或 challengePassword；草稿和历史仅在明确开启后保留于当前会话。"
      : "CSRs are processed only in this browser and may contain names, email addresses, internal hostnames, or a challengePassword; drafts and history stay in this session only when explicitly enabled.",
    offline: zh
      ? "解析组件首次在线使用后可离线运行；不会回退到服务端。"
      : "The parser works offline after its first online use and never falls back to a server.",
    empty: zh
      ? "粘贴或选择单个 CSR 以查看本地检查结果。"
      : "Paste or choose one CSR to see local inspection results.",
    localFindings: zh ? "本地检查结果" : "Local inspection findings",
    noWarnings: zh ? "未发现本地规则警告" : "No local rule warnings",
    warnings: zh ? "项警告" : "warnings",
    identity: zh ? "请求主体" : "Requested identity",
    subject: zh ? "主体" : "Subject",
    cryptography: zh ? "签名与公钥" : "Signature and public key",
    signature: zh ? "签名算法" : "Signature algorithm",
    signatureStatus: zh ? "签名自校验" : "Self-signature verification",
    valid: zh ? "有效" : "Valid",
    invalid: zh ? "无效" : "Invalid",
    indeterminate: zh ? "无法判断" : "Indeterminate",
    publicKey: zh ? "公钥" : "Public key",
    csrFingerprint: zh ? "CSR SHA-256" : "CSR SHA-256",
    spkiFingerprint: zh ? "SPKI SHA-256" : "SPKI SHA-256",
    attributes: zh ? "请求属性" : "Request attributes",
    challengePassword: "challengePassword",
    presentRedacted: zh ? "存在（值已隐藏）" : "Present (value redacted)",
    notPresent: zh ? "不存在" : "Not present",
    requestedExtensions: zh ? "请求扩展" : "Requested extensions",
    sans: "Subject Alternative Names",
    keyUsage: "Key Usage",
    extendedKeyUsage: "Extended Key Usage",
    constraints: "Basic Constraints",
    unknownExtensions: zh ? "其他请求扩展" : "Other requested extensions",
    ca: "CA",
    endEntity: zh ? "终端实体" : "End entity",
    none: "—",
    policyNotice: zh
      ? "请求扩展不表示 CA 已接受这些值；本工具不评价 CA 策略、身份所有权或是否会签发证书。"
      : "Requested extensions do not mean a CA accepted them. This tool does not evaluate CA policy, identity ownership, or whether a certificate will be issued.",
  };
}

function findingMessage(finding: CsrFinding, locale: Locale) {
  const zh = locale === "zh";
  const detail = finding.details ?? {};
  const messages: Record<CsrFinding["code"], string> = {
    SIGNATURE_INVALID: zh
      ? "CSR 的自签名无效，内容可能已被篡改。"
      : "The CSR self-signature is invalid; its contents may have been changed.",
    SIGNATURE_INDETERMINATE: zh
      ? "当前浏览器无法验证 CSR 自签名。"
      : "This browser could not verify the CSR self-signature.",
    WEAK_SIGNATURE_HASH: zh
      ? `签名使用了兼容性哈希 ${detail.algorithm ?? ""}。`
      : `The signature uses compatibility hash ${detail.algorithm ?? ""}.`,
    UNKNOWN_SIGNATURE_ALGORITHM: zh
      ? "无法识别签名算法。"
      : "The signature algorithm is not recognized.",
    WEAK_RSA_KEY: zh
      ? `RSA 公钥只有 ${detail.bits ?? 0} 位，低于 2048 位。`
      : `The RSA public key is ${detail.bits ?? 0} bits, below 2048 bits.`,
    UNSUPPORTED_PUBLIC_KEY: zh
      ? `公钥算法或曲线不在首版支持范围内：${detail.algorithm ?? "unknown"}。`
      : `The public-key algorithm or curve is outside this version's supported set: ${detail.algorithm ?? "unknown"}.`,
    UNKNOWN_CRITICAL_EXTENSION: zh
      ? `存在未处理的 critical 请求扩展：${detail.oid ?? "unknown"}。`
      : `An unprocessed critical requested extension is present: ${detail.oid ?? "unknown"}.`,
    DUPLICATE_EXTENSION: zh
      ? `请求扩展重复出现：${detail.oid ?? "unknown"}。`
      : `A requested extension appears more than once: ${detail.oid ?? "unknown"}.`,
    CA_CAPABILITY_REQUESTED: zh
      ? "CSR 请求了 CA 证书或证书签名能力，请确认这符合预期。"
      : "The CSR requests CA or certificate-signing capability; confirm that this is intentional.",
    CHALLENGE_PASSWORD_PRESENT: zh
      ? "CSR 包含 challengePassword；值已隐藏，请勿重复使用该密码。"
      : "The CSR contains a challengePassword. Its value is redacted and should not be reused.",
    CA_POLICY_NOT_EVALUATED: zh
      ? "未评价 CA 策略、身份所有权或签发结果。"
      : "CA policy, identity ownership, and issuance outcome were not evaluated.",
  };
  return messages[finding.code];
}

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  if (error.code === "CANCELLED") return "CSR 检查已取消。";
  if (error.path === "timeout") return "CSR 检查超过 10 秒安全时限。";
  if (error.path === "worker")
    return "CSR 解析组件不可用；请先联网打开并使用一次此工具。";
  if (error.code === "LIMIT_EXCEEDED") return "CSR 输入不能超过 1 MiB。";
  if (error.code === "EMPTY_INPUT") return "CSR 输入为空。";
  if (error.message.includes("Private keys")) return "不接受私钥输入。";
  if (error.message.includes("certificates"))
    return "此工具不接受 X.509 证书。";
  if (error.message.includes("Multiple"))
    return "首版只支持单个 CSR，不接受多个 PEM 块。";
  if (error.message.includes("Web Crypto"))
    return "当前浏览器不支持 Web Crypto。";
  return "无法解析该 PKCS#10 CSR，请检查 PEM/DER 格式。";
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
  const copy = copyFor(locale);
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
      toast.error(
        locale === "zh"
          ? "CSR 文件不能超过 1 MiB。"
          : "CSR files are limited to 1 MiB.",
      );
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
      toast.error(
        locale === "zh"
          ? "无法读取该 CSR 文件。"
          : "Could not read the CSR file.",
      );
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
      {error ? (
        <p
          role="alert"
          className="border-b px-3 py-2 text-xs text-red-600 dark:text-red-400"
        >
          {error}
        </p>
      ) : null}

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
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="flex min-w-0 items-start gap-1">
        <span className="min-w-0 flex-1 font-mono break-all">{value}</span>
        <Button
          size="icon"
          variant="ghost"
          className="size-7 shrink-0"
          aria-label={`${locale === "zh" ? "复制" : "Copy"} ${label}`}
          onClick={() => void copyText(value, locale)}
        >
          <Clipboard />
        </Button>
      </dd>
    </>
  );
}
