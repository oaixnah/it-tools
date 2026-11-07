"use client";

import {
  Clipboard,
  Download,
  Eye,
  EyeOff,
  FileUp,
  KeySquare,
  Play,
  Trash2,
} from "lucide-react";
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
import type { Locale } from "@/lib/i18n/config";
import {
  generateKeyPair,
  importKeyMaterial,
  keyInputByteLimit,
} from "@/lib/tools/key-pair/transform";
import type {
  DerKeyKind,
  EcCurve,
  KeyGenerationRequest,
  KeyHash,
  KeyImportRequest,
  KeyPairResult,
  KeyPurpose,
  RsaKeySize,
} from "@/lib/tools/key-pair/types";
import type { ToolExecutionResult } from "@/lib/tools/types";
import { copyText } from "../text/text-tool-shared";

const purposes: KeyPurpose[] = [
  "ecdsa",
  "ecdh",
  "rsa-pss",
  "rsa-oaep",
  "rsa-pkcs1",
];
const rsaSizes: RsaKeySize[] = [2048, 3072, 4096];
const hashes: KeyHash[] = ["SHA-256", "SHA-384", "SHA-512"];
const curves: EcCurve[] = ["P-256", "P-384", "P-521"];

type Operation = "generate" | "import";
type DisplayFormat = "jwk" | "pem";

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    operation: zh ? "操作" : "Operation",
    generateMode: zh ? "生成密钥对" : "Generate key pair",
    importMode: zh ? "导入并检查" : "Import and inspect",
    purpose: zh ? "密钥用途" : "Key purpose",
    purposes: {
      ecdsa: zh ? "ECDSA 签名" : "ECDSA signing",
      ecdh: zh ? "ECDH 密钥协商" : "ECDH key agreement",
      "rsa-pss": zh ? "RSA-PSS 签名" : "RSA-PSS signing",
      "rsa-oaep": zh ? "RSA-OAEP 加密" : "RSA-OAEP encryption",
      "rsa-pkcs1": zh
        ? "RSASSA-PKCS1-v1_5 兼容签名"
        : "RSASSA-PKCS1-v1_5 compatibility signing",
    } satisfies Record<KeyPurpose, string>,
    rsaSize: zh ? "RSA 模数长度" : "RSA modulus length",
    hash: zh ? "RSA 哈希" : "RSA hash",
    curve: zh ? "椭圆曲线" : "Elliptic curve",
    generate: zh ? "生成密钥对" : "Generate key pair",
    inspect: zh ? "导入并检查" : "Import and inspect",
    clear: zh ? "清空" : "Clear",
    source: zh ? "JWK 或 PEM 密钥" : "JWK or PEM key",
    sourcePlaceholder: zh
      ? "粘贴单个 JWK，或 PUBLIC KEY / PRIVATE KEY PEM 块"
      : "Paste a single JWK or a PUBLIC KEY / PRIVATE KEY PEM block",
    chooseFile: zh ? "选择密钥文件" : "Choose key file",
    selectedFile: zh ? "已选择文件" : "Selected file",
    derKind: zh ? "原始 DER 类型" : "Raw DER type",
    publicDer: zh ? "SPKI 公钥" : "SPKI public key",
    privateDer: zh ? "PKCS#8 私钥" : "PKCS#8 private key",
    privacy: zh
      ? "所有操作仅在当前浏览器中完成。私钥不会进入草稿、历史、预设或工具传递；JavaScript 内存无法保证安全擦除。"
      : "Everything stays in this browser. Private keys never enter drafts, history, presets, or tool handoff; JavaScript memory cannot guarantee secure erasure.",
    compatibility: zh
      ? "PKCS#1 v1.5 仅用于需要该格式的兼容场景；新设计优先使用 RSA-PSS。"
      : "Use PKCS#1 v1.5 only for compatibility; prefer RSA-PSS for new designs.",
    report: zh ? "检查报告" : "Inspection report",
    keyType: zh ? "密钥类型" : "Key type",
    sourceFormat: zh ? "来源格式" : "Source format",
    usage: zh ? "允许操作" : "Allowed operations",
    fingerprint: zh ? "JWK SHA-256 指纹" : "JWK SHA-256 thumbprint",
    publicKey: zh ? "公钥" : "Public key",
    privateKey: zh ? "私钥" : "Private key",
    publicOnly: zh
      ? "该输入只包含公钥"
      : "This input contains a public key only",
    reveal: zh ? "显示私钥" : "Reveal private key",
    hide: zh ? "隐藏私钥" : "Hide private key",
    copy: zh ? "复制" : "Copy",
    downloadJwk: zh ? "下载 JWK" : "Download JWK",
    downloadPem: zh ? "下载 PEM" : "Download PEM",
    downloadDer: zh ? "下载 DER" : "Download DER",
    noResult: zh
      ? "生成或导入密钥后将在此显示标准化结果。"
      : "Generate or import a key to see normalized results.",
    fileTooLarge: zh
      ? "密钥文件不能超过 1 MiB。"
      : "Key files are limited to 1 MiB.",
    readFailed: zh ? "无法读取该密钥文件。" : "Could not read the key file.",
  };
}

