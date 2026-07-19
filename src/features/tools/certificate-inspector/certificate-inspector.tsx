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
  CertificateFinding,
  CertificateInspectionRequest,
  CertificateInspectionResult,
} from "@/lib/tools/certificate/types";
import { certificateInputByteLimit } from "@/lib/tools/certificate/types";
import type { ToolError, ToolExecutor } from "@/lib/tools/types";
import { copyText, downloadText } from "../text/text-tool-shared";
import { certificateWorkerExecutor } from "./worker-executor";

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    chooseFile: zh ? "选择证书文件" : "Choose certificate file",
    inspect: zh ? "检查证书" : "Inspect certificate",
    cancel: zh ? "取消" : "Cancel",
    clear: zh ? "清空" : "Clear",
    copyReport: zh ? "复制 JSON 报告" : "Copy JSON report",
    downloadReport: zh ? "下载 JSON" : "Download JSON",
    downloadPem: zh ? "下载规范化 PEM" : "Download normalized PEM",
    input: zh ? "X.509 证书" : "X.509 certificate",
    placeholder: zh
      ? "粘贴单个 -----BEGIN CERTIFICATE----- PEM 块"
      : "Paste one -----BEGIN CERTIFICATE----- PEM block",
    selectedFile: zh ? "已选择文件" : "Selected file",
    removeFile: zh ? "移除所选文件" : "Remove selected file",
    privacy: zh
      ? "证书仅在浏览器本地处理。证书可能包含姓名、邮箱或内部主机名；草稿与历史默认关闭。"
      : "Certificates are processed only in this browser. They may contain names, email addresses, or internal hostnames; drafts and history are off by default.",
    offline: zh
      ? "解析组件首次在线使用后可离线运行；不会回退到服务端。"
      : "The parser works offline after its first online use and never falls back to a server.",
    empty: zh
      ? "粘贴或选择单张证书以查看本地检查结果。"
      : "Paste or choose one certificate to see local inspection results.",
    localFindings: zh ? "本地检查结果" : "Local inspection findings",
    noWarnings: zh ? "未发现本地规则警告" : "No local rule warnings",
    warnings: zh ? "项警告" : "warnings",
    identity: zh ? "身份" : "Identity",
    subject: zh ? "主体" : "Subject",
    issuer: zh ? "颁发者" : "Issuer",
    serial: zh ? "序列号" : "Serial number",
    validity: zh ? "有效期事实" : "Validity facts",
    notBefore: zh ? "生效时间" : "Not before",
    notAfter: zh ? "到期时间" : "Not after",
    current: zh ? "当前时间范围内" : "Within current time range",
    expired: zh ? "已过期" : "Expired",
    notYetValid: zh ? "尚未生效" : "Not yet valid",
    cryptography: zh ? "签名与公钥" : "Signature and public key",
    signature: zh ? "签名算法" : "Signature algorithm",
    publicKey: zh ? "公钥" : "Public key",
    sha256: "SHA-256",
    sha1: zh ? "SHA-1（兼容）" : "SHA-1 (compatibility)",
    extensions: zh ? "常用扩展" : "Common extensions",
    sans: "Subject Alternative Names",
    keyUsage: "Key Usage",
    extendedKeyUsage: "Extended Key Usage",
    constraints: "Basic Constraints",
    identifiers: "SKI / AKI",
    unknownExtensions: zh ? "其他扩展" : "Other extensions",
    none: "—",
    ca: "CA",
    endEntity: zh ? "终端实体" : "End entity",
    trustNotice: zh
      ? "本工具不检查系统信任、证书链、吊销状态或主机名匹配。"
      : "This tool does not evaluate system trust, certificate chains, revocation, or hostname matching.",
  };
}

