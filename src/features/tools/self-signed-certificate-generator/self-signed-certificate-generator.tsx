"use client";

import {
  Clipboard,
  Download,
  Eye,
  EyeOff,
  FileUp,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Square,
  Trash2,
  X,
} from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { useToolTextOutput } from "@/components/layout/tool-workspace-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { WorkspaceTextarea as Textarea } from "@/features/tools/workspace-fields";
import type { Locale } from "@/lib/i18n/config";
import type {
  CsrGeneratorKeyAlgorithm,
  CsrGeneratorSanEntry,
  CsrGeneratorSubject,
} from "@/lib/tools/csr-generator/types";
import type { EcCurve, KeyHash, RsaKeySize } from "@/lib/tools/key-pair/types";
import {
  selfSignedCertificateKeyInputByteLimit,
  selfSignedCertificateMaxSanEntries,
  type SelfSignedCertificateGenerationRequest,
  type SelfSignedCertificateGenerationResult,
  type SelfSignedCertificateProfile,
} from "@/lib/tools/self-signed-certificate/types";
import type { ToolError, ToolExecutor } from "@/lib/tools/types";
import { copyText } from "../text/text-tool-shared";
import { selfSignedCertificateWorkerExecutor } from "./worker-executor";

type Mode = "generate" | "import";

const emptySubject: CsrGeneratorSubject = {
  commonName: "",
  organization: "",
  organizationalUnit: "",
  locality: "",
  stateOrProvince: "",
  country: "",
};

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    mode: zh ? "密钥来源" : "Key source",
    generateMode: zh ? "生成新密钥" : "Generate a new key",
    importMode: zh ? "导入私钥" : "Import a private key",
    profile: zh ? "证书用途" : "Certificate profile",
    server: zh ? "TLS 服务端" : "TLS server",
    client: zh ? "TLS 客户端" : "TLS client",
    both: zh ? "TLS 服务端 + 客户端" : "TLS server + client",
    algorithm: zh ? "密钥算法" : "Key algorithm",
    hash: zh ? "签名哈希" : "Signature hash",
    rsaSize: zh ? "RSA 位数" : "RSA modulus",
    curve: zh ? "EC 曲线" : "EC curve",
    validity: zh ? "有效天数" : "Validity days",
    subject: zh ? "证书主体（Subject）" : "Certificate subject",
    commonName: zh ? "通用名称（CN）" : "Common name (CN)",
    organization: zh ? "组织（O）" : "Organization (O)",
    organizationalUnit: zh ? "组织单位（OU）" : "Organizational unit (OU)",
    locality: zh ? "城市（L）" : "Locality (L)",
    state: zh ? "省/州（ST）" : "State or province (ST)",
    country: zh ? "国家代码（C）" : "Country code (C)",
    countryPlaceholder: zh ? "例如 CN" : "For example, US",
    san: "Subject Alternative Names",
    addSan: zh ? "添加 SAN" : "Add SAN",
    removeSan: zh ? "移除 SAN" : "Remove SAN",
    sanType: zh ? "SAN 类型" : "SAN type",
    sanValue: zh ? "SAN 值" : "SAN value",
    privateInput: zh ? "私有 JWK 或 PKCS#8 PEM" : "Private JWK or PKCS#8 PEM",
    privatePlaceholder: zh
      ? "粘贴私有 JWK 或单个 -----BEGIN PRIVATE KEY----- PEM 块"
      : "Paste a private JWK or one -----BEGIN PRIVATE KEY----- PEM block",
    chooseFile: zh ? "选择 PKCS#8/JWK 文件" : "Choose PKCS#8/JWK file",
    selectedFile: zh ? "已选择私钥文件" : "Selected private-key file",
    removeFile: zh ? "移除所选私钥文件" : "Remove selected private-key file",
    generate: zh ? "生成证书" : "Generate certificate",
    cancel: zh ? "取消" : "Cancel",
    clear: zh ? "清空" : "Clear",
    privacy: zh
      ? "Subject、SAN、证书和私钥只在当前浏览器中处理，不写入草稿、预设或执行历史。"
      : "Subject, SANs, certificates, and private keys are processed only in this browser and are not saved to drafts, presets, or execution history.",
    offline: zh
      ? "生成组件首次在线使用后可离线运行，不会回退到服务端。"
      : "The generator works offline after its first online use and never falls back to a server.",
    trustWarning: zh
      ? "自签名证书不会自动获得浏览器或系统信任，仅用于你控制的开发和测试环境。"
      : "Self-signed certificates are not automatically trusted by browsers or operating systems. Use them only in development or test environments you control.",
    scopeWarning: zh
      ? "本工具固定生成 CA=false 的终端证书，不提供根 CA、CSR 签发、证书链或自定义扩展。"
      : "This tool always creates CA=false end-entity certificates. It does not create root CAs, sign CSRs, build chains, or expose custom extensions.",
    result: zh ? "已验证的自签名证书" : "Verified self-signed certificate",
    copyCertificate: zh ? "复制证书 PEM" : "Copy certificate PEM",
    downloadCertificatePem: zh ? "下载证书 PEM" : "Download certificate PEM",
    downloadCertificateDer: zh ? "下载证书 DER" : "Download certificate DER",
    downloadReport: zh ? "下载 JSON 报告" : "Download JSON report",
    signature: zh ? "签名" : "Signature",
    publicKey: zh ? "公钥" : "Public key",
    subjectResult: zh ? "证书主体" : "Certificate subject",
    validityResult: zh ? "有效期" : "Validity",
    sansResult: zh ? "SAN" : "SANs",
    generatedKey: zh ? "新生成的密钥材料" : "Newly generated key material",
    privateWarning: zh
      ? "此私钥未加密。仅在安全位置保存；任何获得该文件的人都可以使用它。"
      : "This private key is not encrypted. Store it securely; anyone who obtains it can use it.",
    revealPrivate: zh ? "显示私钥导出" : "Reveal private-key exports",
    hidePrivate: zh ? "隐藏私钥导出" : "Hide private-key exports",
    copyPrivate: zh ? "复制 PKCS#8 PEM" : "Copy PKCS#8 PEM",
    downloadPrivatePem: zh ? "下载私钥 PEM" : "Download private-key PEM",
    downloadPrivateDer: zh ? "下载私钥 DER" : "Download private-key DER",
    downloadPublicPem: zh ? "下载公钥 PEM" : "Download public-key PEM",
    downloadPublicDer: zh ? "下载公钥 DER" : "Download public-key DER",
    fileTooLarge: zh
      ? "私钥文件不能超过 1 MiB。"
      : "Private-key files are limited to 1 MiB.",
    fileReadFailed: zh
      ? "无法读取私钥文件。"
      : "Could not read the private-key file.",
  };
}