function localizeError(message: string, locale: Locale) {
  if (locale !== "zh") return message;
  const translations: Array<[RegExp, string]> = [
    [/The key input is empty/u, "密钥输入为空。"],
    [/Key input is limited to 1 MiB/u, "密钥输入不能超过 1 MiB。"],
    [/Browser Web Crypto is unavailable/u, "当前浏览器不支持 Web Crypto。"],
    [/JWK Sets are not supported/u, "首版不支持 JWK Set，请输入单个 JWK。"],
    [/The JWK JSON is invalid/u, "JWK JSON 无效。"],
    [
      /Only PUBLIC KEY/u,
      "仅支持 PUBLIC KEY（SPKI）和 PRIVATE KEY（PKCS#8）PEM。",
    ],
    [/The PEM block is invalid/u, "PEM 块无效或包含多个块。"],
    [
      /cannot be imported for export/u,
      "ext=false 的 JWK 无法按可导出密钥导入。",
    ],
    [/selected purpose requires a RSA key/u, "所选用途需要 RSA 密钥。"],
    [/selected purpose requires a EC key/u, "所选用途需要 EC 密钥。"],
    [/curve does not match/u, "JWK 曲线与当前选择不一致。"],
    [/conflicts with the selected purpose/u, "JWK 元数据与所选用途冲突。"],
    [/could not generate/u, "Web Crypto 无法生成密钥对。"],
  ];
  return (
    translations.find(([pattern]) => pattern.test(message))?.[1] ??
    `无法处理密钥：${message}`
  );
}

function downloadBlob(bytes: BlobPart[], type: string, name: string) {
  const url = URL.createObjectURL(new Blob(bytes, { type }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  URL.revokeObjectURL(url);
}

function KeyOutput({
  locale,
  label,
  material,
  privateMaterial,
  visible,
}: {
  locale: Locale;
  label: string;
  material: KeyPairResult["publicKey"];
  privateMaterial: boolean;
  visible: boolean;
}) {
  const copy = copyFor(locale);
  const [format, setFormat] = React.useState<DisplayFormat>("jwk");
  const text = format === "jwk" ? material.jwkText : material.pem;
  const prefix = privateMaterial ? "private-key" : "public-key";

  return (
    <section className="rounded-md border p-3">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-sm font-semibold">{label}</h3>
        <Select
          value={format}
          onValueChange={(value) => setFormat(value as DisplayFormat)}
        >
          <SelectTrigger aria-label={`${label} format`} controlSize="sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="jwk">JWK</SelectItem>
            <SelectItem value="pem">PEM</SelectItem>
          </SelectContent>
        </Select>
        {visible ? (
          <div className="ml-auto flex flex-wrap gap-1">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => void copyText(text, locale)}
            >
              <Clipboard /> {copy.copy}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() =>
                downloadBlob(
                  [material.jwkText],
                  "application/jwk+json;charset=utf-8",
                  `${prefix}.jwk`,
                )
              }
            >
              <Download /> {copy.downloadJwk}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() =>
                downloadBlob(
                  [material.pem],
                  "application/x-pem-file",
                  `${prefix}.pem`,
                )
              }
            >
              <Download /> {copy.downloadPem}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() =>
                downloadBlob(
                  [material.der],
                  "application/octet-stream",
                  `${prefix}.der`,
                )
              }
            >
              <Download /> {copy.downloadDer}
            </Button>
          </div>
        ) : null}
      </div>
      {visible ? (
        <Textarea
          className="mt-3 min-h-48 resize-y font-mono text-xs break-all"
          aria-label={`${label} ${format.toUpperCase()}`}
          readOnly
          spellCheck={false}
          value={text}
        />
      ) : null}
    </section>
  );
}