function findingMessage(finding: CertificateFinding, locale: Locale) {
  const zh = locale === "zh";
  const detail = finding.details ?? {};
  const messages: Record<CertificateFinding["code"], string> = {
    EXPIRED: zh ? "证书已过期。" : "The certificate has expired.",
    NOT_YET_VALID: zh ? "证书尚未生效。" : "The certificate is not yet valid.",
    EXPIRING_SOON: zh
      ? `证书将在约 ${detail.days ?? 0} 天内到期。`
      : `The certificate expires in about ${detail.days ?? 0} days.`,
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
      ? `存在未处理的 critical 扩展：${detail.oid ?? "unknown"}。`
      : `An unprocessed critical extension is present: ${detail.oid ?? "unknown"}.`,
    DUPLICATE_EXTENSION: zh
      ? `扩展重复出现：${detail.oid ?? "unknown"}。`
      : `An extension appears more than once: ${detail.oid ?? "unknown"}.`,
    KEY_USAGE_BASIC_CONSTRAINTS_MISMATCH: zh
      ? "Key Usage 与 Basic Constraints 的 CA 约束不一致。"
      : "Key Usage and Basic Constraints contain inconsistent CA constraints.",
    SELF_SIGNED: zh
      ? "主体与颁发者相同，且自签名已验证。"
      : "Subject and issuer match, and the self-signature verified.",
    SELF_ISSUED_SIGNATURE_INVALID: zh
      ? "主体与颁发者相同，但自签名验证失败。"
      : "Subject and issuer match, but the self-signature did not verify.",
    SELF_SIGNED_INDETERMINATE: zh
      ? "主体与颁发者相同，但当前浏览器无法判断自签名。"
      : "Subject and issuer match, but this browser could not determine the self-signature status.",
    TRUST_NOT_EVALUATED: zh
      ? "未评估系统信任、证书链或吊销状态。"
      : "System trust, certificate chains, and revocation were not evaluated.",
  };
  return messages[finding.code];
}

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  if (error.code === "CANCELLED") return "证书检查已取消。";
  if (error.path === "timeout") return "证书检查超过 10 秒安全时限。";
  if (error.path === "worker")
    return "证书解析组件不可用；请先联网打开并使用一次此工具。";
  if (error.code === "LIMIT_EXCEEDED") return "证书输入不能超过 1 MiB。";
  if (error.code === "EMPTY_INPUT") return "证书输入为空。";
  if (error.message.includes("Private keys")) return "不接受私钥输入。";
  if (error.message.includes("signing requests")) return "此工具不接受 CSR。";
  if (error.message.includes("multiple") || error.message.includes("chains"))
    return "首版只支持单张证书，不接受证书链或多个 PEM 块。";
  if (error.message.includes("Web Crypto"))
    return "当前浏览器不支持 Web Crypto。";
  return "无法解析该 X.509 证书，请检查 PEM/DER 格式。";
}

function keyDescription(result: CertificateInspectionResult) {
  const key = result.report.publicKey;
  if (key.kind === "rsa") return `RSA ${key.modulusLength ?? "?"}`;
  if (key.kind === "ec") return `EC ${key.namedCurve ?? "?"}`;
  return key.name;
}

