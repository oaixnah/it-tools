"use client";

import {
  Clipboard,
  Download,
  FileUp,
  KeyRound,
  PenLine,
  Play,
  Square,
  Trash2,
} from "lucide-react";
import * as React from "react";

import { useToolExecutionHistory } from "@/components/layout/tool-history-provider";
import { useToolTextOutput } from "@/components/layout/tool-workspace-provider";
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
import type {
  EncodingRequest,
  EncodingResponse,
  JosePayload,
} from "@/lib/tools/encoding/types";
import {
  joseDetachedFileByteLimit,
  joseVerificationKeyByteLimit,
} from "@/lib/tools/jws-verification/transform";
import type {
  JoseDetachedPayload,
  JoseVerificationKeySource,
  JoseVerificationRequest,
  JoseVerificationResult,
} from "@/lib/tools/jws-verification/types";
import {
  supportedJoseAlgorithms,
  type SupportedJoseAlgorithm,
} from "@/lib/tools/jws-verification/algorithms";
import {
  joseSigningFileByteLimit,
  joseSigningKeyByteLimit,
} from "@/lib/tools/jws-signing/transform";
import type {
  JoseSigningRequest,
  JoseSigningResult,
  JoseSigningSerialization,
} from "@/lib/tools/jws-signing/types";
import type { ToolExecutor } from "@/lib/tools/types";
import type { StrictTextFilePolicy } from "@/lib/tools/text/file-import";
import { encodingWorkerExecutor } from "../encoding/worker-executor";
import { formatBytes } from "../encoding/shared";
import { copyText } from "../text/text-tool-shared";
import {
  TextFileOverwriteDialog,
  useStrictTextFileImport,
} from "../text/strict-text-file-import";
import { joseSigningWorkerExecutor } from "./signing-executor";
import { joseVerificationWorkerExecutor } from "./verification-executor";

const exampleToken =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjMiLCJpYXQiOjE3MDAwMDAwMDB9.c2lnbmF0dXJl";
const joseTokenFilePolicy = {
  extensions: [".txt", ".json", ".jwt", ".jws", ".jwe", ".token"],
  mimeTypes: [
    "text/plain",
    "application/json",
    "application/jwt",
    "application/jose",
    "application/jose+json",
  ],
  mimePrefixes: ["text/"],
} as const satisfies StrictTextFilePolicy;

type VerificationKeyKind = JoseVerificationKeySource["kind"];
type DetachedInputKind = JoseDetachedPayload["kind"];
type JoseMode = "inspect" | "generate";
type SigningPayloadKind = "text" | "file";

export function normalizeJoseResult(value: unknown) {
  if (!value || typeof value !== "object") return null;
  const candidate = value as Record<string, unknown>;
  if (candidate.kind !== "jose") return null;
  const signatures = Array.isArray(candidate.signatures)
    ? candidate.signatures.map((signature) => {
        const item = signature as Record<string, unknown>;
        return {
          ...item,
          verification:
            item.verification && typeof item.verification === "object"
              ? item.verification
              : { status: "not-requested" },
        };
      })
    : [];
  const { verified: _legacyVerified, ...normalized } = candidate;
  return {
    ...normalized,
    signatures,
    verification:
      candidate.verification && typeof candidate.verification === "object"
        ? candidate.verification
        : {
            status: "not-requested",
            attempted: 0,
            valid: 0,
            invalid: 0,
            unresolved: 0,
          },
  } as Extract<EncodingResponse, { kind: "jose" }>;
}

function reportJson(result: Extract<EncodingResponse, { kind: "jose" }>) {
  return JSON.stringify(result, null, 2);
}

function downloadReport(result: Extract<EncodingResponse, { kind: "jose" }>) {
  downloadText(
    reportJson(result),
    "jose-inspection.json",
    "application/json;charset=utf-8",
  );
}

function downloadText(value: string, name: string, type: string) {
  const anchor = document.createElement("a");
  anchor.href = URL.createObjectURL(new Blob([value], { type }));
  anchor.download = name;
  anchor.click();
  URL.revokeObjectURL(anchor.href);
}

function payloadText(payload: JosePayload, zh: boolean) {
  if (payload.kind === "json") return JSON.stringify(payload.json, null, 2);
  if (payload.kind === "text") return payload.text ?? "";
  if (payload.kind === "binary") return payload.hexPreview ?? "";
  if (payload.kind === "detached")
    return zh ? "载荷已分离" : "Detached payload";
  return zh
    ? `加密内容 · ${payload.byteLength ?? 0} 字节`
    : `Encrypted content · ${payload.byteLength ?? 0} bytes`;
}

