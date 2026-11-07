"use client";

import {
  AlertTriangle,
  Clipboard,
  Download,
  Eye,
  EyeOff,
  FileUp,
  KeyRound,
  Play,
  ShieldAlert,
  Square,
  Trash2,
} from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import {
  useToolPresetAdapter,
  useToolTextOutput,
} from "@/components/layout/tool-workspace-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { compactCheckboxLabelClasses } from "@/components/ui/control-size";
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
  aesGcmEnvelopeTextByteLimit,
  aesGcmFileByteLimit,
  aesGcmTextByteLimit,
  encodeAesGcmValue,
  serializeAesGcmEnvelope,
} from "@/lib/tools/aes-gcm/transform";
import type {
  AesGcmAdditionalData,
  AesGcmEncoding,
  AesGcmKeyLength,
  AesGcmKeySource,
  AesGcmRequest,
  AesGcmResult,
} from "@/lib/tools/aes-gcm/types";
import type { ToolError, ToolExecutor } from "@/lib/tools/types";
import type { StrictTextFilePolicy } from "@/lib/tools/text/file-import";
import {
  strictTextFileErrorMessage,
  TextFileOverwriteDialog,
  useStrictTextFileImport,
} from "../text/strict-text-file-import";
import { copyText, downloadText } from "../text/text-tool-shared";
import { aesGcmWorkerExecutor } from "./worker-executor";

type Operation = "encrypt" | "decrypt";
type KeyKind = "encoded" | "jwk";
type InputKind = "text" | "file";
type AdditionalDataKind = "none" | "text" | "encoded";
type DecryptSourceKind = "envelope" | "fields";

interface SafeSettings {
  operation: Operation;
  keyKind: KeyKind;
  keyEncoding: AesGcmEncoding;
  keyLength: AesGcmKeyLength;
  inputKind: InputKind;
  additionalDataKind: AdditionalDataKind;
  additionalDataEncoding: AesGcmEncoding;
  manualIv: boolean;
  fieldEncoding: AesGcmEncoding;
  decryptSourceKind: DecryptSourceKind;
  ciphertextKind: InputKind;
  outputKind: InputKind;
}