export function CertificateInspector({
  locale,
  executor = certificateWorkerExecutor,
}: {
  locale: Locale;
  executor?: ToolExecutor<
    CertificateInspectionRequest,
    CertificateInspectionResult
  >;
}) {
  const copy = copyFor(locale);
  const [source, setSource] = React.useState("");
  const [file, setFile] = React.useState<{
    name: string;
    bytes: Uint8Array<ArrayBuffer>;
  } | null>(null);
  const [result, setResult] =
    React.useState<CertificateInspectionResult | null>(null);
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
        kind: "certificate-inspector",
        hasContent: () => Boolean(source || file || result),
        restore: (snapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "certificate-inspector" ||
            !snapshot.state ||
            typeof snapshot.state !== "object"
          )
            return;
          const state = snapshot.state as Record<string, unknown>;
          if (typeof state.normalizedPem !== "string") return;
          setSource(state.normalizedPem);
          setFile(null);
          const restored = state.result as
            CertificateInspectionResult | undefined;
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
    const request: CertificateInspectionRequest = {
      source: file
        ? { kind: "file", bytes: file.bytes, fileName: file.name }
        : { kind: "text", text: source },
      referenceTime: new Date(startedAt).toISOString(),
    };
    const next = await executor.execute(request, { signal: controller.signal });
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
        warningCount: next.value.report.findings.filter(
          (item) => item.severity === "warning",
        ).length,
      },
      detail: `${keyDescription(next.value)} · ${next.value.report.subject.displayName || "unnamed"}`,
      snapshot: {
        version: 1,
        kind: "certificate-inspector",
        state: {
          normalizedPem: next.value.normalizedPem,
          result: next.value,
        },
      },
    });
  }

  async function chooseFile(event: React.ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0];
    event.target.value = "";
    if (!selected) return;
    if (selected.size > certificateInputByteLimit) {
      toast.error(
        locale === "zh"
          ? "证书文件不能超过 1 MiB。"
          : "Certificate files are limited to 1 MiB.",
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
          ? "无法读取该证书文件。"
          : "Could not read the certificate file.",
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
  const validityLabel = result
    ? result.report.validity.status === "current"
      ? copy.current
      : result.report.validity.status === "expired"
        ? copy.expired
        : copy.notYetValid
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
          accept=".pem,.crt,.cer,.der,application/x-x509-ca-cert,application/pkix-cert,text/plain,application/octet-stream"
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
                "certificate-report.json",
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
                "certificate.pem",
                "application/x-pem-file",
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
            <label
              htmlFor="certificate-source"
              className="text-xs font-semibold"
            >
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
              id="certificate-source"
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
                  <Badge variant="outline">{validityLabel}</Badge>
                  <Badge variant="outline">{keyDescription(result)}</Badge>
                </div>
                <p className="text-muted-foreground mt-2 text-xs">
                  {copy.trustNotice}
                </p>
              </div>

              <ReportSection title={copy.identity}>
                <ReportRow
                  label={copy.subject}
                  value={result.report.subject.displayName || copy.none}
                />
                <ReportRow
                  label={copy.issuer}
                  value={result.report.issuer.displayName || copy.none}
                />
                <ReportRow
                  label={copy.serial}
                  value={result.report.serialNumber}
                  mono
                />
              </ReportSection>

              <ReportSection title={copy.validity}>
                <ReportRow
                  label={copy.notBefore}
                  value={result.report.validity.notBefore}
                  mono
                />
                <ReportRow
                  label={copy.notAfter}
                  value={result.report.validity.notAfter}
                  mono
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
                  label={copy.publicKey}
                  value={keyDescription(result)}
                />
                <FingerprintRow
                  locale={locale}
                  label={copy.sha256}
                  value={result.report.fingerprints.sha256}
                />
                <FingerprintRow
                  locale={locale}
                  label={copy.sha1}
                  value={result.report.fingerprints.sha1}
                />
              </ReportSection>

              <ReportSection title={copy.extensions}>
                <ReportRow
                  label={copy.sans}
                  value={
                    result.report.extensions.subjectAlternativeNames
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
                    result.report.extensions.keyUsage.join(", ") || copy.none
                  }
                />
                <ReportRow
                  label={copy.extendedKeyUsage}
                  value={
                    result.report.extensions.extendedKeyUsage
                      .map((item) => item.name ?? item.oid)
                      .join(", ") || copy.none
                  }
                />
                <ReportRow
                  label={copy.constraints}
                  value={
                    result.report.extensions.basicConstraints
                      ? `${result.report.extensions.basicConstraints.ca ? copy.ca : copy.endEntity}${result.report.extensions.basicConstraints.pathLength === undefined ? "" : ` · pathLen ${result.report.extensions.basicConstraints.pathLength}`}`
                      : copy.none
                  }
                />
                <ReportRow
                  label={copy.identifiers}
                  value={`SKI: ${result.report.extensions.subjectKeyIdentifier ?? copy.none}\nAKI: ${result.report.extensions.authorityKeyIdentifier ?? copy.none}`}
                  mono
                />
                <ReportRow
                  label={copy.unknownExtensions}
                  value={
                    result.report.extensions.unknown
                      .map(
                        (item) =>
                          `${item.oid}${item.critical ? " (critical)" : ""}`,
                      )
                      .join(", ") || copy.none
                  }
                />
              </ReportSection>

              <ReportSection title={copy.localFindings}>
                <ul className="space-y-2">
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