export function JoseInspector({
  locale,
  executor = encodingWorkerExecutor,
  verificationExecutor = joseVerificationWorkerExecutor,
  signingExecutor = joseSigningWorkerExecutor,
}: {
  locale: Locale;
  executor?: ToolExecutor<EncodingRequest, EncodingResponse>;
  verificationExecutor?: ToolExecutor<
    JoseVerificationRequest,
    JoseVerificationResult
  >;
  signingExecutor?: ToolExecutor<JoseSigningRequest, JoseSigningResult>;
}) {
  const zh = locale === "zh";
  const [mode, setMode] = React.useState<JoseMode>("inspect");
  const [source, setSource] = React.useState(exampleToken);
  const [sourceWasImported, setSourceWasImported] = React.useState(false);
  const [result, setResult] = React.useState<Extract<
    EncodingResponse,
    { kind: "jose" }
  > | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [running, setRunning] = React.useState(false);
  const [verifying, setVerifying] = React.useState(false);
  const [verificationError, setVerificationError] = React.useState<
    string | null
  >(null);
  const [signing, setSigning] = React.useState(false);
  const [signingError, setSigningError] = React.useState<string | null>(null);
  const [signingResult, setSigningResult] =
    React.useState<JoseSigningResult | null>(null);
  const [lastSuccess, setLastSuccess] = React.useState<"inspect" | "generate">(
    "inspect",
  );
  const [signingAlgorithm, setSigningAlgorithm] =
    React.useState<SupportedJoseAlgorithm>("HS256");
  const [signingSerialization, setSigningSerialization] =
    React.useState<JoseSigningSerialization>("compact");
  const [signingPayloadKind, setSigningPayloadKind] =
    React.useState<SigningPayloadKind>("text");
  const [signingPayloadText, setSigningPayloadText] = React.useState(
    '{"sub":"123","iat":1700000000}',
  );
  const [signingPayloadFile, setSigningPayloadFile] =
    React.useState<File | null>(null);
  const [signingKeySource, setSigningKeySource] = React.useState("");
  const [signingKeyFile, setSigningKeyFile] = React.useState<File | null>(null);
  const [signingKid, setSigningKid] = React.useState("");
  const [signingTyp, setSigningTyp] = React.useState("JWT");
  const [signingCty, setSigningCty] = React.useState("");
  const [signingAdvancedHeader, setSigningAdvancedHeader] = React.useState("");
  const [signingDetached, setSigningDetached] = React.useState(false);
  const [signingUnencoded, setSigningUnencoded] = React.useState(false);
  const [keyKind, setKeyKind] =
    React.useState<VerificationKeyKind>("jwk-or-jwks");
  const [keySource, setKeySource] = React.useState("");
  const [keyFile, setKeyFile] = React.useState<File | null>(null);
  const [detachedKind, setDetachedKind] =
    React.useState<DetachedInputKind>("text");
  const [detachedText, setDetachedText] = React.useState("");
  const [detachedFile, setDetachedFile] = React.useState<File | null>(null);
  const fileRef = React.useRef<HTMLInputElement>(null);
  const keyFileRef = React.useRef<HTMLInputElement>(null);
  const detachedFileRef = React.useRef<HTMLInputElement>(null);
  const signingPayloadFileRef = React.useRef<HTMLInputElement>(null);
  const signingKeyFileRef = React.useRef<HTMLInputElement>(null);
  const controllerRef = React.useRef<AbortController | null>(null);
  const verificationControllerRef = React.useRef<AbortController | null>(null);
  const signingControllerRef = React.useRef<AbortController | null>(null);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  const fileImport = useStrictTextFileImport({
    locale,
    value: source,
    targetLabel: "JWT / JWS / JWE",
    policy: joseTokenFilePolicy,
    onImport: (value) => {
      setSource(value);
      setSourceWasImported(true);
      resetResult();
    },
  });
  const primaryOutput =
    lastSuccess === "generate" && signingResult
      ? signingResult.serialized
      : result
        ? JSON.stringify(result, null, 2)
        : "";
  useToolTextOutput(primaryOutput);

  React.useEffect(
    () =>
      registerRestore({
        kind: "jose-inspector",
        hasContent: () => Boolean(source || result),
        restore: (snapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "jose-inspector" ||
            !snapshot.state ||
            typeof snapshot.state !== "object"
          )
            return;
          const state = snapshot.state as Record<string, unknown>;
          if (typeof state.source === "string") setSource(state.source);
          setSourceWasImported(false);
          setResult(normalizeJoseResult(state.result));
        },
      }),
    [registerRestore, result, source],
  );

  function resetResult() {
    verificationControllerRef.current?.abort();
    setResult(null);
    setError(null);
    setVerificationError(null);
    setVerifying(false);
    setLastSuccess("inspect");
  }

  React.useEffect(
    () => () => {
      controllerRef.current?.abort();
      verificationControllerRef.current?.abort();
      signingControllerRef.current?.abort();
    },
    [],
  );

  async function inspect() {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setRunning(true);
    setError(null);
    const startedAt = Date.now();
    const request: EncodingRequest = {
      kind: "jose-inspect",
      text: source,
      referenceTimeSeconds: Math.floor(startedAt / 1000),
    };
    let next;
    try {
      next = await executor.execute(request, { signal: controller.signal });
    } catch (executionError) {
      if (controller.signal.aborted) return;
      setRunning(false);
      setResult(null);
      setError(
        executionError instanceof Error
          ? executionError.message
          : zh
            ? "检查失败。"
            : "Inspection failed.",
      );
      return;
    }
    if (controller.signal.aborted) return;
    setRunning(false);
    if (!next.ok) {
      setResult(null);
      setError(next.error.message);
      return;
    }
    if (next.value.kind !== "jose") return;
    setResult(next.value);
    setLastSuccess("inspect");
    if (sourceWasImported) return;
    await recordSuccess({
      action: "analyze",
      startedAt,
      input: request,
      output: next.value,
      detail: `${next.value.family.toUpperCase()} · ${next.value.serialization}`,
      snapshot: {
        version: 1,
        kind: "jose-inspector",
        state: { source, result: next.value },
      },
    });
  }

  async function verifySignatures() {
    if (!result || result.family !== "jws" || verifying) return;
    if (!keyFile && !keySource.trim()) {
      setVerificationError(
        zh ? "请提供验签密钥或 JWKS。" : "Provide a verification key or JWKS.",
      );
      return;
    }
    if (keyFile && keyFile.size > joseVerificationKeyByteLimit) {
      setVerificationError(
        zh ? "密钥输入上限为 1 MiB。" : "Key input is limited to 1 MiB.",
      );
      return;
    }
    if (
      result.payload.kind === "detached" &&
      detachedKind === "file" &&
      !detachedFile
    ) {
      setVerificationError(
        zh ? "请选择分离载荷文件。" : "Choose the detached payload file.",
      );
      return;
    }
    if (detachedFile && detachedFile.size > joseDetachedFileByteLimit) {
      setVerificationError(
        zh
          ? "分离载荷文件上限为 50 MiB。"
          : "Detached payload files are limited to 50 MiB.",
      );
      return;
    }

    try {
      const keySourceValue = keyFile
        ? {
            kind: "file" as const,
            bytes: new Uint8Array(await keyFile.arrayBuffer()),
            fileName: keyFile.name,
          }
        : { kind: "text" as const, text: keySource };
      let detachedPayload: JoseDetachedPayload | undefined;
      if (result.payload.kind === "detached") {
        detachedPayload =
          detachedKind === "file"
            ? {
                kind: "file",
                bytes: new Uint8Array(await detachedFile!.arrayBuffer()),
                fileName: detachedFile!.name,
              }
            : { kind: "text", text: detachedText };
      }
      const request: JoseVerificationRequest = {
        source,
        referenceTimeSeconds: Math.floor(Date.now() / 1000),
        key: { kind: keyKind, source: keySourceValue },
        detachedPayload,
      };
      const controller = new AbortController();
      verificationControllerRef.current = controller;
      setVerifying(true);
      setVerificationError(null);
      const next = await verificationExecutor.execute(request, {
        signal: controller.signal,
      });
      if (verificationControllerRef.current === controller) {
        verificationControllerRef.current = null;
      }
      if (controller.signal.aborted) return;
      setVerifying(false);
      if (!next.ok) {
        setVerificationError(next.error.message);
        return;
      }
      setResult(next.value.report);
      setLastSuccess("inspect");
    } catch {
      setVerifying(false);
      setVerificationError(
        zh ? "无法读取验签输入。" : "Could not read the verification input.",
      );
    }
  }

  async function generateJws() {
    if (signing) return;
    if (!signingKeyFile && !signingKeySource.trim()) {
      setSigningError(
        zh ? "请提供本地签名密钥。" : "Provide a local signing key.",
      );
      return;
    }
    if (signingKeyFile && signingKeyFile.size > joseSigningKeyByteLimit) {
      setSigningError(
        zh ? "密钥输入上限为 1 MiB。" : "Key input is limited to 1 MiB.",
      );
      return;
    }
    if (signingPayloadKind === "file" && !signingPayloadFile) {
      setSigningError(zh ? "请选择载荷文件。" : "Choose a payload file.");
      return;
    }
    if (
      signingPayloadFile &&
      signingPayloadFile.size > joseSigningFileByteLimit
    ) {
      setSigningError(
        zh ? "载荷文件上限为 50 MiB。" : "Payload files are limited to 50 MiB.",
      );
      return;
    }

    try {
      const payload =
        signingPayloadKind === "file"
          ? {
              kind: "file" as const,
              bytes: new Uint8Array(await signingPayloadFile!.arrayBuffer()),
              fileName: signingPayloadFile!.name,
            }
          : { kind: "text" as const, text: signingPayloadText };
      const key = signingKeyFile
        ? {
            kind: "file" as const,
            bytes: new Uint8Array(await signingKeyFile.arrayBuffer()),
            fileName: signingKeyFile.name,
          }
        : { kind: "text" as const, text: signingKeySource };
      const request: JoseSigningRequest = {
        algorithm: signingAlgorithm,
        serialization: signingSerialization,
        payload,
        key,
        protectedHeader: {
          kid: signingKid,
          typ: signingTyp,
          cty: signingCty,
          advancedJson: signingAdvancedHeader,
        },
        detached: signingDetached,
        unencodedPayload: signingUnencoded,
        referenceTimeSeconds: Math.floor(Date.now() / 1000),
      };
      const controller = new AbortController();
      signingControllerRef.current = controller;
      setSigning(true);
      setSigningError(null);
      const startedAt = Date.now();
      const next = await signingExecutor.execute(request, {
        signal: controller.signal,
      });
      if (signingControllerRef.current === controller) {
        signingControllerRef.current = null;
      }
      if (controller.signal.aborted) return;
      setSigning(false);
      if (!next.ok) {
        setSigningError(next.error.message);
        return;
      }
      setSigningResult(next.value);
      setSource(next.value.serialized);
      setSourceWasImported(false);
      setResult(next.value.report);
      setError(null);
      setVerificationError(null);
      setLastSuccess("generate");
      setMode("inspect");
      await recordSuccess({
        action: "generate",
        startedAt,
        input: {
          algorithm: request.algorithm,
          serialization: request.serialization,
          payloadKind: request.payload.kind,
          payloadByteLength: next.value.payloadByteLength,
          detached: request.detached,
          unencodedPayload: request.unencodedPayload,
        },
        output: next.value,
        detail: `${request.algorithm} · ${request.serialization}`,
        snapshot: {
          version: 1,
          kind: "jose-inspector",
          state: { source: next.value.serialized, result: next.value.report },
        },
      });
    } catch {
      setSigning(false);
      setSigningError(
        zh ? "无法读取签名输入。" : "Could not read the signing input.",
      );
    }
  }

  function clear() {
    controllerRef.current?.abort();
    verificationControllerRef.current?.abort();
    signingControllerRef.current?.abort();
    fileImport.clearFileError();
    setSource("");
    setSourceWasImported(false);
    setResult(null);
    setError(null);
    setRunning(false);
    setVerifying(false);
    setVerificationError(null);
    setSigning(false);
    setSigningError(null);
    setSigningResult(null);
    setLastSuccess("inspect");
    setKeySource("");
    setKeyFile(null);
    setDetachedText("");
    setDetachedFile(null);
    setSigningPayloadText("");
    setSigningPayloadFile(null);
    setSigningKeySource("");
    setSigningKeyFile(null);
    setSigningKid("");
    setSigningTyp("");
    setSigningCty("");
    setSigningAdvancedHeader("");
    setSigningDetached(false);
    setSigningUnencoded(false);
    if (keyFileRef.current) keyFileRef.current.value = "";
    if (detachedFileRef.current) detachedFileRef.current.value = "";
    if (signingPayloadFileRef.current) signingPayloadFileRef.current.value = "";
    if (signingKeyFileRef.current) signingKeyFileRef.current.value = "";
  }

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-muted/20 flex flex-wrap items-center gap-2 border-b p-3">
        <Select
          value={mode}
          onValueChange={(value) => {
            fileImport.clearFileError();
            controllerRef.current?.abort();
            verificationControllerRef.current?.abort();
            signingControllerRef.current?.abort();
            setRunning(false);
            setVerifying(false);
            setSigning(false);
            setMode(value as JoseMode);
          }}
        >
          <SelectTrigger
            aria-label={zh ? "JOSE 操作" : "JOSE operation"}
            controlSize="sm"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="inspect">
              {zh ? "检查 / 验签" : "Inspect / verify"}
            </SelectItem>
            <SelectItem value="generate">
              {zh ? "生成 JWS" : "Generate JWS"}
            </SelectItem>
          </SelectContent>
        </Select>
        {mode === "inspect" ? (
          <>
            <Button
              size="sm"
              variant="outline"
              onClick={() => fileRef.current?.click()}
            >
              <FileUp />
              {zh ? "选择文件" : "Choose file"}
            </Button>
            <input
              ref={fileRef}
              className="sr-only"
              type="file"
              accept={fileImport.accept}
              aria-label={zh ? "选择令牌文件" : "Choose token file"}
              onChange={(event) => void fileImport.upload(event)}
            />
            <Button
              size="sm"
              disabled={running || !source}
              onClick={() => void inspect()}
            >
              <Play />
              {zh ? "检查" : "Inspect"}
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
                <Square />
                {zh ? "取消" : "Cancel"}
              </Button>
            ) : null}
          </>
        ) : (
          <>
            <Button
              size="sm"
              disabled={signing}
              onClick={() => void generateJws()}
            >
              <PenLine />
              {zh ? "生成并自验" : "Generate and self-verify"}
            </Button>
            {signing ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  signingControllerRef.current?.abort();
                  setSigning(false);
                }}
              >
                <Square />
                {zh ? "取消签名" : "Cancel signing"}
              </Button>
            ) : null}
          </>
        )}
        <Button size="sm" variant="ghost" onClick={clear}>
          <Trash2 />
          {zh ? "清空" : "Clear"}
        </Button>
        <div className="ml-auto flex items-center gap-1">
          <Button
            size="sm"
            variant="ghost"
            disabled={!primaryOutput}
            onClick={() =>
              primaryOutput && void copyText(primaryOutput, locale)
            }
          >
            <Clipboard />
            {lastSuccess === "generate"
              ? zh
                ? "复制 JWS"
                : "Copy JWS"
              : zh
                ? "复制报告"
                : "Copy report"}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={!primaryOutput}
            onClick={() => {
              if (lastSuccess === "generate" && signingResult) {
                downloadText(
                  signingResult.serialized,
                  signingResult.serialization === "compact"
                    ? "generated.jws"
                    : "generated-jws.json",
                  signingResult.serialization === "compact"
                    ? "application/jose"
                    : "application/jose+json",
                );
              } else if (result) downloadReport(result);
            }}
          >
            <Download />
            {lastSuccess === "generate"
              ? zh
                ? "下载 JWS"
                : "Download JWS"
              : zh
                ? "下载报告"
                : "Download report"}
          </Button>
        </div>
      </div>
      {fileImport.fileError ? (
        <p
          role="alert"
          className="border-b px-3 py-2 text-xs text-red-600 dark:text-red-400"
        >
          {fileImport.fileError}
        </p>
      ) : null}
      {mode === "generate" ? (
        <section
          aria-label={zh ? "JWS 生成" : "JWS generation"}
          className="grid flex-1 gap-0 lg:grid-cols-2 lg:divide-x"
        >
          <div className="space-y-4 p-3">
            <div>
              <h2 className="text-sm font-semibold">
                {zh ? "载荷" : "Payload"}
              </h2>
              <p className="text-muted-foreground mt-1 text-xs">
                {zh
                  ? "文本上限 5 MiB，原始文件上限 50 MiB；大文件请使用分离载荷。"
                  : "Text is limited to 5 MiB and raw files to 50 MiB; use a detached payload for large files."}
              </p>
            </div>
            <Select
              value={signingPayloadKind}
              onValueChange={(value) => {
                const kind = value as SigningPayloadKind;
                setSigningPayloadKind(kind);
                setSigningPayloadFile(null);
                if (kind === "file" && signingUnencoded) {
                  setSigningDetached(true);
                }
                setSigningError(null);
                if (signingPayloadFileRef.current)
                  signingPayloadFileRef.current.value = "";
              }}
            >
              <SelectTrigger
                aria-label={zh ? "签名载荷类型" : "Signing payload type"}
                controlSize="sm"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="text">UTF-8 text</SelectItem>
                <SelectItem value="file">
                  {zh ? "原始文件" : "Raw file"}
                </SelectItem>
              </SelectContent>
            </Select>
            {signingPayloadKind === "text" ? (
              <Textarea
                aria-label={zh ? "签名载荷文本" : "Signing payload text"}
                className="min-h-72 font-mono text-sm"
                value={signingPayloadText}
                spellCheck={false}
                onChange={(event) => {
                  setSigningPayloadText(event.target.value);
                  setSigningError(null);
                }}
              />
            ) : (
              <div className="flex flex-wrap items-center gap-2 rounded-md border p-3">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => signingPayloadFileRef.current?.click()}
                >
                  <FileUp />
                  {zh ? "选择载荷文件" : "Choose payload file"}
                </Button>
                <input
                  ref={signingPayloadFileRef}
                  type="file"
                  className="sr-only"
                  aria-label={
                    zh ? "选择签名载荷文件" : "Choose signing payload file"
                  }
                  onChange={(event) => {
                    setSigningPayloadFile(event.target.files?.[0] ?? null);
                    setSigningError(null);
                  }}
                />
                <span className="text-muted-foreground text-xs">
                  {signingPayloadFile
                    ? `${signingPayloadFile.name} · ${formatBytes(signingPayloadFile.size)}`
                    : zh
                      ? "尚未选择文件"
                      : "No file selected"}
                </span>
              </div>
            )}
          </div>

          <div className="space-y-4 p-3">
            <div>
              <h2 className="text-sm font-semibold">
                {zh ? "签名设置" : "Signing settings"}
              </h2>
              <p className="mt-1 text-xs font-medium text-amber-700 dark:text-amber-300">
                {zh
                  ? "密钥只在当前组件和 Worker 任务内存在，不进入草稿、历史、报告或传递载荷。"
                  : "Keys exist only in this component and Worker task; they never enter drafts, history, reports, or handoff payloads."}
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1 text-xs font-semibold">
                <span>{zh ? "算法" : "Algorithm"}</span>
                <Select
                  value={signingAlgorithm}
                  onValueChange={(value) => {
                    setSigningAlgorithm(value as SupportedJoseAlgorithm);
                    setSigningKeySource("");
                    setSigningKeyFile(null);
                    setSigningError(null);
                    if (signingKeyFileRef.current)
                      signingKeyFileRef.current.value = "";
                  }}
                >
                  <SelectTrigger
                    aria-label={zh ? "JWS 签名算法" : "JWS signing algorithm"}
                    controlSize="sm"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {supportedJoseAlgorithms.map((algorithm) => (
                      <SelectItem key={algorithm} value={algorithm}>
                        {algorithm}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </label>
              <label className="block space-y-1 text-xs font-semibold">
                <span>{zh ? "序列化" : "Serialization"}</span>
                <Select
                  value={signingSerialization}
                  onValueChange={(value) => {
                    const serialization = value as JoseSigningSerialization;
                    setSigningSerialization(serialization);
                    if (serialization === "compact" && signingUnencoded) {
                      setSigningDetached(true);
                    }
                    setSigningError(null);
                  }}
                >
                  <SelectTrigger
                    aria-label={zh ? "JWS 序列化" : "JWS serialization"}
                    controlSize="sm"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="compact">Compact</SelectItem>
                    <SelectItem value="flattened-json">
                      Flattened JSON
                    </SelectItem>
                  </SelectContent>
                </Select>
              </label>
            </div>

            <div className="flex flex-wrap gap-4 text-xs">
              <label className={compactCheckboxLabelClasses}>
                <Checkbox
                  aria-label={zh ? "使用分离载荷" : "Use detached payload"}
                  checked={signingDetached}
                  disabled={
                    signingUnencoded &&
                    (signingSerialization === "compact" ||
                      signingPayloadKind === "file")
                  }
                  onCheckedChange={(checked) => {
                    setSigningDetached(checked === true);
                    setSigningError(null);
                  }}
                />
                {zh ? "分离载荷" : "Detached payload"}
              </label>
              <label className={compactCheckboxLabelClasses}>
                <Checkbox
                  aria-label={zh ? "使用 b64=false" : "Use b64=false"}
                  checked={signingUnencoded}
                  onCheckedChange={(checked) => {
                    const enabled = checked === true;
                    setSigningUnencoded(enabled);
                    if (
                      enabled &&
                      (signingSerialization === "compact" ||
                        signingPayloadKind === "file")
                    ) {
                      setSigningDetached(true);
                    }
                    setSigningError(null);
                  }}
                />
                RFC 7797 b64=false
              </label>
            </div>

            <div className="grid gap-2 sm:grid-cols-3">
              <label className="block space-y-1 text-xs font-semibold">
                <span>kid</span>
                <Input
                  aria-label="kid"
                  controlSize="sm"
                  value={signingKid}
                  onChange={(event) => setSigningKid(event.target.value)}
                />
              </label>
              <label className="block space-y-1 text-xs font-semibold">
                <span>typ</span>
                <Input
                  aria-label="typ"
                  controlSize="sm"
                  value={signingTyp}
                  onChange={(event) => setSigningTyp(event.target.value)}
                />
              </label>
              <label className="block space-y-1 text-xs font-semibold">
                <span>cty</span>
                <Input
                  aria-label="cty"
                  controlSize="sm"
                  value={signingCty}
                  onChange={(event) => setSigningCty(event.target.value)}
                />
              </label>
            </div>
            <label className="block space-y-1 text-xs font-semibold">
              <span>
                {zh
                  ? "高级受保护 Header JSON"
                  : "Advanced protected Header JSON"}
              </span>
              <Textarea
                aria-label={
                  zh
                    ? "高级受保护 Header JSON"
                    : "Advanced protected Header JSON"
                }
                className="min-h-20 font-mono text-xs"
                value={signingAdvancedHeader}
                placeholder='{"tenant":"example"}'
                spellCheck={false}
                onChange={(event) => {
                  setSigningAdvancedHeader(event.target.value);
                  setSigningError(null);
                }}
              />
            </label>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => signingKeyFileRef.current?.click()}
                >
                  <FileUp />
                  {zh ? "选择签名密钥文件" : "Choose signing key file"}
                </Button>
                <input
                  ref={signingKeyFileRef}
                  type="file"
                  className="sr-only"
                  aria-label={
                    zh ? "选择签名密钥文件" : "Choose signing key file"
                  }
                  accept=".json,.jwk,.pem,.der,application/json"
                  onChange={(event) => {
                    const file = event.target.files?.[0] ?? null;
                    setSigningKeyFile(file);
                    if (file) setSigningKeySource("");
                    setSigningError(null);
                  }}
                />
                <span className="text-muted-foreground text-xs">
                  {signingKeyFile
                    ? `${signingKeyFile.name} · ${formatBytes(signingKeyFile.size)}`
                    : signingAlgorithm.startsWith("HS")
                      ? "oct JWK"
                      : zh
                        ? "私有 JWK 或 PKCS#8"
                        : "Private JWK or PKCS#8"}
                </span>
              </div>
              {!signingKeyFile ? (
                <Textarea
                  aria-label={zh ? "签名密钥" : "Signing key"}
                  className="min-h-32 font-mono text-xs"
                  value={signingKeySource}
                  spellCheck={false}
                  placeholder={
                    signingAlgorithm.startsWith("HS")
                      ? '{"kty":"oct","k":"...","key_ops":["sign"]}'
                      : "-----BEGIN PRIVATE KEY-----"
                  }
                  onChange={(event) => {
                    setSigningKeySource(event.target.value);
                    setSigningError(null);
                  }}
                />
              ) : null}
            </div>

            {signingError ? (
              <p
                role="alert"
                className="text-xs text-red-600 dark:text-red-400"
              >
                {signingError}
              </p>
            ) : null}
          </div>
        </section>
      ) : (
        <>
          <p className="border-b px-3 py-2 text-xs font-medium text-amber-700 dark:text-amber-300">
            {zh
              ? "检查默认只解析结构；JWS 只有在你显式提供密钥后才会验签，JWE 不会解密。签名有效不等于令牌、证书或 Claims 值得信任。"
              : "Inspection parses structure only. JWS verification runs only with a key you explicitly provide, and JWE is not decrypted. A valid signature does not establish token, certificate, or claim trust."}
          </p>
          {error ? (
            <p
              role="alert"
              className="border-b px-3 py-2 text-xs text-red-600 dark:text-red-400"
            >
              {error}
            </p>
          ) : null}
          {result?.family === "jws" ? (
            <section
              aria-label={zh ? "JWS 验签" : "JWS verification"}
              className="bg-muted/10 space-y-3 border-b p-3"
            >
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="flex items-center gap-1.5 text-sm font-semibold">
                  <KeyRound className="size-4" />
                  {zh
                    ? "可选的本地 JWS 验签"
                    : "Optional local JWS verification"}
                </h2>
                <label className="inline-flex items-center gap-1.5 text-xs">
                  <span>{zh ? "密钥来源" : "Key source"}</span>
                  <Select
                    value={keyKind}
                    onValueChange={(value) => {
                      setKeyKind(value as VerificationKeyKind);
                      setKeySource("");
                      setKeyFile(null);
                      setVerificationError(null);
                      if (keyFileRef.current) keyFileRef.current.value = "";
                    }}
                  >
                    <SelectTrigger
                      aria-label={
                        zh ? "验签密钥来源" : "Verification key source"
                      }
                      controlSize="sm"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="jwk-or-jwks">JWK / JWKS</SelectItem>
                      <SelectItem value="public-key">
                        {zh ? "SPKI 公钥" : "SPKI public key"}
                      </SelectItem>
                      <SelectItem value="x509-certificate">
                        {zh ? "X.509 证书" : "X.509 certificate"}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </label>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => keyFileRef.current?.click()}
                >
                  <FileUp />
                  {zh ? "选择密钥文件" : "Choose key file"}
                </Button>
                <input
                  ref={keyFileRef}
                  type="file"
                  className="sr-only"
                  aria-label={
                    zh ? "选择验签密钥文件" : "Choose verification key file"
                  }
                  accept=".json,.jwk,.jwks,.pem,.der,.cer,.crt,application/json"
                  onChange={(event) => {
                    const file = event.target.files?.[0] ?? null;
                    setKeyFile(file);
                    if (file) setKeySource("");
                    setVerificationError(null);
                  }}
                />
                {keyFile ? (
                  <span className="text-muted-foreground text-xs">
                    {keyFile.name} · {formatBytes(keyFile.size)}
                  </span>
                ) : null}
              </div>
              {!keyFile ? (
                <div>
                  <label
                    htmlFor="jose-verification-key"
                    className="mb-1 block text-xs font-semibold"
                  >
                    {keyKind === "jwk-or-jwks"
                      ? "JWK / JWKS"
                      : keyKind === "public-key"
                        ? zh
                          ? "PUBLIC KEY PEM"
                          : "PUBLIC KEY PEM"
                        : zh
                          ? "X.509 证书 PEM"
                          : "X.509 certificate PEM"}
                  </label>
                  <Textarea
                    id="jose-verification-key"
                    aria-label={zh ? "验签密钥" : "Verification key"}
                    className="font-mono text-xs"
                    value={keySource}
                    spellCheck={false}
                    onChange={(event) => {
                      setKeySource(event.target.value);
                      setVerificationError(null);
                    }}
                  />
                </div>
              ) : null}

              {result.payload.kind === "detached" ? (
                <div className="space-y-2 rounded-md border p-2">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-xs font-semibold">
                      {zh ? "分离载荷" : "Detached payload"}
                    </span>
                    <Select
                      value={detachedKind}
                      onValueChange={(value) => {
                        setDetachedKind(value as DetachedInputKind);
                        setDetachedFile(null);
                        setVerificationError(null);
                        if (detachedFileRef.current)
                          detachedFileRef.current.value = "";
                      }}
                    >
                      <SelectTrigger
                        aria-label={
                          zh ? "分离载荷类型" : "Detached payload type"
                        }
                        controlSize="sm"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="text">UTF-8 text</SelectItem>
                        <SelectItem value="file">
                          {zh ? "原始文件" : "Raw file"}
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  {detachedKind === "text" ? (
                    <Textarea
                      aria-label={zh ? "分离载荷文本" : "Detached payload text"}
                      className="min-h-20 font-mono text-xs"
                      value={detachedText}
                      onChange={(event) => {
                        setDetachedText(event.target.value);
                        setVerificationError(null);
                      }}
                    />
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => detachedFileRef.current?.click()}
                      >
                        <FileUp />
                        {zh ? "选择载荷文件" : "Choose payload file"}
                      </Button>
                      <input
                        ref={detachedFileRef}
                        type="file"
                        className="sr-only"
                        aria-label={
                          zh
                            ? "选择分离载荷文件"
                            : "Choose detached payload file"
                        }
                        onChange={(event) => {
                          setDetachedFile(event.target.files?.[0] ?? null);
                          setVerificationError(null);
                        }}
                      />
                      {detachedFile ? (
                        <span className="text-muted-foreground text-xs">
                          {detachedFile.name} · {formatBytes(detachedFile.size)}
                        </span>
                      ) : null}
                    </div>
                  )}
                </div>
              ) : null}

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  disabled={verifying}
                  onClick={() => void verifySignatures()}
                >
                  <KeyRound />
                  {zh ? "验证签名" : "Verify signatures"}
                </Button>
                {verifying ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      verificationControllerRef.current?.abort();
                      setVerifying(false);
                    }}
                  >
                    <Square />
                    {zh ? "取消验签" : "Cancel verification"}
                  </Button>
                ) : null}
                <span className="text-muted-foreground text-xs">
                  {zh
                    ? "不会使用 Header 内嵌密钥或访问远程 JWKS。"
                    : "Embedded header keys and remote JWKS URLs are never used."}
                </span>
              </div>
              {verificationError ? (
                <p
                  role="alert"
                  className="text-xs text-red-600 dark:text-red-400"
                >
                  {verificationError}
                </p>
              ) : null}
            </section>
          ) : null}
          <div className="grid flex-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:divide-x">
            <section className="flex min-h-96 min-w-0 flex-col p-3">
              <label
                htmlFor="jose-input"
                className="mb-2 text-xs font-semibold"
              >
                JWT / JWS / JWE
              </label>
              <WorkspaceTextarea
                id="jose-input"
                aria-label="JWT / JWS / JWE"
                className="min-h-80 flex-1 resize-none font-mono text-sm break-all"
                value={source}
                spellCheck={false}
                onChange={(event) => {
                  fileImport.clearFileError();
                  setSource(event.target.value);
                  setSourceWasImported(false);
                  resetResult();
                }}
                workspacePersistenceDisabled={sourceWasImported}
              />
            </section>
            <section
              aria-label={zh ? "检查报告" : "Inspection report"}
              className="min-h-96 min-w-0 p-3"
            >
              {!result ? (
                <p className="text-muted-foreground text-sm">
                  {zh
                    ? "提交令牌后将在此显示结构报告。"
                    : "Submit a token to see its structure report."}
                </p>
              ) : (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      variant={result.validStructure ? "secondary" : "outline"}
                      className={
                        result.validStructure
                          ? undefined
                          : "border-red-500 text-red-600 dark:text-red-400"
                      }
                    >
                      {result.validStructure
                        ? zh
                          ? "结构通过"
                          : "Structure passed"
                        : zh
                          ? "结构问题"
                          : "Structure issues"}
                    </Badge>
                    <Badge variant="outline">
                      {result.family.toUpperCase()}
                    </Badge>
                    <Badge variant="outline">{result.serialization}</Badge>
                    {result.verification.status !== "not-requested" ? (
                      <Badge
                        variant="outline"
                        className={
                          result.verification.invalid > 0
                            ? "border-red-500 text-red-600 dark:text-red-400"
                            : result.verification.valid > 0 &&
                                result.verification.unresolved === 0
                              ? "border-emerald-600 text-emerald-700 dark:text-emerald-400"
                              : "border-amber-500 text-amber-700 dark:text-amber-300"
                        }
                      >
                        {zh ? "验签" : "Verification"} ·{" "}
                        {result.verification.valid}/{result.signatures.length}{" "}
                        {zh ? "有效" : "valid"}
                      </Badge>
                    ) : null}
                    <span className="text-muted-foreground text-xs">
                      {formatBytes(result.stats.inputBytes)}
                    </span>
                  </div>

                  {result.verification.status !== "not-requested" ? (
                    <div className="rounded-md border p-2 text-xs">
                      <div className="font-semibold">
                        {zh
                          ? "密码学验签汇总"
                          : "Cryptographic verification summary"}
                      </div>
                      <div className="text-muted-foreground mt-1">
                        {zh
                          ? `${result.verification.valid} 有效 · ${result.verification.invalid} 无效 · ${result.verification.unresolved} 未决`
                          : `${result.verification.valid} valid · ${result.verification.invalid} invalid · ${result.verification.unresolved} unresolved`}
                      </div>
                      <p className="mt-1 text-amber-700 dark:text-amber-300">
                        {zh
                          ? "此结果只证明所提供密钥对应的签名，不评价签发者、权限、Claims 或证书信任。"
                          : "This proves only the signature for the supplied key; it does not evaluate issuer, authorization, claims, or certificate trust."}
                      </p>
                    </div>
                  ) : null}

                  {result.issues.length > 0 ? (
                    <div>
                      <h2 className="mb-2 text-sm font-semibold">
                        {zh ? "检查结果" : "Findings"}
                      </h2>
                      <ul className="space-y-1 text-xs">
                        {result.issues.map((item, index) => (
                          <li
                            key={`${item.code}-${index}`}
                            className={
                              item.severity === "error"
                                ? "text-red-600 dark:text-red-400"
                                : item.severity === "warning"
                                  ? "text-amber-700 dark:text-amber-300"
                                  : "text-muted-foreground"
                            }
                          >
                            <span className="font-semibold">
                              {item.severity.toUpperCase()}
                            </span>
                            {" · "}
                            {item.message}
                            {item.path ? ` (${item.path})` : ""}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  <div>
                    <h2 className="mb-2 text-sm font-semibold">Header</h2>
                    <div className="space-y-2">
                      {result.headers.map((header) => (
                        <div
                          key={header.location}
                          className="bg-muted/30 rounded-md border p-2"
                        >
                          <div className="text-muted-foreground mb-1 text-xs">
                            {header.location} ·{" "}
                            {header.protected
                              ? zh
                                ? "受保护"
                                : "protected"
                              : zh
                                ? "未保护"
                                : "unprotected"}
                          </div>
                          <pre className="overflow-x-auto text-xs">
                            {JSON.stringify(header.value, null, 2)}
                          </pre>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <h2 className="mb-2 text-sm font-semibold">
                      {zh ? "载荷" : "Payload"}
                    </h2>
                    <pre className="bg-muted/30 max-h-80 overflow-auto rounded-md border p-2 text-xs break-all whitespace-pre-wrap">
                      {payloadText(result.payload, zh)}
                    </pre>
                  </div>

                  {result.claims.length > 0 ? (
                    <div>
                      <h2 className="mb-2 text-sm font-semibold">JWT Claims</h2>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="text-muted-foreground">
                            <tr>
                              <th className="px-2 py-1">
                                {zh ? "声明" : "Claim"}
                              </th>
                              <th className="px-2 py-1">
                                {zh ? "值" : "Value"}
                              </th>
                              <th className="px-2 py-1">
                                {zh ? "时间/状态" : "Time/status"}
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {result.claims.map((claim) => (
                              <tr key={claim.name} className="border-t">
                                <td className="px-2 py-1 font-mono">
                                  {claim.name}
                                </td>
                                <td className="px-2 py-1 font-mono">
                                  {JSON.stringify(claim.value)}
                                </td>
                                <td className="px-2 py-1">
                                  {claim.isoTime ?? claim.status ?? "—"}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ) : null}

                  {result.signatures.length > 0 ||
                  result.recipients.length > 0 ? (
                    <div>
                      <h2 className="mb-2 text-sm font-semibold">
                        {result.family === "jws"
                          ? zh
                            ? "签名摘要"
                            : "Signature summary"
                          : zh
                            ? "接收者摘要"
                            : "Recipient summary"}
                      </h2>
                      <ul className="space-y-1 text-xs">
                        {result.signatures.map((signature) => (
                          <li
                            key={signature.index}
                            className="rounded-md border px-2 py-1.5"
                          >
                            #{signature.index + 1} · {signature.signatureBytes}{" "}
                            {zh ? "字节" : "bytes"}
                            {signature.empty
                              ? ` · ${zh ? "空签名" : "empty"}`
                              : ""}
                            {signature.algorithm
                              ? ` · ${signature.algorithm}`
                              : ""}
                            {signature.keyId ? ` · kid=${signature.keyId}` : ""}
                            <div
                              className={
                                signature.verification.status === "valid"
                                  ? "mt-1 text-emerald-700 dark:text-emerald-400"
                                  : signature.verification.status === "invalid"
                                    ? "mt-1 text-red-600 dark:text-red-400"
                                    : "text-muted-foreground mt-1"
                              }
                            >
                              {signature.verification.status}
                              {signature.verification.keyType
                                ? ` · ${signature.verification.keyType}`
                                : ""}
                              {signature.verification.message
                                ? ` · ${signature.verification.message}`
                                : ""}
                            </div>
                          </li>
                        ))}
                        {result.recipients.map((recipient) => (
                          <li key={recipient.index}>
                            #{recipient.index + 1} ·{" "}
                            {recipient.encryptedKeyBytes}{" "}
                            {zh ? "字节加密密钥" : "encrypted-key bytes"}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  {result.verification.certificate ? (
                    <div>
                      <h2 className="mb-2 text-sm font-semibold">
                        {zh ? "证书公开摘要" : "Public certificate summary"}
                      </h2>
                      <dl className="grid gap-1 rounded-md border p-2 text-xs sm:grid-cols-[auto_1fr]">
                        <dt className="font-semibold">Subject</dt>
                        <dd className="break-all">
                          {result.verification.certificate.subject}
                        </dd>
                        <dt className="font-semibold">
                          {zh ? "有效期状态" : "Validity"}
                        </dt>
                        <dd>
                          {result.verification.certificate.validity.status}
                        </dd>
                        <dt className="font-semibold">KeyUsage</dt>
                        <dd>
                          {result.verification.certificate.keyUsage.join(
                            ", ",
                          ) || "—"}
                        </dd>
                        <dt className="font-semibold">SHA-256</dt>
                        <dd className="font-mono break-all">
                          {result.verification.certificate.fingerprintSha256}
                        </dd>
                        <dt className="font-semibold">
                          {zh ? "信任评价" : "Trust evaluation"}
                        </dt>
                        <dd>
                          {result.verification.certificate.trustEvaluation}
                        </dd>
                      </dl>
                    </div>
                  ) : null}
                </div>
              )}
            </section>
          </div>
        </>
      )}
      <TextFileOverwriteDialog {...fileImport.overwriteDialogProps} />
    </div>
  );
}