export function KeyPairWorkbench({
  locale,
  generate = generateKeyPair,
  importKey = importKeyMaterial,
}: {
  locale: Locale;
  generate?: (
    request: KeyGenerationRequest,
  ) => Promise<ToolExecutionResult<KeyPairResult>>;
  importKey?: (
    request: KeyImportRequest,
  ) => Promise<ToolExecutionResult<KeyPairResult>>;
}) {
  const copy = copyFor(locale);
  const [operation, setOperation] = React.useState<Operation>("generate");
  const [purpose, setPurpose] = React.useState<KeyPurpose>("ecdsa");
  const [rsaKeySize, setRsaKeySize] = React.useState<RsaKeySize>(3072);
  const [hash, setHash] = React.useState<KeyHash>("SHA-256");
  const [curve, setCurve] = React.useState<EcCurve>("P-256");
  const [derKeyKind, setDerKeyKind] = React.useState<DerKeyKind>("private");
  const [source, setSource] = React.useState("");
  const [file, setFile] = React.useState<{
    name: string;
    bytes: Uint8Array<ArrayBuffer>;
  } | null>(null);
  const [result, setResult] = React.useState<KeyPairResult | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [running, setRunning] = React.useState(false);
  const [privateVisible, setPrivateVisible] = React.useState(false);
  const fileRef = React.useRef<HTMLInputElement>(null);

  useToolTextOutput(result?.publicText ?? "");

  const rsa = purpose.startsWith("rsa-");

  function resetResult() {
    setResult(null);
    setError(null);
    setPrivateVisible(false);
  }

  async function runGenerate() {
    setRunning(true);
    setError(null);
    const next = await generate({ purpose, rsaKeySize, hash, curve });
    setRunning(false);
    if (!next.ok) {
      setResult(null);
      setError(localizeError(next.error.message, locale));
      return;
    }
    setResult(next.value);
    setPrivateVisible(false);
  }

  async function runImport() {
    setRunning(true);
    setError(null);
    const next = await importKey({
      purpose,
      hash,
      curve,
      derKeyKind,
      source: file
        ? { kind: "file", bytes: file.bytes, fileName: file.name }
        : { kind: "text", text: source },
    });
    setRunning(false);
    if (!next.ok) {
      setResult(null);
      setError(localizeError(next.error.message, locale));
      return;
    }
    setResult(next.value);
    setPrivateVisible(false);
  }

  async function chooseFile(event: React.ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0];
    event.target.value = "";
    if (!selected) return;
    if (selected.size > keyInputByteLimit) {
      toast.error(copy.fileTooLarge);
      return;
    }
    try {
      const bytes = new Uint8Array(await selected.arrayBuffer());
      setFile({ name: selected.name, bytes });
      setSource("");
      resetResult();
    } catch {
      toast.error(copy.readFailed);
    }
  }

  function clear() {
    setSource("");
    setFile(null);
    setResult(null);
    setError(null);
    setPrivateVisible(false);
  }

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-muted/20 flex flex-wrap items-center gap-2 border-b p-3">
        <label className="inline-flex items-center gap-1.5 text-xs">
          <span>{copy.operation}</span>
          <Select
            value={operation}
            onValueChange={(value) => {
              setOperation(value as Operation);
              clear();
            }}
          >
            <SelectTrigger aria-label={copy.operation} controlSize="sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="generate">{copy.generateMode}</SelectItem>
              <SelectItem value="import">{copy.importMode}</SelectItem>
            </SelectContent>
          </Select>
        </label>
        <label className="inline-flex items-center gap-1.5 text-xs">
          <span>{copy.purpose}</span>
          <Select
            value={purpose}
            onValueChange={(value) => {
              setPurpose(value as KeyPurpose);
              resetResult();
            }}
          >
            <SelectTrigger aria-label={copy.purpose} controlSize="sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {purposes.map((item) => (
                <SelectItem key={item} value={item}>
                  {copy.purposes[item]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>
        {rsa && operation === "generate" ? (
          <label className="inline-flex items-center gap-1.5 text-xs">
            <span>{copy.rsaSize}</span>
            <Select
              value={String(rsaKeySize)}
              onValueChange={(value) => {
                setRsaKeySize(Number(value) as RsaKeySize);
                resetResult();
              }}
            >
              <SelectTrigger aria-label={copy.rsaSize} controlSize="sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {rsaSizes.map((size) => (
                  <SelectItem key={size} value={String(size)}>
                    {size}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
        ) : null}
        {rsa ? (
          <label className="inline-flex items-center gap-1.5 text-xs">
            <span>{copy.hash}</span>
            <Select
              value={hash}
              onValueChange={(value) => {
                setHash(value as KeyHash);
                resetResult();
              }}
            >
              <SelectTrigger aria-label={copy.hash} controlSize="sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {hashes.map((item) => (
                  <SelectItem key={item} value={item}>
                    {item}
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
                resetResult();
              }}
            >
              <SelectTrigger aria-label={copy.curve} controlSize="sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {curves.map((item) => (
                  <SelectItem key={item} value={item}>
                    {item}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
        )}
        <Button
          size="sm"
          disabled={
            running || (operation === "import" && !file && !source.trim())
          }
          onClick={() =>
            void (operation === "generate" ? runGenerate() : runImport())
          }
        >
          <Play /> {operation === "generate" ? copy.generate : copy.inspect}
        </Button>
        <Button size="sm" variant="ghost" disabled={running} onClick={clear}>
          <Trash2 /> {copy.clear}
        </Button>
      </div>

      <p className="border-b px-3 py-2 text-xs font-medium text-amber-700 dark:text-amber-300">
        {copy.privacy}
      </p>
      {purpose === "rsa-pkcs1" ? (
        <p className="border-b px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
          {copy.compatibility}
        </p>
      ) : null}
      {error ? (
        <p
          role="alert"
          className="border-b px-3 py-2 text-xs text-red-600 dark:text-red-400"
        >
          {error}
        </p>
      ) : null}

      <div
        className={`grid flex-1 ${operation === "import" ? "lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:divide-x" : ""}`}
      >
        {operation === "import" ? (
          <section className="min-w-0 p-3">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <label
                htmlFor="key-pair-source"
                className="text-xs font-semibold"
              >
                {copy.source}
              </label>
              <Button
                size="sm"
                variant="outline"
                className="ml-auto"
                onClick={() => fileRef.current?.click()}
              >
                <FileUp /> {copy.chooseFile}
              </Button>
              <input
                ref={fileRef}
                type="file"
                className="sr-only"
                accept=".jwk,.json,.pem,.key,.der,text/plain,application/json,application/octet-stream"
                aria-label={copy.chooseFile}
                onChange={(event) => void chooseFile(event)}
              />
            </div>
            {file ? (
              <div className="bg-muted/30 mb-3 rounded-md border p-2 text-xs">
                {copy.selectedFile}:{" "}
                <span className="font-mono">{file.name}</span>
              </div>
            ) : (
              <Textarea
                id="key-pair-source"
                aria-label={copy.source}
                className="min-h-80 resize-y font-mono text-xs break-all"
                placeholder={copy.sourcePlaceholder}
                spellCheck={false}
                value={source}
                onChange={(event) => {
                  setSource(event.target.value);
                  setFile(null);
                  resetResult();
                }}
              />
            )}
            <label className="mt-3 inline-flex items-center gap-2 text-xs">
              <span>{copy.derKind}</span>
              <Select
                value={derKeyKind}
                onValueChange={(value) => {
                  setDerKeyKind(value as DerKeyKind);
                  resetResult();
                }}
              >
                <SelectTrigger aria-label={copy.derKind} controlSize="sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="public">{copy.publicDer}</SelectItem>
                  <SelectItem value="private">{copy.privateDer}</SelectItem>
                </SelectContent>
              </Select>
            </label>
          </section>
        ) : null}

        <section className="min-w-0 space-y-3 p-3" aria-label={copy.report}>
          {!result ? (
            <p className="text-muted-foreground text-sm">{copy.noResult}</p>
          ) : (
            <>
              <div className="rounded-md border p-3">
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <KeySquare className="size-4" />
                  <h2 className="text-sm font-semibold">{copy.report}</h2>
                  <Badge variant="secondary">{result.report.keyType}</Badge>
                  <Badge variant="outline">
                    {copy.purposes[result.report.purpose]}
                  </Badge>
                </div>
                <dl className="grid gap-x-5 gap-y-2 text-xs sm:grid-cols-[auto_1fr_auto_1fr]">
                  <dt className="text-muted-foreground">{copy.sourceFormat}</dt>
                  <dd>{result.report.sourceFormat}</dd>
                  <dt className="text-muted-foreground">{copy.keyType}</dt>
                  <dd>
                    {result.report.modulusLength
                      ? `RSA ${result.report.modulusLength} · ${result.report.hash}`
                      : `EC ${result.report.curve}`}
                  </dd>
                  <dt className="text-muted-foreground">{copy.usage}</dt>
                  <dd className="font-mono">
                    {[
                      ...result.report.publicUsages,
                      ...result.report.privateUsages,
                    ].join(", ") || "—"}
                  </dd>
                  <dt className="text-muted-foreground">{copy.fingerprint}</dt>
                  <dd className="font-mono break-all sm:col-span-3">
                    {result.report.thumbprint}
                  </dd>
                </dl>
              </div>

              <KeyOutput
                locale={locale}
                label={copy.publicKey}
                material={result.publicKey}
                privateMaterial={false}
                visible
              />

              {result.privateKey ? (
                <div>
                  <Button
                    size="sm"
                    variant={privateVisible ? "outline" : "default"}
                    aria-label={privateVisible ? copy.hide : copy.reveal}
                    onClick={() => setPrivateVisible((value) => !value)}
                  >
                    {privateVisible ? <EyeOff /> : <Eye />}
                    {privateVisible ? copy.hide : copy.reveal}
                  </Button>
                  <div className="mt-2">
                    <KeyOutput
                      locale={locale}
                      label={copy.privateKey}
                      material={result.privateKey}
                      privateMaterial
                      visible={privateVisible}
                    />
                  </div>
                </div>
              ) : (
                <p className="text-muted-foreground rounded-md border p-3 text-xs">
                  {copy.publicOnly}
                </p>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