function localizeError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  if (error.code === "CANCELLED") return "证书生成已取消。";
  if (error.path === "timeout") return "证书生成超过 30 秒安全时限。";
  if (error.path === "worker")
    return "生成组件不可用；请先联网使用一次此工具。";
  if (error.code === "LIMIT_EXCEEDED") return "输入超过安全限制。";
  if (error.code === "EMPTY_INPUT") return "至少填写一项 Subject 或 SAN。";
  if (error.path === "subjectAlternativeNames")
    return "TLS 服务端证书至少需要一个 DNS 或 IP SAN。";
  if (error.path === "validityDays")
    return "有效天数必须是 1 到 3650 之间的整数。";
  if (error.message.includes("Country"))
    return "国家代码必须是两个 ASCII 字母。";
  if (error.message.includes("Punycode"))
    return "DNS 名称必须使用 ASCII 或 Punycode。";
  if (error.message.includes("private") || error.path === "privateKey") {
    return "需要有效的私有 JWK 或 PKCS#8 私钥，且算法配置必须匹配。";
  }
  return `无法生成证书：${error.message}`;
}

function downloadBlob(parts: BlobPart[], type: string, name: string) {
  const url = URL.createObjectURL(new Blob(parts, { type }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  URL.revokeObjectURL(url);
}

function wipeResult(result: SelfSignedCertificateGenerationResult | null) {
  result?.generatedKey?.privateKeyDer.fill(0);
}

function keyDescription(result: SelfSignedCertificateGenerationResult) {
  const key = result.report.publicKey;
  if (key.kind === "rsa") return `RSA ${key.modulusLength ?? "?"}`;
  if (key.kind === "ec") return `EC ${key.namedCurve ?? "?"}`;
  return key.name;
}

export function SelfSignedCertificateGenerator({
  locale,
  executor = selfSignedCertificateWorkerExecutor,
}: {
  locale: Locale;
  executor?: ToolExecutor<
    SelfSignedCertificateGenerationRequest,
    SelfSignedCertificateGenerationResult
  >;
}) {
  const copy = copyFor(locale);
  const [mode, setMode] = React.useState<Mode>("generate");
  const [profile, setProfile] =
    React.useState<SelfSignedCertificateProfile>("tls-server");
  const [keyAlgorithm, setKeyAlgorithm] =
    React.useState<CsrGeneratorKeyAlgorithm>("ecdsa");
  const [hash, setHash] = React.useState<KeyHash>("SHA-256");
  const [rsaKeySize, setRsaKeySize] = React.useState<RsaKeySize>(3072);
  const [curve, setCurve] = React.useState<EcCurve>("P-256");
  const [validityDays, setValidityDays] = React.useState(365);
  const [subject, setSubject] =
    React.useState<CsrGeneratorSubject>(emptySubject);
  const [sans, setSans] = React.useState<CsrGeneratorSanEntry[]>([
    { type: "dns", value: "" },
  ]);
  const [privateSource, setPrivateSource] = React.useState("");
  const [file, setFile] = React.useState<{
    name: string;
    bytes: Uint8Array<ArrayBuffer>;
  } | null>(null);
  const [result, setResult] =
    React.useState<SelfSignedCertificateGenerationResult | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [running, setRunning] = React.useState(false);
  const [privateVisible, setPrivateVisible] = React.useState(false);
  const fileRef = React.useRef<HTMLInputElement>(null);
  const controllerRef = React.useRef<AbortController | null>(null);
  const resultRef = React.useRef<SelfSignedCertificateGenerationResult | null>(
    null,
  );
  const fileBytesRef = React.useRef<Uint8Array<ArrayBuffer> | null>(null);

  useToolTextOutput(result?.certificatePem ?? "");

  React.useEffect(() => {
    resultRef.current = result;
  }, [result]);
  React.useEffect(() => {
    fileBytesRef.current = file?.bytes ?? null;
  }, [file]);
  React.useEffect(
    () => () => {
      controllerRef.current?.abort();
      wipeResult(resultRef.current);
      fileBytesRef.current?.fill(0);
    },
    [],
  );

  function discardResult() {
    wipeResult(resultRef.current);
    resultRef.current = null;
    setResult(null);
    setError(null);
    setPrivateVisible(false);
  }

  function updateSubject(field: keyof CsrGeneratorSubject, value: string) {
    setSubject((current) => ({ ...current, [field]: value }));
    discardResult();
  }

  function clearFile() {
    fileBytesRef.current?.fill(0);
    fileBytesRef.current = null;
    setFile(null);
  }

  async function chooseFile(event: React.ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0];
    event.target.value = "";
    if (!selected) return;
    if (selected.size > selfSignedCertificateKeyInputByteLimit) {
      toast.error(copy.fileTooLarge);
      return;
    }
    try {
      const bytes = new Uint8Array(await selected.arrayBuffer());
      clearFile();
      setFile({ name: selected.name, bytes });
      setPrivateSource("");
      discardResult();
    } catch {
      toast.error(copy.fileReadFailed);
    }
  }

  async function run() {
    controllerRef.current?.abort();
    discardResult();
    const controller = new AbortController();
    controllerRef.current = controller;
    setRunning(true);
    const common = {
      profile,
      keyAlgorithm,
      hash,
      curve,
      validityDays,
      subject,
      subjectAlternativeNames: sans.filter((entry) => entry.value.trim()),
    };
    const request: SelfSignedCertificateGenerationRequest =
      mode === "generate"
        ? { ...common, mode, rsaKeySize }
        : {
            ...common,
            mode,
            source: file
              ? { kind: "file", bytes: file.bytes, fileName: file.name }
              : { kind: "text", text: privateSource },
          };
    const next = await executor.execute(request, { signal: controller.signal });
    if (controller.signal.aborted) return;
    setRunning(false);
    if (!next.ok) {
      if (next.error.code !== "CANCELLED") {
        setError(localizeError(next.error, locale));
      }
      return;
    }
    resultRef.current = next.value;
    setResult(next.value);
  }

  function clear() {
    controllerRef.current?.abort();
    setRunning(false);
    discardResult();
    clearFile();
    setPrivateSource("");
    setSubject(emptySubject);
    setSans([{ type: "dns", value: "" }]);
    setValidityDays(365);
  }

  const subjectInputs: Array<{
    field: keyof CsrGeneratorSubject;
    label: string;
    placeholder?: string;
    maxLength: number;
  }> = [
    { field: "commonName", label: copy.commonName, maxLength: 256 },
    { field: "organization", label: copy.organization, maxLength: 256 },
    {
      field: "organizationalUnit",
      label: copy.organizationalUnit,
      maxLength: 256,
    },
    { field: "locality", label: copy.locality, maxLength: 256 },
    { field: "stateOrProvince", label: copy.state, maxLength: 256 },
    {
      field: "country",
      label: copy.country,
      placeholder: copy.countryPlaceholder,
      maxLength: 2,
    },
  ];

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-muted/20 flex flex-wrap items-center gap-2 border-b p-3">
        <label className="inline-flex items-center gap-1.5 text-xs">
          <span>{copy.mode}</span>
          <Select
            value={mode}
            onValueChange={(value) => {
              setMode(value as Mode);
              clearFile();
              setPrivateSource("");
              discardResult();
            }}
          >
            <SelectTrigger aria-label={copy.mode} controlSize="sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="generate">{copy.generateMode}</SelectItem>
              <SelectItem value="import">{copy.importMode}</SelectItem>
            </SelectContent>
          </Select>
        </label>
        <label className="inline-flex items-center gap-1.5 text-xs">
          <span>{copy.profile}</span>
          <Select
            value={profile}
            onValueChange={(value) => {
              setProfile(value as SelfSignedCertificateProfile);
              discardResult();
            }}
          >
            <SelectTrigger aria-label={copy.profile} controlSize="sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="tls-server">{copy.server}</SelectItem>
              <SelectItem value="tls-client">{copy.client}</SelectItem>
              <SelectItem value="tls-server-client">{copy.both}</SelectItem>
            </SelectContent>
          </Select>
        </label>
        <label className="inline-flex items-center gap-1.5 text-xs">
          <span>{copy.algorithm}</span>
          <Select
            value={keyAlgorithm}
            onValueChange={(value) => {
              setKeyAlgorithm(value as CsrGeneratorKeyAlgorithm);
              discardResult();
            }}
          >
            <SelectTrigger aria-label={copy.algorithm} controlSize="sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ecdsa">ECDSA</SelectItem>
              <SelectItem value="rsa">RSA PKCS#1 v1.5</SelectItem>
            </SelectContent>
          </Select>
        </label>
        {keyAlgorithm === "rsa" ? (
          <label className="inline-flex items-center gap-1.5 text-xs">
            <span>{copy.rsaSize}</span>
            <Select
              value={String(rsaKeySize)}
              onValueChange={(value) => {
                setRsaKeySize(Number(value) as RsaKeySize);
                discardResult();
              }}
            >
              <SelectTrigger aria-label={copy.rsaSize} controlSize="sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[2048, 3072, 4096].map((bits) => (
                  <SelectItem key={bits} value={String(bits)}>
                    {bits}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
        ) : (
          <label className="inline-flex items-center gap-1.5 text-xs">
            <span>{copy.curve}</span>
            <Select
              value={curve}
              onValueChange={(value) => {
                setCurve(value as EcCurve);
                discardResult();
              }}
            >
              <SelectTrigger aria-label={copy.curve} controlSize="sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(["P-256", "P-384", "P-521"] as const).map((item) => (
                  <SelectItem key={item} value={item}>
                    {item}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
        )}
        <label className="inline-flex items-center gap-1.5 text-xs">
          <span>{copy.hash}</span>
          <Select
            value={hash}
            onValueChange={(value) => {
              setHash(value as KeyHash);
              discardResult();
            }}
          >
            <SelectTrigger aria-label={copy.hash} controlSize="sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(["SHA-256", "SHA-384", "SHA-512"] as const).map((item) => (
                <SelectItem key={item} value={item}>
                  {item}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>
        <label className="inline-flex items-center gap-1.5 text-xs">
          <span>{copy.validity}</span>
          <Input
            aria-label={copy.validity}
            className="w-24"
            controlSize="sm"
            type="number"
            min={1}
            max={3650}
            step={1}
            value={validityDays}
            onChange={(event) => {
              setValidityDays(Number(event.target.value));
              discardResult();
            }}
          />
        </label>
        <Button size="sm" disabled={running} onClick={() => void run()}>
          <ShieldCheck /> {copy.generate}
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
      </div>

      <div className="grid flex-1 gap-0 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="space-y-5 border-b p-4 lg:border-r lg:border-b-0">
          {mode === "import" ? (
            <section className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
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
                  accept=".jwk,.json,.pem,.key,.der,application/json,text/plain,application/octet-stream"
                  aria-label={copy.chooseFile}
                  onChange={(event) => void chooseFile(event)}
                />
                {file ? (
                  <Badge variant="secondary">
                    {copy.selectedFile}: {file.name}
                    <button
                      type="button"
                      className="ml-1 rounded p-0.5"
                      aria-label={copy.removeFile}
                      onClick={() => {
                        clearFile();
                        discardResult();
                      }}
                    >
                      <X className="size-3" />
                    </button>
                  </Badge>
                ) : null}
              </div>
              {!file ? (
                <label className="block space-y-1 text-sm">
                  <span className="font-medium">{copy.privateInput}</span>
                  <Textarea
                    aria-label={copy.privateInput}
                    className="min-h-40 font-mono text-xs"
                    value={privateSource}
                    placeholder={copy.privatePlaceholder}
                    spellCheck={false}
                    onChange={(event) => {
                      setPrivateSource(event.target.value);
                      discardResult();
                    }}
                  />
                </label>
              ) : null}
            </section>
          ) : null}

          <section className="space-y-3">
            <h2 className="font-semibold">{copy.subject}</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {subjectInputs.map(({ field, label, placeholder, maxLength }) => (
                <label key={field} className="block space-y-1 text-sm">
                  <span>{label}</span>
                  <Input
                    aria-label={label}
                    value={subject[field]}
                    placeholder={placeholder}
                    maxLength={maxLength}
                    onChange={(event) =>
                      updateSubject(field, event.target.value)
                    }
                  />
                </label>
              ))}
            </div>
          </section>

          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-semibold">{copy.san}</h2>
              <Button
                size="sm"
                variant="outline"
                disabled={sans.length >= selfSignedCertificateMaxSanEntries}
                onClick={() =>
                  setSans((current) => [...current, { type: "dns", value: "" }])
                }
              >
                <Plus /> {copy.addSan}
              </Button>
            </div>
            <div className="space-y-2">
              {sans.map((entry, index) => (
                <div key={index} className="flex items-center gap-2">
                  <Select
                    value={entry.type}
                    onValueChange={(value) => {
                      setSans((current) =>
                        current.map((item, itemIndex) =>
                          itemIndex === index
                            ? {
                                ...item,
                                type: value as CsrGeneratorSanEntry["type"],
                              }
                            : item,
                        ),
                      );
                      discardResult();
                    }}
                  >
                    <SelectTrigger
                      aria-label={`${copy.sanType} ${index + 1}`}
                      className="w-28"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="dns">DNS</SelectItem>
                      <SelectItem value="ip">IP</SelectItem>
                      <SelectItem value="email">Email</SelectItem>
                      <SelectItem value="url">URI</SelectItem>
                    </SelectContent>
                  </Select>
                  <Input
                    aria-label={`${copy.sanValue} ${index + 1}`}
                    className="min-w-0 flex-1"
                    value={entry.value}
                    onChange={(event) => {
                      const value = event.target.value;
                      setSans((current) =>
                        current.map((item, itemIndex) =>
                          itemIndex === index ? { ...item, value } : item,
                        ),
                      );
                      discardResult();
                    }}
                  />
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={`${copy.removeSan} ${index + 1}`}
                    onClick={() => {
                      setSans((current) =>
                        current.filter((_, itemIndex) => itemIndex !== index),
                      );
                      discardResult();
                    }}
                  >
                    <X />
                  </Button>
                </div>
              ))}
            </div>
          </section>

          <div className="bg-muted/40 space-y-2 rounded-lg border p-3 text-xs">
            <p className="flex gap-2">
              <ShieldCheck className="mt-0.5 size-4 shrink-0" /> {copy.privacy}
            </p>
            <p>{copy.offline}</p>
            <p className="flex gap-2">
              <ShieldAlert className="mt-0.5 size-4 shrink-0" />{" "}
              {copy.trustWarning}
            </p>
            <p>{copy.scopeWarning}</p>
          </div>
          {error ? (
            <p className="text-destructive" role="alert">
              {error}
            </p>
          ) : null}
        </div>

        <div className="space-y-4 p-4">
          {result ? (
            <>
              <section className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-semibold">{copy.result}</h2>
                  <Badge variant="secondary">
                    <ShieldCheck className="size-3" /> {keyDescription(result)}
                  </Badge>
                </div>
                <Textarea
                  aria-label="Certificate PEM"
                  className="min-h-48 font-mono text-xs"
                  value={result.certificatePem}
                  readOnly
                  spellCheck={false}
                />
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void copyText(result.certificatePem, locale)}
                  >
                    <Clipboard /> {copy.copyCertificate}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      downloadBlob(
                        [result.certificatePem],
                        "application/pkix-cert",
                        "certificate.pem",
                      )
                    }
                  >
                    <Download /> {copy.downloadCertificatePem}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      downloadBlob(
                        [result.certificateDer],
                        "application/pkix-cert",
                        "certificate.der",
                      )
                    }
                  >
                    <Download /> {copy.downloadCertificateDer}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      downloadBlob(
                        [result.reportJson],
                        "application/json",
                        "certificate-report.json",
                      )
                    }
                  >
                    <Download /> {copy.downloadReport}
                  </Button>
                </div>
              </section>
              <section className="grid gap-2 rounded-lg border p-3 text-sm sm:grid-cols-2">
                <div>
                  <span className="text-muted-foreground">
                    {copy.signature}
                  </span>
                  <p>
                    {result.report.signature.name}
                    {result.report.signature.hash
                      ? ` · ${result.report.signature.hash}`
                      : ""}
                  </p>
                </div>
                <div>
                  <span className="text-muted-foreground">
                    {copy.publicKey}
                  </span>
                  <p>{keyDescription(result)}</p>
                </div>
                <div className="sm:col-span-2">
                  <span className="text-muted-foreground">
                    {copy.subjectResult}
                  </span>
                  <p className="break-all">
                    {result.report.subject.displayName || "—"}
                  </p>
                </div>
                <div className="sm:col-span-2">
                  <span className="text-muted-foreground">
                    {copy.validityResult}
                  </span>
                  <p>
                    {result.report.validity.notBefore} —{" "}
                    {result.report.validity.notAfter}
                  </p>
                </div>
                <div className="sm:col-span-2">
                  <span className="text-muted-foreground">
                    {copy.sansResult}
                  </span>
                  <p className="break-all">
                    {result.report.extensions.subjectAlternativeNames
                      .map(
                        (item) => `${item.type.toUpperCase()}: ${item.value}`,
                      )
                      .join(" · ") || "—"}
                  </p>
                </div>
              </section>
              {result.generatedKey ? (
                <section className="space-y-3 rounded-lg border p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-semibold">{copy.generatedKey}</h2>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setPrivateVisible((visible) => !visible)}
                    >
                      {privateVisible ? <EyeOff /> : <Eye />}{" "}
                      {privateVisible ? copy.hidePrivate : copy.revealPrivate}
                    </Button>
                  </div>
                  <p className="text-destructive flex gap-2 text-xs">
                    <ShieldAlert className="size-4 shrink-0" />{" "}
                    {copy.privateWarning}
                  </p>
                  {privateVisible ? (
                    <>
                      <Textarea
                        aria-label="Private key PKCS#8 PEM"
                        className="min-h-40 font-mono text-xs"
                        value={result.generatedKey.privateKeyPem}
                        readOnly
                        spellCheck={false}
                      />
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            void copyText(
                              result.generatedKey!.privateKeyPem,
                              locale,
                            )
                          }
                        >
                          <Clipboard /> {copy.copyPrivate}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            downloadBlob(
                              [result.generatedKey!.privateKeyPem],
                              "application/pkcs8",
                              "private-key.pem",
                            )
                          }
                        >
                          <Download /> {copy.downloadPrivatePem}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            downloadBlob(
                              [result.generatedKey!.privateKeyDer],
                              "application/pkcs8",
                              "private-key.der",
                            )
                          }
                        >
                          <Download /> {copy.downloadPrivateDer}
                        </Button>
                      </div>
                    </>
                  ) : null}
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        downloadBlob(
                          [result.generatedKey!.publicKeyPem],
                          "application/octet-stream",
                          "public-key.pem",
                        )
                      }
                    >
                      <Download /> {copy.downloadPublicPem}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        downloadBlob(
                          [result.generatedKey!.publicKeyDer],
                          "application/octet-stream",
                          "public-key.der",
                        )
                      }
                    >
                      <Download /> {copy.downloadPublicDer}
                    </Button>
                  </div>
                </section>
              ) : null}
            </>
          ) : (
            <div className="text-muted-foreground flex min-h-56 items-center justify-center text-center text-sm">
              <p>{copy.trustWarning}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