const encodings: AesGcmEncoding[] = ["base64url", "base64", "hex"];
const keyLengths: AesGcmKeyLength[] = [128, 192, 256];
const aesEnvelopeFilePolicy = {
  extensions: [".json"],
  mimeTypes: ["application/json", "application/jose+json", "text/plain"],
} as const satisfies StrictTextFilePolicy;

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    operation: zh ? "操作" : "Operation",
    encrypt: zh ? "加密" : "Encrypt",
    decrypt: zh ? "解密" : "Decrypt",
    key: zh ? "AES 密钥" : "AES key",
    keySource: zh ? "密钥格式" : "Key format",
    encoded: zh ? "编码密钥" : "Encoded key",
    keyEncoding: zh ? "密钥编码" : "Key encoding",
    jwk: "oct JWK",
    keyLength: zh ? "生成密钥长度" : "Generated key length",
    generateKey: zh ? "生成新密钥" : "Generate new key",
    showKey: zh ? "显示密钥" : "Show key",
    hideKey: zh ? "隐藏密钥" : "Hide key",
    keyPlaceholder: zh
      ? "输入 Hex、Base64、Base64URL 密钥或 oct JWK"
      : "Enter a Hex, Base64, Base64URL key or oct JWK",
    copyKey: zh ? "复制密钥" : "Copy key",
    downloadKey: zh ? "下载密钥" : "Download key",
    downloadJwk: zh ? "下载 JWK" : "Download JWK",
    inputType: zh ? "明文类型" : "Plaintext type",
    text: zh ? "文本" : "Text",
    file: zh ? "文件" : "File",
    plaintext: zh ? "待加密文本" : "Plaintext to encrypt",
    plaintextPlaceholder: zh
      ? "输入待加密的 UTF-8 文本"
      : "Enter UTF-8 plaintext",
    choosePlaintextFile: zh ? "选择明文文件" : "Choose plaintext file",
    selected: zh ? "已选择" : "Selected",
    additionalData: zh
      ? "附加认证数据（AAD）"
      : "Additional authenticated data (AAD)",
    none: zh ? "无" : "None",
    aadText: zh ? "AAD 文本" : "AAD text",
    aadEncoded: zh ? "编码 AAD" : "Encoded AAD",
    aadPlaceholder: zh
      ? "可选；AAD 不会被加密"
      : "Optional; AAD is authenticated but not encrypted",
    fieldEncoding: zh ? "字段编码" : "Field encoding",
    manualIv: zh ? "手动提供 IV" : "Provide IV manually",
    iv: "IV",
    ivPlaceholder: zh
      ? "必须恰好解码为 12 字节"
      : "Must decode to exactly 12 bytes",
    ivWarning: zh
      ? "绝不能对同一 AES-GCM 密钥复用 IV。默认自动生成 IV 更安全。"
      : "Never reuse an IV with the same AES-GCM key. Automatic IV generation is safer.",
    decryptSource: zh ? "密文来源" : "Ciphertext source",
    envelope: zh ? "AES-GCM JSON 包" : "AES-GCM JSON package",
    rawFields: zh ? "原始字段" : "Raw fields",
    envelopeInput: zh ? "AES-GCM JSON 包" : "AES-GCM JSON package",
    envelopePlaceholder: zh
      ? "粘贴版本 1 AES-GCM JSON 包"
      : "Paste a version 1 AES-GCM JSON package",
    importEnvelope: zh ? "导入 JSON 包" : "Import JSON package",
    ciphertextType: zh ? "密文类型" : "Ciphertext type",
    ciphertext: zh ? "密文" : "Ciphertext",
    ciphertextPlaceholder: zh
      ? "输入编码密文；空密文合法"
      : "Enter encoded ciphertext; empty is valid",
    chooseCiphertextFile: zh ? "选择密文文件" : "Choose ciphertext file",
    tag: zh ? "认证标签" : "Authentication tag",
    tagPlaceholder: zh
      ? "必须恰好解码为 16 字节"
      : "Must decode to exactly 16 bytes",
    outputType: zh ? "明文输出" : "Plaintext output",
    runEncrypt: zh ? "加密" : "Encrypt",
    runDecrypt: zh ? "认证并解密" : "Authenticate and decrypt",
    cancel: zh ? "取消" : "Cancel",
    clear: zh ? "清空" : "Clear",
    privacy: zh
      ? "所有密码学操作仅在当前浏览器 Worker 中完成。密钥、AAD、原始字段和文件内容不会写入历史、预设或工具传递。"
      : "Cryptographic operations run only in a browser worker. Keys, AAD, raw fields, and file contents never enter history, presets, or tool handoff.",
    memory: zh
      ? "生成的密钥仅保存在当前页面内存；JavaScript 无法保证安全擦除。"
      : "Generated keys stay only in this page's memory; JavaScript cannot guarantee secure erasure.",
    result: zh ? "结果" : "Result",
    generated: zh
      ? "密钥已生成并装入当前会话"
      : "Key generated and loaded into this session",
    encrypted: zh
      ? "加密和认证已完成"
      : "Encryption and authentication completed",
    decrypted: zh
      ? "认证有效，解密已完成"
      : "Authentication valid; decryption completed",
    package: zh ? "规范 JSON 包" : "Canonical JSON package",
    rawOutput: zh ? "原始字段" : "Raw fields",
    copy: zh ? "复制" : "Copy",
    copyPackage: zh ? "复制 JSON 包" : "Copy JSON package",
    downloadPackage: zh ? "下载 JSON 包" : "Download JSON package",
    downloadCiphertext: zh ? "下载密文" : "Download ciphertext",
    downloadTag: zh ? "下载标签" : "Download tag",
    copyReport: zh ? "复制报告" : "Copy report",
    downloadReport: zh ? "下载报告" : "Download report",
    downloadPlaintext: zh ? "下载明文" : "Download plaintext",
    noResult: zh
      ? "完成操作后将在这里显示安全结果。"
      : "Run an operation to see its safe result.",
    bytes: zh ? "字节" : "bytes",
    authentication: zh ? "认证有效" : "Authentication valid",
    requiredFile: zh ? "请先选择文件。" : "Choose a file first.",
    fileTooLarge: zh ? "文件不能超过 50 MiB。" : "Files are limited to 50 MiB.",
    textTooLarge: zh ? "文本不能超过 5 MiB。" : "Text is limited to 5 MiB.",
    envelopeTooLarge: zh
      ? "JSON 包超过安全大小限制。"
      : "The JSON package exceeds the safe size limit.",
    readFailed: zh
      ? "无法读取所选文件。"
      : "The selected file could not be read.",
    downloadStarted: zh ? "已开始下载" : "Download started",
  };
}

function isSafeSettings(value: unknown): value is SafeSettings {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return (
    ["encrypt", "decrypt"].includes(String(item.operation)) &&
    ["encoded", "jwk"].includes(String(item.keyKind)) &&
    encodings.includes(item.keyEncoding as AesGcmEncoding) &&
    keyLengths.includes(item.keyLength as AesGcmKeyLength) &&
    ["text", "file"].includes(String(item.inputKind)) &&
    ["none", "text", "encoded"].includes(String(item.additionalDataKind)) &&
    encodings.includes(item.additionalDataEncoding as AesGcmEncoding) &&
    typeof item.manualIv === "boolean" &&
    encodings.includes(item.fieldEncoding as AesGcmEncoding) &&
    ["envelope", "fields"].includes(String(item.decryptSourceKind)) &&
    ["text", "file"].includes(String(item.ciphertextKind)) &&
    ["text", "file"].includes(String(item.outputKind))
  );
}

function localizeError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  if (error.code === "CANCELLED") return "处理已取消。";
  if (error.message.includes("authentication failed")) {
    return "AES-GCM 认证失败；密钥、IV、AAD、密文或标签不匹配。";
  }
  if (error.message.includes("valid UTF-8")) {
    return "认证后的明文不是有效 UTF-8，请选择文件输出。";
  }
  if (error.message.includes("12 bytes"))
    return "AES-GCM IV 必须恰好为 12 字节。";
  if (error.message.includes("16 bytes")) return "认证标签必须恰好为 16 字节。";
  if (error.message.includes("128, 192, or 256"))
    return "AES 密钥必须为 128、192 或 256 位。";
  if (error.code === "LIMIT_EXCEEDED")
    return `输入超过安全限制：${error.message}`;
  return `无法完成 AES-GCM 操作：${error.message}`;
}

function downloadBytes(bytes: Uint8Array, fileName: string) {
  const url = URL.createObjectURL(
    new Blob([new Uint8Array(bytes)], { type: "application/octet-stream" }),
  );
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}

