"use client";

import {
  CheckCircle2,
  Clipboard,
  Download,
  FileKey2,
  FileUp,
  KeyRound,
  Play,
  ShieldAlert,
  Square,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import * as React from "react";

import {
  useToolPresetAdapter,
  useToolTextOutput,
} from "@/components/layout/tool-workspace-provider";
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
import { Textarea } from "@/components/ui/textarea";
import { WorkspaceTextarea } from "@/features/tools/workspace-fields";
import type { Locale } from "@/lib/i18n/config";
import {
  digitalSignatureFileByteLimit,
  digitalSignatureKeyByteLimit,
  digitalSignatureTextByteLimit,
} from "@/lib/tools/digital-signature/transform";
import type {
  DigitalSignatureAlgorithm,
  DigitalSignatureEncoding,
  DigitalSignatureMode,
  DigitalSignatureRequest,
  DigitalSignatureResult,
  EcdsaSignatureFormat,
  EcdsaVerificationFormat,
} from "@/lib/tools/digital-signature/types";
import type { EcCurve, KeyHash } from "@/lib/tools/key-pair/types";
import type { ToolError, ToolExecutor } from "@/lib/tools/types";
import { copyText, downloadText } from "../text/text-tool-shared";
import { digitalSignatureWorkerExecutor } from "./worker-executor";

type InputKind = "text" | "file";

interface SafeSettings {
  mode: DigitalSignatureMode;
  algorithm: DigitalSignatureAlgorithm;
  hash: KeyHash;
  curve: EcCurve;
  inputKind: InputKind;
  encoding: DigitalSignatureEncoding;
  ecdsaFormat: EcdsaVerificationFormat;
  pssSaltLength: number;
}

const curveHashes: Record<EcCurve, KeyHash> = {
  "P-256": "SHA-256",
  "P-384": "SHA-384",
  "P-521": "SHA-512",
};
const defaultSaltLengths: Record<KeyHash, number> = {
  "SHA-256": 32,
  "SHA-384": 48,
  "SHA-512": 64,
};
const algorithms: DigitalSignatureAlgorithm[] = [
  "ecdsa",
  "rsa-pss",
  "rsa-pkcs1",
];
const hashes: KeyHash[] = ["SHA-256", "SHA-384", "SHA-512"];
const curves: EcCurve[] = ["P-256", "P-384", "P-521"];
const encodings: DigitalSignatureEncoding[] = ["base64", "base64url", "hex"];

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    mode: zh ? "操作" : "Operation",
    sign: zh ? "生成签名" : "Sign",
    verify: zh ? "校验签名" : "Verify",
    algorithm: zh ? "签名算法" : "Signature algorithm",
    algorithmNames: {
      ecdsa: "ECDSA",
      "rsa-pss": "RSA-PSS",
      "rsa-pkcs1": zh
        ? "RSA PKCS#1 v1.5（兼容）"
        : "RSA PKCS#1 v1.5 (compatibility)",
    } satisfies Record<DigitalSignatureAlgorithm, string>,
    curve: zh ? "椭圆曲线" : "Elliptic curve",
    hash: zh ? "摘要算法" : "Hash algorithm",
    salt: zh ? "PSS Salt 字节数" : "PSS salt bytes",
    inputType: zh ? "消息类型" : "Message type",
    text: zh ? "文本" : "Text",
    file: zh ? "文件" : "File",
    encoding: zh ? "签名编码" : "Signature encoding",
    ecdsaFormat: zh ? "ECDSA 签名格式" : "ECDSA signature format",
    auto: zh ? "自动识别" : "Auto detect",
    der: "ASN.1 DER",
    p1363: "IEEE P1363",
    runSign: zh ? "生成签名" : "Generate signature",
    runVerify: zh ? "校验签名" : "Verify signature",
    cancel: zh ? "取消" : "Cancel",
    clear: zh ? "清空" : "Clear",
    message: zh ? "待签名消息" : "Message to sign",
    messageVerify: zh ? "待校验消息" : "Message to verify",
    messagePlaceholder: zh
      ? "输入消息；空消息也是合法输入"
      : "Enter a message; an empty message is valid",
    chooseMessageFile: zh ? "选择消息文件" : "Choose message file",
    choosePrivateKey: zh ? "选择私钥文件" : "Choose private-key file",
    choosePublicKey: zh ? "选择公钥文件" : "Choose public-key file",
    privateKey: zh ? "私钥 JWK 或 PKCS#8 PEM" : "Private JWK or PKCS#8 PEM",
    publicKey: zh ? "公钥 JWK 或 SPKI PEM" : "Public JWK or SPKI PEM",
    privatePlaceholder: zh
      ? "粘贴私有 JWK 或 PRIVATE KEY PEM"
      : "Paste a private JWK or PRIVATE KEY PEM",
    publicPlaceholder: zh
      ? "粘贴公开 JWK 或 PUBLIC KEY PEM"
      : "Paste a public JWK or PUBLIC KEY PEM",
    signature: zh ? "分离签名" : "Detached signature",
    signaturePlaceholder: zh
      ? "粘贴与所选编码一致的签名"
      : "Paste a signature in the selected encoding",
    selectedFile: zh ? "已选择" : "Selected",
    removeFile: zh ? "移除文件" : "Remove file",
    result: zh ? "签名结果" : "Signature result",
    valid: zh ? "签名有效" : "Signature valid",
    invalid: zh ? "签名无效" : "Signature invalid",
    generated: zh
      ? "签名已生成并自验通过"
      : "Signature generated and self-verified",
    copySignature: zh ? "复制签名" : "Copy signature",
    downloadText: zh ? "下载编码签名" : "Download encoded signature",
    downloadRaw: zh ? "下载原始签名" : "Download raw signature",
    copyReport: zh ? "复制报告" : "Copy report",
    downloadReport: zh ? "下载报告" : "Download report",
    noResult: zh
      ? "完成签名或验签后将在此显示安全摘要。"
      : "Run a signing or verification operation to see its safe summary.",
    bytes: zh ? "消息字节数" : "Message bytes",
    fingerprint: zh ? "公钥 JWK SHA-256 指纹" : "Public JWK SHA-256 thumbprint",
    format: zh ? "签名字节格式" : "Signature byte format",
    privacy: zh
      ? "所有操作仅在当前浏览器完成。私钥、密钥文件、消息文件和签名任务不会进入草稿、历史、预设、日志或工具传递；JavaScript 内存无法保证安全擦除。"
      : "Everything stays in this browser. Private keys, key files, message files, and signature tasks never enter drafts, history, presets, logs, or tool handoff; JavaScript memory cannot guarantee secure erasure.",
    boundary: zh
      ? "首版不支持 JWS、证书公钥、Ed25519、加密私钥、PKCS#1/SEC1 私钥或加解密。"
      : "This version does not support JWS, certificate public keys, Ed25519, encrypted keys, PKCS#1/SEC1 private keys, or encryption/decryption.",
    compatibility: zh
      ? "PKCS#1 v1.5 仅用于兼容场景；新设计优先使用 RSA-PSS。"
      : "PKCS#1 v1.5 is for compatibility only; prefer RSA-PSS for new designs.",
    messageTooLarge: zh
      ? "文本不能超过 5 MiB，文件不能超过 50 MiB。"
      : "Text is limited to 5 MiB and files to 50 MiB.",
    keyTooLarge: zh ? "密钥不能超过 1 MiB。" : "Keys are limited to 1 MiB.",
    chooseMessage: zh ? "请先选择消息文件。" : "Choose a message file first.",
    enterKey: zh ? "请输入或选择密钥。" : "Enter or choose a key.",
    enterSignature: zh ? "请输入分离签名。" : "Enter a detached signature.",
    readFailed: zh
      ? "无法读取所选文件。"
      : "The selected file could not be read.",
  };
}

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  if (error.code === "CANCELLED") return "签名操作已取消。";
  if (error.path === "timeout") return "签名操作超过 30 秒安全时限。";
  if (error.path === "worker") return "本地签名组件不可用。";
  if (error.code === "LIMIT_EXCEEDED") return "输入超过允许的安全上限。";
  if (error.path === "pssSaltLength")
    return "PSS Salt 长度超出当前密钥允许范围。";
  if (error.message.includes("private"))
    return "签名需要私有 JWK 或 PKCS#8 私钥。";
  if (error.message.includes("public"))
    return "验签需要公开 JWK 或 SPKI 公钥。";
  if (error.message.includes("signature"))
    return "分离签名的编码或字节格式无效。";
  return `签名操作失败：${error.message}`;
}

function isSafeSettings(value: unknown): value is SafeSettings {
  if (!value || typeof value !== "object") return false;
  const item = value as Partial<SafeSettings>;
  return (
    (item.mode === "sign" || item.mode === "verify") &&
    algorithms.includes(item.algorithm as DigitalSignatureAlgorithm) &&
    hashes.includes(item.hash as KeyHash) &&
    curves.includes(item.curve as EcCurve) &&
    (item.inputKind === "text" || item.inputKind === "file") &&
    encodings.includes(item.encoding as DigitalSignatureEncoding) &&
    ["auto", "der", "ieee-p1363"].includes(String(item.ecdsaFormat)) &&
    typeof item.pssSaltLength === "number" &&
    Number.isInteger(item.pssSaltLength) &&
    item.pssSaltLength >= 0
  );
}

function downloadBytes(bytes: Uint8Array<ArrayBuffer>, name: string) {
  const url = URL.createObjectURL(
    new Blob([bytes], { type: "application/octet-stream" }),
  );
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function DigitalSignatureWorkbench({
  locale,
  executor = digitalSignatureWorkerExecutor,
}: {
  locale: Locale;
  executor?: ToolExecutor<DigitalSignatureRequest, DigitalSignatureResult>;
}) {
  const copy = copyFor(locale);
  const [mode, setMode] = React.useState<DigitalSignatureMode>("sign");
  const [algorithm, setAlgorithm] =
    React.useState<DigitalSignatureAlgorithm>("ecdsa");
  const [curve, setCurve] = React.useState<EcCurve>("P-256");
  const [hash, setHash] = React.useState<KeyHash>("SHA-256");
  const [pssSaltLength, setPssSaltLength] = React.useState(32);
  const [inputKind, setInputKind] = React.useState<InputKind>("text");
  const [encoding, setEncoding] =
    React.useState<DigitalSignatureEncoding>("base64");
  const [ecdsaFormat, setEcdsaFormat] =
    React.useState<EcdsaVerificationFormat>("der");
  const [source, setSource] = React.useState("");
  const [messageFile, setMessageFile] = React.useState<File | null>(null);
  const [keySource, setKeySource] = React.useState("");
  const [keyFile, setKeyFile] = React.useState<File | null>(null);
  const [signature, setSignature] = React.useState("");
  const [result, setResult] = React.useState<DigitalSignatureResult | null>(
    null,
  );
  const [error, setError] = React.useState<string | null>(null);
  const [running, setRunning] = React.useState(false);
  const messageFileRef = React.useRef<HTMLInputElement>(null);
  const keyFileRef = React.useRef<HTMLInputElement>(null);
  const controllerRef = React.useRef<AbortController | null>(null);

  useToolTextOutput(result?.mode === "sign" ? result.signatureText : "");

  const settings = React.useMemo<SafeSettings>(
    () => ({
      mode,
      algorithm,
      hash,
      curve,
      inputKind,
      encoding,
      ecdsaFormat,
      pssSaltLength,
    }),
    [
      algorithm,
      curve,
      ecdsaFormat,
      encoding,
      hash,
      inputKind,
      mode,
      pssSaltLength,
    ],
  );

  const applySettings = React.useCallback((value: unknown) => {
    if (!isSafeSettings(value)) return false;
    setMode(value.mode);
    setAlgorithm(value.algorithm);
    setHash(
      value.algorithm === "ecdsa" ? curveHashes[value.curve] : value.hash,
    );
    setCurve(value.curve);
    setInputKind(value.inputKind);
    setEncoding(value.encoding);
    setEcdsaFormat(
      value.mode === "sign" && value.ecdsaFormat === "auto"
        ? "der"
        : value.ecdsaFormat,
    );
    setPssSaltLength(value.pssSaltLength);
    setMessageFile(null);
    setKeyFile(null);
    setResult(null);
    setError(null);
    return true;
  }, []);

  useToolPresetAdapter({
    kind: "digital-signature",
    version: 1,
    capture: () => settings,
    apply: applySettings,
  });

  React.useEffect(() => () => controllerRef.current?.abort(), []);

  function resetResult() {
    setResult(null);
    setError(null);
  }

  function selectAlgorithm(value: DigitalSignatureAlgorithm) {
    setAlgorithm(value);
    if (value === "ecdsa") {
      setHash(curveHashes[curve]);
      if (ecdsaFormat === "auto" && mode === "sign") setEcdsaFormat("der");
    }
    resetResult();
  }

  function selectHash(value: KeyHash) {
    setHash(value);
    setPssSaltLength(defaultSaltLengths[value]);
    resetResult();
  }

  function clear() {
    controllerRef.current?.abort();
    controllerRef.current = null;
    setSource("");
    setMessageFile(null);
    setKeySource("");
    setKeyFile(null);
    setSignature("");
    setResult(null);
    setError(null);
    setRunning(false);
    if (messageFileRef.current) messageFileRef.current.value = "";
    if (keyFileRef.current) keyFileRef.current.value = "";
  }

  function selectMessageFile(file?: File) {
    if (!file) return;
    if (file.size > digitalSignatureFileByteLimit) {
      setMessageFile(null);
      setError(copy.messageTooLarge);
      return;
    }
    setMessageFile(file);
    resetResult();
  }

  function selectKeyFile(file?: File) {
    if (!file) return;
    if (file.size > digitalSignatureKeyByteLimit) {
      setKeyFile(null);
      setError(copy.keyTooLarge);
      return;
    }
    setKeyFile(file);
    setKeySource("");
    resetResult();
  }

  async function run() {
    if (running) return;
    if (inputKind === "text") {
      if (
        new TextEncoder().encode(source).byteLength >
        digitalSignatureTextByteLimit
      ) {
        setError(copy.messageTooLarge);
        return;
      }
    } else if (!messageFile) {
      setError(copy.chooseMessage);
      return;
    }
    if (!keyFile && !keySource.trim()) {
      setError(copy.enterKey);
      return;
    }
    if (mode === "verify" && !signature.replace(/\s/gu, "")) {
      setError(copy.enterSignature);
      return;
    }

    try {
      const data =
        inputKind === "file"
          ? {
              kind: "file" as const,
              bytes: new Uint8Array(await messageFile!.arrayBuffer()),
              fileName: messageFile!.name,
            }
          : { kind: "text" as const, text: source };
      const key = keyFile
        ? {
            kind: "file" as const,
            bytes: new Uint8Array(await keyFile.arrayBuffer()),
            fileName: keyFile.name,
          }
        : { kind: "text" as const, text: keySource };
      const common = {
        algorithm,
        hash: algorithm === "ecdsa" ? curveHashes[curve] : hash,
        curve,
        data,
        key,
        encoding,
        ...(algorithm === "rsa-pss" ? { pssSaltLength } : {}),
      };
      const request: DigitalSignatureRequest =
        mode === "sign"
          ? {
              ...common,
              mode,
              ecdsaFormat: (ecdsaFormat === "auto"
                ? "der"
                : ecdsaFormat) as EcdsaSignatureFormat,
            }
          : { ...common, mode, ecdsaFormat, signature };
      const controller = new AbortController();
      controllerRef.current = controller;
      setRunning(true);
      setError(null);
      const next = await executor.execute(request, {
        signal: controller.signal,
      });
      if (controllerRef.current === controller) controllerRef.current = null;
      setRunning(false);
      if (!next.ok) {
        setResult(null);
        setError(localizedError(next.error, locale));
        return;
      }
      setResult(next.value);
      if (next.value.mode === "sign") setSignature(next.value.signatureText);
    } catch {
      setRunning(false);
      setError(copy.readFailed);
    }
  }

  const actionLabel = mode === "sign" ? copy.runSign : copy.runVerify;
  const keyLabel = mode === "sign" ? copy.privateKey : copy.publicKey;

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col">
      <div className="bg-muted/35 flex flex-wrap items-center gap-3 border-b px-3 py-2">
        <label className="inline-flex items-center gap-1.5 text-xs">
          <span>{copy.mode}</span>
          <Select
            value={mode}
            onValueChange={(value) => {
              const next = value as DigitalSignatureMode;
              setMode(next);
              if (next === "sign" && ecdsaFormat === "auto")
                setEcdsaFormat("der");
              setKeySource("");
              setKeyFile(null);
              resetResult();
            }}
          >
            <SelectTrigger aria-label={copy.mode} controlSize="sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="sign">{copy.sign}</SelectItem>
              <SelectItem value="verify">{copy.verify}</SelectItem>
            </SelectContent>
          </Select>
        </label>
        <label className="inline-flex items-center gap-1.5 text-xs">
          <span>{copy.algorithm}</span>
          <Select
            value={algorithm}
            onValueChange={(value) =>
              selectAlgorithm(value as DigitalSignatureAlgorithm)
            }
          >
            <SelectTrigger aria-label={copy.algorithm} controlSize="sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {algorithms.map((item) => (
                <SelectItem key={item} value={item}>
                  {copy.algorithmNames[item]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>
        {algorithm === "ecdsa" ? (
          <label className="inline-flex items-center gap-1.5 text-xs">
            <span>{copy.curve}</span>
            <Select
              value={curve}
              onValueChange={(value) => {
                const next = value as EcCurve;
                setCurve(next);
                setHash(curveHashes[next]);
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
        ) : (
          <label className="inline-flex items-center gap-1.5 text-xs">
            <span>{copy.hash}</span>
            <Select
              value={hash}
              onValueChange={(value) => selectHash(value as KeyHash)}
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
        )}
        {algorithm === "rsa-pss" ? (
          <label className="inline-flex items-center gap-1.5 text-xs">
            <span>{copy.salt}</span>
            <Input
              className="w-20"
              type="number"
              controlSize="sm"
              min={0}
              max={512}
              value={pssSaltLength}
              aria-label={copy.salt}
              onChange={(event) => {
                setPssSaltLength(Number(event.target.value));
                resetResult();
              }}
            />
          </label>
        ) : null}
        <label className="inline-flex items-center gap-1.5 text-xs">
          <span>{copy.inputType}</span>
          <Select
            value={inputKind}
            onValueChange={(value) => {
              setInputKind(value as InputKind);
              setMessageFile(null);
              resetResult();
            }}
          >
            <SelectTrigger aria-label={copy.inputType} controlSize="sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="text">{copy.text}</SelectItem>
              <SelectItem value="file">{copy.file}</SelectItem>
            </SelectContent>
          </Select>
        </label>
        <label className="inline-flex items-center gap-1.5 text-xs">
          <span>{copy.encoding}</span>
          <Select
            value={encoding}
            onValueChange={(value) => {
              setEncoding(value as DigitalSignatureEncoding);
              resetResult();
            }}
          >
            <SelectTrigger aria-label={copy.encoding} controlSize="sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {encodings.map((item) => (
                <SelectItem key={item} value={item}>
                  {item === "base64url"
                    ? "Base64URL"
                    : item === "base64"
                      ? "Base64"
                      : "Hex"}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>
        {algorithm === "ecdsa" ? (
          <label className="inline-flex items-center gap-1.5 text-xs">
            <span>{copy.ecdsaFormat}</span>
            <Select
              value={ecdsaFormat}
              onValueChange={(value) => {
                setEcdsaFormat(value as EcdsaVerificationFormat);
                resetResult();
              }}
            >
              <SelectTrigger aria-label={copy.ecdsaFormat} controlSize="sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {mode === "verify" ? (
                  <SelectItem value="auto">{copy.auto}</SelectItem>
                ) : null}
                <SelectItem value="der">{copy.der}</SelectItem>
                <SelectItem value="ieee-p1363">{copy.p1363}</SelectItem>
              </SelectContent>
            </Select>
          </label>
        ) : null}
        <Button size="sm" disabled={running} onClick={() => void run()}>
          <Play /> {actionLabel}
        </Button>
        {running ? (
          <Button
            size="sm"
            variant="outline"
            onClick={() => controllerRef.current?.abort()}
          >
            <Square /> {copy.cancel}
          </Button>
        ) : null}
        <Button size="sm" variant="ghost" onClick={clear}>
          <Trash2 /> {copy.clear}
        </Button>
      </div>

      <div className="grid flex-1 gap-0 lg:grid-cols-2">
        <div className="space-y-5 border-b p-4 lg:border-r lg:border-b-0">
          <div className="bg-muted/35 space-y-1 rounded-md border p-3 text-sm">
            <p className="flex gap-2">
              <ShieldAlert className="mt-0.5 size-4 shrink-0" />
              {copy.privacy}
            </p>
            <p className="text-muted-foreground text-xs">{copy.boundary}</p>
            {algorithm === "rsa-pkcs1" ? (
              <p className="text-amber-700 dark:text-amber-300">
                {copy.compatibility}
              </p>
            ) : null}
          </div>

          <section className="space-y-2">
            <h2 className="font-semibold">
              {mode === "sign" ? copy.message : copy.messageVerify}
            </h2>
            {inputKind === "text" ? (
              <WorkspaceTextarea
                className="min-h-44 resize-y font-mono text-xs"
                aria-label={mode === "sign" ? copy.message : copy.messageVerify}
                value={source}
                placeholder={copy.messagePlaceholder}
                spellCheck={false}
                onChange={(event) => {
                  setSource(event.target.value);
                  resetResult();
                }}
              />
            ) : (
              <div className="flex flex-wrap items-center gap-2 rounded-md border p-3">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => messageFileRef.current?.click()}
                >
                  <FileUp /> {copy.chooseMessageFile}
                </Button>
                <input
                  ref={messageFileRef}
                  className="sr-only"
                  type="file"
                  aria-label={copy.chooseMessageFile}
                  onChange={(event) =>
                    selectMessageFile(event.target.files?.[0])
                  }
                />
                {messageFile ? (
                  <Badge variant="secondary">
                    {copy.selectedFile}: {messageFile.name} ·{" "}
                    {messageFile.size.toLocaleString()} B
                    <button
                      className="ml-1 rounded p-0.5"
                      aria-label={copy.removeFile}
                      onClick={() => {
                        setMessageFile(null);
                        resetResult();
                      }}
                    >
                      <X className="size-3" />
                    </button>
                  </Badge>
                ) : null}
              </div>
            )}
          </section>

          <section className="space-y-2">
            <h2 className="flex items-center gap-2 font-semibold">
              <KeyRound className="size-4" />
              {keyLabel}
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => keyFileRef.current?.click()}
              >
                <FileKey2 />{" "}
                {mode === "sign" ? copy.choosePrivateKey : copy.choosePublicKey}
              </Button>
              <input
                ref={keyFileRef}
                className="sr-only"
                type="file"
                accept=".jwk,.json,.pem,.key,.der,application/json,text/plain,application/octet-stream"
                aria-label={
                  mode === "sign" ? copy.choosePrivateKey : copy.choosePublicKey
                }
                onChange={(event) => selectKeyFile(event.target.files?.[0])}
              />
              {keyFile ? (
                <Badge variant="secondary">
                  {copy.selectedFile}: {keyFile.name}
                  <button
                    className="ml-1 rounded p-0.5"
                    aria-label={copy.removeFile}
                    onClick={() => {
                      setKeyFile(null);
                      resetResult();
                    }}
                  >
                    <X className="size-3" />
                  </button>
                </Badge>
              ) : null}
            </div>
            {!keyFile ? (
              <Textarea
                className="min-h-40 resize-y font-mono text-xs"
                aria-label={keyLabel}
                value={keySource}
                placeholder={
                  mode === "sign"
                    ? copy.privatePlaceholder
                    : copy.publicPlaceholder
                }
                spellCheck={false}
                onChange={(event) => {
                  setKeySource(event.target.value);
                  resetResult();
                }}
              />
            ) : null}
          </section>

          {mode === "verify" ? (
            <section className="space-y-2">
              <h2 className="font-semibold">{copy.signature}</h2>
              <Textarea
                className="min-h-32 resize-y font-mono text-xs break-all"
                aria-label={copy.signature}
                value={signature}
                placeholder={copy.signaturePlaceholder}
                spellCheck={false}
                onChange={(event) => {
                  setSignature(event.target.value);
                  resetResult();
                }}
              />
            </section>
          ) : null}
          {error ? (
            <p
              role="alert"
              className="text-destructive rounded-md border border-current/25 p-3 text-sm"
            >
              {error}
            </p>
          ) : null}
        </div>

        <div className="space-y-4 p-4">
          <h2 className="font-semibold">{copy.result}</h2>
          {!result ? (
            <p className="text-muted-foreground rounded-md border border-dashed p-4 text-sm">
              {copy.noResult}
            </p>
          ) : (
            <>
              <div
                className={`flex items-center gap-2 rounded-md border p-3 text-sm ${result.verification === "valid" ? "border-emerald-500/40 bg-emerald-500/10" : "border-destructive/40 bg-destructive/10"}`}
              >
                {result.verification === "valid" ? (
                  <CheckCircle2 className="size-5 text-emerald-600" />
                ) : (
                  <XCircle className="text-destructive size-5" />
                )}
                <strong>
                  {result.mode === "sign"
                    ? copy.generated
                    : result.verification === "valid"
                      ? copy.valid
                      : copy.invalid}
                </strong>
              </div>
              <dl className="grid gap-2 rounded-md border p-3 text-sm sm:grid-cols-[max-content_1fr]">
                <dt className="text-muted-foreground">{copy.algorithm}</dt>
                <dd>
                  {copy.algorithmNames[result.algorithm]} · {result.hash}
                  {result.curve ? ` · ${result.curve}` : ""}
                </dd>
                <dt className="text-muted-foreground">{copy.bytes}</dt>
                <dd>{result.dataByteLength.toLocaleString()} B</dd>
                <dt className="text-muted-foreground">{copy.format}</dt>
                <dd>
                  {result.signatureFormat === "der"
                    ? copy.der
                    : result.signatureFormat === "ieee-p1363"
                      ? copy.p1363
                      : "Raw RSA"}
                </dd>
                <dt className="text-muted-foreground">{copy.fingerprint}</dt>
                <dd className="font-mono text-xs break-all">
                  {result.key.thumbprint}
                </dd>
              </dl>
              {result.warnings.map((warning) => (
                <p
                  key={warning}
                  className="rounded-md border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-200"
                >
                  {warning}
                </p>
              ))}
              {result.mode === "sign" ? (
                <section className="space-y-2">
                  <Textarea
                    readOnly
                    className="min-h-32 resize-y font-mono text-xs break-all"
                    aria-label={copy.signature}
                    value={result.signatureText}
                  />
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        void copyText(result.signatureText, locale)
                      }
                    >
                      <Clipboard /> {copy.copySignature}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        downloadText(
                          result.signatureText,
                          `signature.${result.encoding === "hex" ? "hex" : "txt"}`,
                        )
                      }
                    >
                      <Download /> {copy.downloadText}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        downloadBytes(result.signatureBytes, "signature.sig")
                      }
                    >
                      <Download /> {copy.downloadRaw}
                    </Button>
                  </div>
                </section>
              ) : null}
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => void copyText(result.reportJson, locale)}
                >
                  <Clipboard /> {copy.copyReport}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    downloadText(result.reportJson, "signature-report.json")
                  }
                >
                  <Download /> {copy.downloadReport}
                </Button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