function fileNameForCiphertext(
  result: Extract<AesGcmResult, { operation: "encrypt" }>,
) {
  return result.fileName
    ? `${result.fileName}.aes-gcm.bin`
    : "aes-gcm-ciphertext.bin";
}

export function AesGcmWorkbench({
  locale,
  executor = aesGcmWorkerExecutor,
}: {
  locale: Locale;
  executor?: ToolExecutor<AesGcmRequest, AesGcmResult>;
}) {
  const copy = copyFor(locale);
  const [operation, setOperation] = React.useState<Operation>("encrypt");
  const [keyKind, setKeyKind] = React.useState<KeyKind>("encoded");
  const [keyEncoding, setKeyEncoding] =
    React.useState<AesGcmEncoding>("base64url");
  const [keyLength, setKeyLength] = React.useState<AesGcmKeyLength>(256);
  const [keyText, setKeyText] = React.useState("");
  const [keyVisible, setKeyVisible] = React.useState(false);
  const [generatedJwk, setGeneratedJwk] = React.useState("");
  const [generatedKeyBytes, setGeneratedKeyBytes] =
    React.useState<Uint8Array<ArrayBuffer> | null>(null);
  const [inputKind, setInputKind] = React.useState<InputKind>("text");
  const [plaintext, setPlaintext] = React.useState("");
  const [plaintextFile, setPlaintextFile] = React.useState<File | null>(null);
  const [additionalDataKind, setAdditionalDataKind] =
    React.useState<AdditionalDataKind>("none");
  const [additionalDataEncoding, setAdditionalDataEncoding] =
    React.useState<AesGcmEncoding>("base64url");
  const [additionalDataText, setAdditionalDataText] = React.useState("");
  const [manualIv, setManualIv] = React.useState(false);
  const [fieldEncoding, setFieldEncoding] =
    React.useState<AesGcmEncoding>("base64url");
  const [ivText, setIvText] = React.useState("");
  const [decryptSourceKind, setDecryptSourceKind] =
    React.useState<DecryptSourceKind>("envelope");
  const [envelope, setEnvelope] = React.useState("");
  const [envelopeWasImported, setEnvelopeWasImported] = React.useState(false);
  const [ciphertextKind, setCiphertextKind] = React.useState<InputKind>("text");
  const [ciphertextText, setCiphertextText] = React.useState("");
  const [ciphertextFile, setCiphertextFile] = React.useState<File | null>(null);
  const [tagText, setTagText] = React.useState("");
  const [outputKind, setOutputKind] = React.useState<InputKind>("text");
  const [result, setResult] = React.useState<AesGcmResult | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [running, setRunning] = React.useState(false);
  const controllerRef = React.useRef<AbortController | null>(null);
  const plaintextFileRef = React.useRef<HTMLInputElement>(null);
  const ciphertextFileRef = React.useRef<HTMLInputElement>(null);
  const envelopeFileRef = React.useRef<HTMLInputElement>(null);
  const envelopeFileImport = useStrictTextFileImport({
    locale,
    value: envelope,
    targetLabel: copy.envelopeInput,
    policy: aesEnvelopeFilePolicy,
    maximumBytes: aesGcmEnvelopeTextByteLimit,
    errorMessage: (fileError) =>
      fileError === "FILE_TOO_LARGE"
        ? copy.envelopeTooLarge
        : strictTextFileErrorMessage(fileError, locale),
    onImport: (value) => {
      setEnvelope(value);
      setEnvelopeWasImported(true);
      setDecryptSourceKind("envelope");
      resetResult();
    },
  });

  const resultEnvelope = React.useMemo(
    () =>
      result?.operation === "encrypt" ? serializeAesGcmEnvelope(result) : "",
    [result],
  );
  const primaryOutput =
    result?.operation === "encrypt"
      ? resultEnvelope
      : result?.operation === "decrypt" && result.text
        ? result.text
        : "";
  useToolTextOutput(primaryOutput);

  const settings = React.useMemo<SafeSettings>(
    () => ({
      operation,
      keyKind,
      keyEncoding,
      keyLength,
      inputKind,
      additionalDataKind,
      additionalDataEncoding,
      manualIv,
      fieldEncoding,
      decryptSourceKind,
      ciphertextKind,
      outputKind,
    }),
    [
      additionalDataEncoding,
      additionalDataKind,
      ciphertextKind,
      decryptSourceKind,
      fieldEncoding,
      inputKind,
      keyEncoding,
      keyKind,
      keyLength,
      manualIv,
      operation,
      outputKind,
    ],
  );

  useToolPresetAdapter({
    kind: "aes-gcm",
    version: 1,
    capture: () => settings,
    apply: (value) => {
      if (!isSafeSettings(value)) return false;
      controllerRef.current?.abort();
      setOperation(value.operation);
      setKeyKind(value.keyKind);
      setKeyEncoding(value.keyEncoding);
      setKeyLength(value.keyLength);
      setInputKind(value.inputKind);
      setAdditionalDataKind(value.additionalDataKind);
      setAdditionalDataEncoding(value.additionalDataEncoding);
      setManualIv(value.manualIv);
      setFieldEncoding(value.fieldEncoding);
      setDecryptSourceKind(value.decryptSourceKind);
      setCiphertextKind(value.ciphertextKind);
      setOutputKind(value.outputKind);
      setPlaintextFile(null);
      setCiphertextFile(null);
      setResult(null);
      setError(null);
      return true;
    },
  });

  React.useEffect(() => () => controllerRef.current?.abort(), []);

  function resetResult() {
    setResult(null);
    setError(null);
  }

  function stopAndReset() {
    controllerRef.current?.abort();
    controllerRef.current = null;
    setRunning(false);
    resetResult();
  }

  function keySource(): AesGcmKeySource {
    return keyKind === "jwk"
      ? { kind: "jwk", json: keyText }
      : {
          kind: "encoded",
          encoded: { encoding: keyEncoding, value: keyText },
        };
  }

  function additionalData(): AesGcmAdditionalData | undefined {
    if (additionalDataKind === "none") return undefined;
    if (additionalDataKind === "text") {
      return { kind: "text", text: additionalDataText };
    }
    return {
      kind: "encoded",
      encoded: {
        encoding: additionalDataEncoding,
        value: additionalDataText,
      },
    };
  }

  async function execute(request: AesGcmRequest) {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setRunning(true);
    setError(null);
    const next = await executor.execute(request, { signal: controller.signal });
    if (controllerRef.current !== controller) return null;
    controllerRef.current = null;
    setRunning(false);
    if (!next.ok) {
      setResult(null);
      if (next.error.code !== "CANCELLED") {
        setError(localizeError(next.error, locale));
      }
      return null;
    }
    setResult(next.value);
    return next.value;
  }

  async function generateKey() {
    const next = await execute({ operation: "generate-key", keyLength });
    if (!next || next.operation !== "generate-key") return;
    setKeyKind("encoded");
    setKeyEncoding("base64url");
    setKeyText(encodeAesGcmValue(next.keyBytes, "base64url"));
    setGeneratedJwk(JSON.stringify(next.jwk, null, 2));
    setGeneratedKeyBytes(next.keyBytes);
    setKeyVisible(false);
  }

  async function run() {
    try {
      if (operation === "encrypt") {
        let plaintextSource: Extract<
          AesGcmRequest,
          { operation: "encrypt" }
        >["plaintext"];
        if (inputKind === "file") {
          if (!plaintextFile) {
            setError(copy.requiredFile);
            return;
          }
          if (plaintextFile.size > aesGcmFileByteLimit) {
            setError(copy.fileTooLarge);
            return;
          }
          plaintextSource = {
            kind: "file",
            bytes: new Uint8Array(await plaintextFile.arrayBuffer()),
            fileName: plaintextFile.name,
          };
        } else {
          if (
            new TextEncoder().encode(plaintext).byteLength > aesGcmTextByteLimit
          ) {
            setError(copy.textTooLarge);
            return;
          }
          plaintextSource = { kind: "text", text: plaintext };
        }
        await execute({
          operation: "encrypt",
          key: keySource(),
          plaintext: plaintextSource,
          ...(manualIv
            ? { iv: { encoding: fieldEncoding, value: ivText } }
            : {}),
          additionalData: additionalData(),
        });
        return;
      }

      if (decryptSourceKind === "envelope") {
        await execute({
          operation: "decrypt",
          key: keySource(),
          source: { kind: "envelope", json: envelope },
          outputKind,
        });
        return;
      }
      let ciphertext: Extract<
        Extract<AesGcmRequest, { operation: "decrypt" }>["source"],
        { kind: "fields" }
      >["ciphertext"];
      if (ciphertextKind === "file") {
        if (!ciphertextFile) {
          setError(copy.requiredFile);
          return;
        }
        if (ciphertextFile.size > aesGcmFileByteLimit) {
          setError(copy.fileTooLarge);
          return;
        }
        ciphertext = {
          kind: "file",
          bytes: new Uint8Array(await ciphertextFile.arrayBuffer()),
          fileName: ciphertextFile.name,
        };
      } else {
        ciphertext = {
          kind: "encoded",
          encoded: { encoding: fieldEncoding, value: ciphertextText },
        };
      }
      await execute({
        operation: "decrypt",
        key: keySource(),
        source: {
          kind: "fields",
          iv: { encoding: fieldEncoding, value: ivText },
          ciphertext,
          tag: { encoding: fieldEncoding, value: tagText },
          additionalData: additionalData(),
        },
        outputKind,
      });
    } catch {
      setRunning(false);
      setError(copy.readFailed);
    }
  }

  function clear() {
    controllerRef.current?.abort();
    controllerRef.current = null;
    setRunning(false);
    setKeyText("");
    setKeyVisible(false);
    setGeneratedJwk("");
    setGeneratedKeyBytes(null);
    setPlaintext("");
    setPlaintextFile(null);
    setAdditionalDataText("");
    setIvText("");
    envelopeFileImport.clearFileError();
    setEnvelope("");
    setEnvelopeWasImported(false);
    setCiphertextText("");
    setCiphertextFile(null);
    setTagText("");
    setResult(null);
    setError(null);
    if (plaintextFileRef.current) plaintextFileRef.current.value = "";
    if (ciphertextFileRef.current) ciphertextFileRef.current.value = "";
    if (envelopeFileRef.current) envelopeFileRef.current.value = "";
  }

  function notifyDownload() {
    toast.success(copy.downloadStarted);
  }

  const actionLabel =
    operation === "encrypt" ? copy.runEncrypt : copy.runDecrypt;
  const displayedKey =
    result?.operation === "generate-key"
      ? encodeAesGcmValue(result.keyBytes, keyEncoding)
      : keyText;
  const decryptedFileName =
    decryptSourceKind === "fields" &&
    ciphertextFile?.name.endsWith(".aes-gcm.bin")
      ? ciphertextFile.name.slice(0, -".aes-gcm.bin".length)
      : "decrypted.bin";

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col">
      <div className="bg-muted/35 flex flex-wrap items-center gap-3 border-b px-3 py-2">
        <label className="inline-flex items-center gap-1.5 text-xs">
          <span>{copy.operation}</span>
          <Select
            value={operation}
            onValueChange={(value) => {
              stopAndReset();
              setOperation(value as Operation);
            }}
          >
            <SelectTrigger aria-label={copy.operation} controlSize="sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="encrypt">{copy.encrypt}</SelectItem>
              <SelectItem value="decrypt">{copy.decrypt}</SelectItem>
            </SelectContent>
          </Select>
        </label>
        <Button size="sm" disabled={running} onClick={() => void run()}>
          <Play /> {actionLabel}
        </Button>
        {running ? (
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              controllerRef.current?.abort();
              controllerRef.current = null;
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

      <div className="grid flex-1 gap-0 lg:grid-cols-2">
        <div className="space-y-5 border-b p-4 lg:border-r lg:border-b-0">
          <div className="bg-muted/35 space-y-1 rounded-md border p-3 text-sm">
            <p className="flex gap-2">
              <ShieldAlert className="mt-0.5 size-4 shrink-0" /> {copy.privacy}
            </p>
            <p className="text-muted-foreground text-xs">{copy.memory}</p>
          </div>

          <section className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-semibold">{copy.key}</h2>
              <label className="inline-flex items-center gap-1.5 text-xs">
                <span>{copy.keySource}</span>
                <Select
                  value={keyKind}
                  onValueChange={(value) => {
                    const nextKind = value as KeyKind;
                    setKeyKind(nextKind);
                    if (generatedKeyBytes) {
                      setKeyText(
                        nextKind === "jwk"
                          ? generatedJwk
                          : encodeAesGcmValue(generatedKeyBytes, keyEncoding),
                      );
                    }
                    resetResult();
                  }}
                >
                  <SelectTrigger aria-label={copy.keySource} controlSize="sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="encoded">{copy.encoded}</SelectItem>
                    <SelectItem value="jwk">{copy.jwk}</SelectItem>
                  </SelectContent>
                </Select>
              </label>
              {keyKind === "encoded" ? (
                <label className="inline-flex items-center gap-1.5 text-xs">
                  <span>{copy.keyEncoding}</span>
                  <Select
                    value={keyEncoding}
                    onValueChange={(value) => {
                      const nextEncoding = value as AesGcmEncoding;
                      setKeyEncoding(nextEncoding);
                      if (generatedKeyBytes) {
                        setKeyText(
                          encodeAesGcmValue(generatedKeyBytes, nextEncoding),
                        );
                      }
                      resetResult();
                    }}
                  >
                    <SelectTrigger
                      aria-label={copy.keyEncoding}
                      controlSize="sm"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {encodings.map((value) => (
                        <SelectItem key={value} value={value}>
                          {value === "base64url"
                            ? "Base64URL"
                            : value === "base64"
                              ? "Base64"
                              : "Hex"}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </label>
              ) : null}
            </div>
            <div className="relative">
              <Textarea
                className="min-h-28 resize-y pr-24 font-mono text-xs"
                aria-label={copy.key}
                value={keyText}
                placeholder={copy.keyPlaceholder}
                spellCheck={false}
                style={
                  keyVisible
                    ? undefined
                    : ({ WebkitTextSecurity: "disc" } as React.CSSProperties)
                }
                onChange={(event) => {
                  setKeyText(event.target.value);
                  setGeneratedJwk("");
                  setGeneratedKeyBytes(null);
                  resetResult();
                }}
              />
              <Button
                className="absolute top-2 right-2"
                size="sm"
                variant="ghost"
                aria-label={keyVisible ? copy.hideKey : copy.showKey}
                onClick={() => setKeyVisible((value) => !value)}
              >
                {keyVisible ? <EyeOff /> : <Eye />}
              </Button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 text-xs">
                <span>{copy.keyLength}</span>
                <Select
                  value={String(keyLength)}
                  onValueChange={(value) =>
                    setKeyLength(Number(value) as AesGcmKeyLength)
                  }
                >
                  <SelectTrigger aria-label={copy.keyLength} controlSize="sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {keyLengths.map((value) => (
                      <SelectItem key={value} value={String(value)}>
                        AES-{value}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </label>
              <Button
                size="sm"
                variant="outline"
                disabled={running}
                onClick={() => void generateKey()}
              >
                <KeyRound /> {copy.generateKey}
              </Button>
              {keyText ? (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => void copyText(displayedKey, locale)}
                >
                  <Clipboard /> {copy.copyKey}
                </Button>
              ) : null}
              {keyText ? (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    downloadText(displayedKey, "aes-gcm-key.txt");
                    notifyDownload();
                  }}
                >
                  <Download /> {copy.downloadKey}
                </Button>
              ) : null}
              {generatedJwk ? (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    downloadText(
                      generatedJwk,
                      "aes-gcm-key.jwk",
                      "application/jwk+json;charset=utf-8",
                    );
                    notifyDownload();
                  }}
                >
                  <Download /> {copy.downloadJwk}
                </Button>
              ) : null}
            </div>
          </section>

          {operation === "encrypt" ? (
            <section className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-semibold">{copy.plaintext}</h2>
                <Select
                  value={inputKind}
                  onValueChange={(value) => {
                    stopAndReset();
                    setInputKind(value as InputKind);
                    setPlaintextFile(null);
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
              </div>
              {inputKind === "text" ? (
                <WorkspaceTextarea
                  className="min-h-40 resize-y font-mono text-xs"
                  aria-label={copy.plaintext}
                  value={plaintext}
                  placeholder={copy.plaintextPlaceholder}
                  spellCheck={false}
                  onChange={(event) => {
                    setPlaintext(event.target.value);
                    resetResult();
                  }}
                />
              ) : (
                <div className="flex flex-wrap items-center gap-2 rounded-md border p-3">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => plaintextFileRef.current?.click()}
                  >
                    <FileUp /> {copy.choosePlaintextFile}
                  </Button>
                  <input
                    ref={plaintextFileRef}
                    className="sr-only"
                    type="file"
                    aria-label={copy.choosePlaintextFile}
                    onChange={(event) => {
                      const file = event.target.files?.[0] ?? null;
                      if (file && file.size > aesGcmFileByteLimit) {
                        setPlaintextFile(null);
                        setError(copy.fileTooLarge);
                      } else {
                        setPlaintextFile(file);
                        resetResult();
                      }
                    }}
                  />
                  {plaintextFile ? (
                    <span className="text-sm">
                      {copy.selected}: {plaintextFile.name}
                    </span>
                  ) : null}
                </div>
              )}
            </section>
          ) : (
            <section className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-semibold">{copy.decryptSource}</h2>
                <Select
                  value={decryptSourceKind}
                  onValueChange={(value) => {
                    stopAndReset();
                    setDecryptSourceKind(value as DecryptSourceKind);
                  }}
                >
                  <SelectTrigger
                    aria-label={copy.decryptSource}
                    controlSize="sm"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="envelope">{copy.envelope}</SelectItem>
                    <SelectItem value="fields">{copy.rawFields}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {decryptSourceKind === "envelope" ? (
                <>
                  <WorkspaceTextarea
                    className="min-h-56 resize-y font-mono text-xs"
                    aria-label={copy.envelopeInput}
                    value={envelope}
                    placeholder={copy.envelopePlaceholder}
                    spellCheck={false}
                    onChange={(event) => {
                      envelopeFileImport.clearFileError();
                      setEnvelope(event.target.value);
                      setEnvelopeWasImported(false);
                      resetResult();
                    }}
                    workspacePersistenceDisabled={envelopeWasImported}
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => envelopeFileRef.current?.click()}
                  >
                    <FileUp /> {copy.importEnvelope}
                  </Button>
                  <input
                    ref={envelopeFileRef}
                    className="sr-only"
                    type="file"
                    accept={envelopeFileImport.accept}
                    aria-label={copy.importEnvelope}
                    onChange={(event) => void envelopeFileImport.upload(event)}
                  />
                  {envelopeFileImport.fileError ? (
                    <p
                      role="alert"
                      className="text-xs text-red-600 dark:text-red-400"
                    >
                      {envelopeFileImport.fileError}
                    </p>
                  ) : null}
                </>
              ) : (
                <div className="space-y-3">
                  <label className="block space-y-1 text-sm">
                    <span>{copy.fieldEncoding}</span>
                    <Select
                      value={fieldEncoding}
                      onValueChange={(value) => {
                        setFieldEncoding(value as AesGcmEncoding);
                        resetResult();
                      }}
                    >
                      <SelectTrigger aria-label={copy.fieldEncoding}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {encodings.map((value) => (
                          <SelectItem key={value} value={value}>
                            {value === "base64url"
                              ? "Base64URL"
                              : value === "base64"
                                ? "Base64"
                                : "Hex"}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </label>
                  <label className="block space-y-1 text-sm">
                    <span>{copy.iv}</span>
                    <Input
                      className="font-mono text-xs"
                      aria-label={copy.iv}
                      value={ivText}
                      placeholder={copy.ivPlaceholder}
                      spellCheck={false}
                      onChange={(event) => {
                        setIvText(event.target.value);
                        resetResult();
                      }}
                    />
                  </label>
                  <label className="block space-y-1 text-sm">
                    <span>{copy.ciphertextType}</span>
                    <Select
                      value={ciphertextKind}
                      onValueChange={(value) => {
                        stopAndReset();
                        setCiphertextKind(value as InputKind);
                        setCiphertextFile(null);
                      }}
                    >
                      <SelectTrigger aria-label={copy.ciphertextType}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="text">{copy.encoded}</SelectItem>
                        <SelectItem value="file">{copy.file}</SelectItem>
                      </SelectContent>
                    </Select>
                  </label>
                  {ciphertextKind === "text" ? (
                    <Textarea
                      className="min-h-28 resize-y font-mono text-xs"
                      aria-label={copy.ciphertext}
                      value={ciphertextText}
                      placeholder={copy.ciphertextPlaceholder}
                      spellCheck={false}
                      onChange={(event) => {
                        setCiphertextText(event.target.value);
                        resetResult();
                      }}
                    />
                  ) : (
                    <div className="flex flex-wrap items-center gap-2 rounded-md border p-3">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => ciphertextFileRef.current?.click()}
                      >
                        <FileUp /> {copy.chooseCiphertextFile}
                      </Button>
                      <input
                        ref={ciphertextFileRef}
                        className="sr-only"
                        type="file"
                        aria-label={copy.chooseCiphertextFile}
                        onChange={(event) => {
                          const file = event.target.files?.[0] ?? null;
                          if (file && file.size > aesGcmFileByteLimit) {
                            setCiphertextFile(null);
                            setError(copy.fileTooLarge);
                          } else {
                            setCiphertextFile(file);
                            resetResult();
                          }
                        }}
                      />
                      {ciphertextFile ? (
                        <span className="text-sm">
                          {copy.selected}: {ciphertextFile.name}
                        </span>
                      ) : null}
                    </div>
                  )}
                  <label className="block space-y-1 text-sm">
                    <span>{copy.tag}</span>
                    <Input
                      className="font-mono text-xs"
                      aria-label={copy.tag}
                      value={tagText}
                      placeholder={copy.tagPlaceholder}
                      spellCheck={false}
                      onChange={(event) => {
                        setTagText(event.target.value);
                        resetResult();
                      }}
                    />
                  </label>
                </div>
              )}
              <label className="block space-y-1 text-sm">
                <span>{copy.outputType}</span>
                <Select
                  value={outputKind}
                  onValueChange={(value) => {
                    setOutputKind(value as InputKind);
                    resetResult();
                  }}
                >
                  <SelectTrigger aria-label={copy.outputType}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="text">{copy.text}</SelectItem>
                    <SelectItem value="file">{copy.file}</SelectItem>
                  </SelectContent>
                </Select>
              </label>
            </section>
          )}

          {operation === "encrypt" || decryptSourceKind === "fields" ? (
            <section className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-semibold">{copy.additionalData}</h2>
                <Select
                  value={additionalDataKind}
                  onValueChange={(value) => {
                    setAdditionalDataKind(value as AdditionalDataKind);
                    resetResult();
                  }}
                >
                  <SelectTrigger
                    aria-label={copy.additionalData}
                    controlSize="sm"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">{copy.none}</SelectItem>
                    <SelectItem value="text">{copy.aadText}</SelectItem>
                    <SelectItem value="encoded">{copy.aadEncoded}</SelectItem>
                  </SelectContent>
                </Select>
                {additionalDataKind === "encoded" ? (
                  <Select
                    value={additionalDataEncoding}
                    onValueChange={(value) => {
                      setAdditionalDataEncoding(value as AesGcmEncoding);
                      resetResult();
                    }}
                  >
                    <SelectTrigger
                      aria-label={`${copy.additionalData} ${copy.fieldEncoding}`}
                      controlSize="sm"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {encodings.map((value) => (
                        <SelectItem key={value} value={value}>
                          {value === "base64url"
                            ? "Base64URL"
                            : value === "base64"
                              ? "Base64"
                              : "Hex"}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : null}
              </div>
              {additionalDataKind !== "none" ? (
                <Textarea
                  className="min-h-24 resize-y font-mono text-xs"
                  aria-label={copy.additionalData}
                  value={additionalDataText}
                  placeholder={copy.aadPlaceholder}
                  spellCheck={false}
                  onChange={(event) => {
                    setAdditionalDataText(event.target.value);
                    resetResult();
                  }}
                />
              ) : null}
              {operation === "encrypt" ? (
                <>
                  <label className={compactCheckboxLabelClasses}>
                    <Checkbox
                      aria-label={copy.manualIv}
                      checked={manualIv}
                      onCheckedChange={(value) => {
                        setManualIv(value === true);
                        resetResult();
                      }}
                    />
                    {copy.manualIv}
                  </label>
                  {manualIv ? (
                    <>
                      <label className="block space-y-1 text-sm">
                        <span>{copy.fieldEncoding}</span>
                        <Select
                          value={fieldEncoding}
                          onValueChange={(value) => {
                            setFieldEncoding(value as AesGcmEncoding);
                            resetResult();
                          }}
                        >
                          <SelectTrigger aria-label={copy.fieldEncoding}>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {encodings.map((value) => (
                              <SelectItem key={value} value={value}>
                                {value === "base64url"
                                  ? "Base64URL"
                                  : value === "base64"
                                    ? "Base64"
                                    : "Hex"}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </label>
                      <label className="block space-y-1 text-sm">
                        <span>
                          {copy.iv} · {copy.fieldEncoding}:{" "}
                          {fieldEncoding === "base64url"
                            ? "Base64URL"
                            : fieldEncoding === "base64"
                              ? "Base64"
                              : "Hex"}
                        </span>
                        <Input
                          className="font-mono text-xs"
                          aria-label={copy.iv}
                          value={ivText}
                          placeholder={copy.ivPlaceholder}
                          spellCheck={false}
                          onChange={(event) => {
                            setIvText(event.target.value);
                            resetResult();
                          }}
                        />
                      </label>
                      <p className="flex gap-2 text-sm text-amber-700 dark:text-amber-300">
                        <AlertTriangle className="mt-0.5 size-4 shrink-0" />{" "}
                        {copy.ivWarning}
                      </p>
                    </>
                  ) : null}
                </>
              ) : null}
            </section>
          ) : null}
        </div>

        <div className="space-y-4 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-semibold">{copy.result}</h2>
            {result?.operation === "generate-key" ? (
              <Badge>{copy.generated}</Badge>
            ) : null}
            {result?.operation === "encrypt" ? (
              <Badge>{copy.encrypted}</Badge>
            ) : null}
            {result?.operation === "decrypt" ? (
              <Badge>{copy.authentication}</Badge>
            ) : null}
          </div>
          {error ? (
            <div
              className="border-destructive/40 bg-destructive/5 text-destructive rounded-md border p-3 text-sm"
              role="alert"
            >
              {error}
            </div>
          ) : null}
          {!result ? (
            <p className="text-muted-foreground text-sm">{copy.noResult}</p>
          ) : null}

          {result?.operation === "generate-key" ? (
            <section className="space-y-3 rounded-md border p-3">
              <p className="font-medium">{copy.generated}</p>
              <p className="text-muted-foreground text-sm">
                AES-{result.keyLength} · {result.keyBytes.byteLength}{" "}
                {copy.bytes}
              </p>
            </section>
          ) : null}

          {result?.operation === "encrypt" ? (
            <>
              <section className="space-y-3 rounded-md border p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-medium">{copy.package}</h3>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => void copyText(resultEnvelope, locale)}
                  >
                    <Clipboard /> {copy.copyPackage}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      downloadText(
                        resultEnvelope,
                        "aes-gcm-envelope.json",
                        "application/json;charset=utf-8",
                      );
                      notifyDownload();
                    }}
                  >
                    <Download /> {copy.downloadPackage}
                  </Button>
                </div>
                <Textarea
                  className="min-h-64 resize-y font-mono text-xs"
                  aria-label={copy.package}
                  value={resultEnvelope}
                  readOnly
                  spellCheck={false}
                />
              </section>
              <section className="space-y-3 rounded-md border p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-medium">{copy.rawOutput}</h3>
                  <Select
                    value={fieldEncoding}
                    onValueChange={(value) =>
                      setFieldEncoding(value as AesGcmEncoding)
                    }
                  >
                    <SelectTrigger
                      aria-label={`${copy.rawOutput} ${copy.fieldEncoding}`}
                      controlSize="sm"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {encodings.map((value) => (
                        <SelectItem key={value} value={value}>
                          {value === "base64url"
                            ? "Base64URL"
                            : value === "base64"
                              ? "Base64"
                              : "Hex"}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {(
                  [
                    [copy.iv, encodeAesGcmValue(result.ivBytes, fieldEncoding)],
                    [
                      copy.ciphertext,
                      encodeAesGcmValue(result.ciphertextBytes, fieldEncoding),
                    ],
                    [
                      copy.tag,
                      encodeAesGcmValue(result.tagBytes, fieldEncoding),
                    ],
                  ] as const
                ).map(([label, value]) => (
                  <div key={label} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span>{label}</span>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => void copyText(value, locale)}
                      >
                        <Clipboard /> {copy.copy}
                      </Button>
                    </div>
                    <Textarea
                      className="min-h-20 resize-y font-mono text-xs"
                      aria-label={`${copy.rawOutput} ${label}`}
                      value={value}
                      readOnly
                      spellCheck={false}
                    />
                  </div>
                ))}
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      downloadBytes(
                        result.ciphertextBytes,
                        fileNameForCiphertext(result),
                      );
                      notifyDownload();
                    }}
                  >
                    <Download /> {copy.downloadCiphertext}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      downloadBytes(result.tagBytes, "aes-gcm-tag.bin");
                      notifyDownload();
                    }}
                  >
                    <Download /> {copy.downloadTag}
                  </Button>
                </div>
              </section>
            </>
          ) : null}

          {result?.operation === "decrypt" ? (
            <section className="space-y-3 rounded-md border p-3">
              <p className="font-medium">{copy.decrypted}</p>
              <p className="text-muted-foreground text-sm">
                {result.outputByteLength} {copy.bytes}
              </p>
              {result.text !== undefined ? (
                <>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => void copyText(result.text!, locale)}
                    >
                      <Clipboard /> {copy.copy}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        downloadText(result.text!, "aes-gcm-plaintext.txt");
                        notifyDownload();
                      }}
                    >
                      <Download /> {copy.downloadPlaintext}
                    </Button>
                  </div>
                  <Textarea
                    className="min-h-64 resize-y font-mono text-xs"
                    aria-label={copy.result}
                    value={result.text}
                    readOnly
                    spellCheck={false}
                  />
                </>
              ) : (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    downloadBytes(result.plaintextBytes, decryptedFileName);
                    notifyDownload();
                  }}
                >
                  <Download /> {copy.downloadPlaintext}
                </Button>
              )}
            </section>
          ) : null}

          {result && result.warnings.length > 0 ? (
            <div className="space-y-1 rounded-md border border-amber-500/40 bg-amber-500/5 p-3 text-sm text-amber-700 dark:text-amber-300">
              {result.warnings.map((warning) => (
                <p key={warning} className="flex gap-2">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0" /> {warning}
                </p>
              ))}
            </div>
          ) : null}

          {result ? (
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
                onClick={() => {
                  downloadText(
                    result.reportJson,
                    "aes-gcm-report.json",
                    "application/json;charset=utf-8",
                  );
                  notifyDownload();
                }}
              >
                <Download /> {copy.downloadReport}
              </Button>
            </div>
          ) : null}
        </div>
      </div>
      <TextFileOverwriteDialog {...envelopeFileImport.overwriteDialogProps} />
    </div>
  );
}
