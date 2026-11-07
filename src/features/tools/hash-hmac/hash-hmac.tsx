"use client";

import {
  CircleCheck,
  CircleX,
  Clipboard,
  Download,
  FileUp,
  Hash,
  KeyRound,
  Play,
  ShieldCheck,
  Square,
  TriangleAlert,
} from "lucide-react";
import * as React from "react";

import { useToolExecutionHistory } from "@/components/layout/tool-history-provider";
import { useToolPresetAdapter } from "@/components/layout/tool-workspace-provider";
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
import {
  hashAlgorithmCapabilities,
  hashAlgorithms,
  supportsHashMode,
} from "@/lib/tools/hash-hmac/algorithms";
import { hashFileByteLimit } from "@/lib/tools/hash-hmac/transform";
import type {
  HashAlgorithm,
  HashInput,
  HashKeyEncoding,
  HashMode,
  HashOutputEncoding,
  HashRequest,
  HashResult,
} from "@/lib/tools/hash-hmac/types";
import type { ToolError, ToolExecutor } from "@/lib/tools/types";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { copyText, downloadText } from "../text/text-tool-shared";
import { HashFileBatch } from "./hash-file-batch";
import { hashWorkerExecutor } from "./worker-executor";

const modes: HashMode[] = ["hash", "hmac"];
const inputKinds = ["text", "file", "batch"] as const;
const outputEncodings: HashOutputEncoding[] = ["hex", "base64", "base64url"];
const keyEncodings: HashKeyEncoding[] = ["text", "hex", "base64"];

interface SafeSettings {
  mode: HashMode;
  algorithm: HashAlgorithm;
  inputKind: (typeof inputKinds)[number];
  outputEncoding: HashOutputEncoding;
  keyEncoding: HashKeyEncoding;
}

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    mode: zh ? "模式" : "Mode",
    modes: { hash: "Hash", hmac: "HMAC" } satisfies Record<HashMode, string>,
    algorithm: zh ? "算法" : "Algorithm",
    inputType: zh ? "输入类型" : "Input type",
    inputTypes: {
      text: zh ? "文本" : "Text",
      file: zh ? "文件" : "File",
      batch: zh ? "批量文件" : "File batch",
    },
    outputEncoding: zh ? "输出编码" : "Output encoding",
    keyEncoding: zh ? "Key 编码" : "Key encoding",
    key: "HMAC Key",
    keyPlaceholder: zh ? "输入 HMAC Key" : "Enter the HMAC key",
    source: zh ? "UTF-8 文本" : "UTF-8 text",
    sourcePlaceholder: zh
      ? "输入要计算摘要的文本；空文本也是有效输入。"
      : "Enter text to digest; empty text is also valid.",
    chooseFile: zh ? "选择文件" : "Choose file",
    noFile: zh
      ? "尚未选择文件（最大 50 MiB）"
      : "No file selected (50 MiB max)",
    expected: zh ? "期望摘要（可选）" : "Expected digest (optional)",
    expectedPlaceholder: zh
      ? "使用当前输出编码输入摘要"
      : "Enter a digest using the selected output encoding",
    calculate: zh ? "计算" : "Calculate",
    calculating: zh ? "正在计算…" : "Calculating…",
    cancel: zh ? "取消" : "Cancel",
    output: zh ? "摘要结果" : "Digest result",
    outputPlaceholder: zh
      ? "计算结果将在这里显示。"
      : "The digest will appear here.",
    copy: zh ? "复制" : "Copy",
    download: zh ? "下载" : "Download",
    localNotice: zh
      ? "文本、文件和 Key 仅在此浏览器中由 Web Crypto 或本地 WASM 处理；不会上传。"
      : "Text, files, and keys are processed only in this browser with Web Crypto or local WASM and are never uploaded.",
    compatibilityWarning: zh
      ? "此算法仅应用于兼容性校验，不应用于新的安全设计。"
      : "Use this algorithm only for compatibility checks, not for new security designs.",
    corruptionWarning: zh
      ? "CRC 只能检测意外损坏，不能验证数据未被恶意篡改。"
      : "CRC detects accidental corruption only; it cannot prove that data was not maliciously changed.",
    onDemandNotice: zh
      ? "此校验引擎会在首次在线使用时下载，并保存在浏览器中供后续离线使用。"
      : "This checksum engine downloads on first online use and is then cached for offline use.",
    matched: zh ? "与期望摘要匹配" : "Matches expected digest",
    mismatched: zh ? "与期望摘要不匹配" : "Does not match expected digest",
    notCompared: zh ? "未提供期望摘要" : "No expected digest supplied",
    bytes: zh ? "输入字节" : "Input bytes",
    fileTooLarge: zh
      ? "文件不能超过 50 MiB。"
      : "Files must not exceed 50 MiB.",
    chooseFileError: zh ? "请先选择文件。" : "Choose a file first.",
    fileReadError: zh
      ? "无法读取所选文件。"
      : "The selected file could not be read.",
  };
}

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  switch (error.path) {
    case "input":
      return error.code === "LIMIT_EXCEEDED"
        ? "文本不能超过 5 MiB，文件不能超过 50 MiB。"
        : "输入数据无效。";
    case "key":
      return "HMAC Key 不能为空，且必须符合所选编码。";
    case "expected":
      return "期望摘要不符合当前输出编码。";
    case "algorithm":
      return "所选算法不支持当前模式。";
    case "timeout":
      return "计算超过 30 秒安全时限，已停止。";
    case "crypto":
      return "浏览器密码学或本地校验引擎不可用，无法完成计算。";
    case "worker":
      return "Hash / 校验和 Worker 无法完成计算。";
    default:
      return error.code === "CANCELLED" ? "计算已取消。" : "计算失败。";
  }
}

function isMember<T extends string>(
  values: readonly T[],
  value: unknown,
): value is T {
  return typeof value === "string" && values.includes(value as T);
}

function validResult(value: unknown): value is HashResult {
  if (!value || typeof value !== "object") return false;
  const result = value as Partial<HashResult>;
  return (
    isMember(modes, result.mode) &&
    isMember(hashAlgorithms, result.algorithm) &&
    supportsHashMode(result.algorithm, result.mode) &&
    isMember(outputEncodings, result.outputEncoding) &&
    typeof result.digest === "string" &&
    typeof result.text === "string" &&
    typeof result.byteLength === "number" &&
    Number.isFinite(result.byteLength) &&
    result.byteLength >= 0 &&
    typeof result.downloadName === "string" &&
    (result.fileName === undefined || typeof result.fileName === "string") &&
    (result.match === null || typeof result.match === "boolean")
  );
}

export function HashHmacWorkbench({
  locale,
  executor = hashWorkerExecutor,
}: {
  locale: Locale;
  executor?: ToolExecutor<HashRequest, HashResult>;
}) {
  const copy = copyFor(locale);
  const [mode, setMode] = React.useState<HashMode>("hash");
  const [algorithm, setAlgorithm] = React.useState<HashAlgorithm>("SHA-256");
  const [inputKind, setInputKind] =
    React.useState<(typeof inputKinds)[number]>("text");
  const [outputEncoding, setOutputEncoding] =
    React.useState<HashOutputEncoding>("hex");
  const [keyEncoding, setKeyEncoding] = React.useState<HashKeyEncoding>("text");
  const [source, setSource] = React.useState("");
  const [file, setFile] = React.useState<File | null>(null);
  const [key, setKey] = React.useState("");
  const [expected, setExpected] = React.useState("");
  const [result, setResult] = React.useState<HashResult | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [running, setRunning] = React.useState(false);
  const [batchHasContent, setBatchHasContent] = React.useState(false);
  const [batchEpoch, setBatchEpoch] = React.useState(0);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const abortRef = React.useRef<AbortController | null>(null);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();

  const settings = React.useMemo<SafeSettings>(
    () => ({ mode, algorithm, inputKind, outputEncoding, keyEncoding }),
    [algorithm, inputKind, keyEncoding, mode, outputEncoding],
  );
  const availableAlgorithms = React.useMemo(
    () => hashAlgorithms.filter((value) => supportsHashMode(value, mode)),
    [mode],
  );
  const algorithmCapability = hashAlgorithmCapabilities[algorithm];

  const applySettings = React.useCallback((value: unknown) => {
    if (!value || typeof value !== "object") return false;
    const next = value as Partial<SafeSettings>;
    if (
      !isMember(modes, next.mode) ||
      !isMember(hashAlgorithms, next.algorithm) ||
      !supportsHashMode(next.algorithm, next.mode) ||
      !isMember(inputKinds, next.inputKind) ||
      !isMember(outputEncodings, next.outputEncoding) ||
      !isMember(keyEncodings, next.keyEncoding)
    ) {
      return false;
    }
    setMode(next.mode);
    setAlgorithm(next.algorithm);
    setInputKind(next.inputKind);
    setOutputEncoding(next.outputEncoding);
    setKeyEncoding(next.keyEncoding);
    setKey("");
    setFile(null);
    setResult(null);
    setError(null);
    setBatchEpoch((value) => value + 1);
    return true;
  }, []);

  const recordBatchSuccess = React.useCallback(
    async (
      startedAt: number,
      summary: {
        total: number;
        succeeded: number;
        failed: number;
        cancelled: number;
        inputBytes: number;
        duplicateCandidateGroups: number;
      },
    ) => {
      if (summary.succeeded === 0) return;
      await recordSuccess({
        action: "hash",
        startedAt,
        input: {
          mode,
          algorithm,
          inputKind: "batch",
          files: summary.total,
          byteLength: summary.inputBytes,
        },
        output: {
          succeeded: summary.succeeded,
          failed: summary.failed,
          cancelled: summary.cancelled,
          duplicateCandidateGroups: summary.duplicateCandidateGroups,
        },
        detail: `${mode === "hmac" ? "HMAC" : "Hash"} ${algorithm} · ${summary.total} files`,
        snapshot: {
          version: 1,
          kind: "hash-hmac",
          state: { settings },
        },
      });
    },
    [algorithm, mode, recordSuccess, settings],
  );

  useToolPresetAdapter({
    kind: "hash-hmac",
    version: 1,
    capture: () => settings,
    apply: applySettings,
  });

  React.useEffect(
    () =>
      registerRestore({
        kind: "hash-hmac",
        hasContent: () =>
          Boolean(
            source ||
            file ||
            key ||
            expected ||
            result?.digest ||
            batchHasContent,
          ),
        restore: (snapshot: ToolHistorySnapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "hash-hmac" ||
            !snapshot.state ||
            typeof snapshot.state !== "object"
          ) {
            return;
          }
          const state = snapshot.state as Record<string, unknown>;
          if (!applySettings(state.settings)) return;
          setSource(
            typeof state.sourceText === "string" ? state.sourceText : "",
          );
          setExpected(typeof state.expected === "string" ? state.expected : "");
          setResult(validResult(state.result) ? state.result : null);
        },
      }),
    [
      applySettings,
      batchHasContent,
      expected,
      file,
      key,
      registerRestore,
      result?.digest,
      source,
    ],
  );

  React.useEffect(
    () => () => {
      abortRef.current?.abort();
    },
    [],
  );

  function clearResult() {
    setResult(null);
    setError(null);
  }

  async function calculate() {
    if (running || inputKind === "batch") return;
    let input: HashInput;
    if (inputKind === "file") {
      if (!file) {
        setError(copy.chooseFileError);
        return;
      }
      if (file.size > hashFileByteLimit) {
        setError(copy.fileTooLarge);
        return;
      }
      try {
        input = {
          kind: "file",
          bytes: new Uint8Array(await file.arrayBuffer()),
          fileName: file.name,
        };
      } catch {
        setError(copy.fileReadError);
        return;
      }
    } else {
      input = { kind: "text", text: source };
    }

    const request: HashRequest = {
      mode,
      algorithm,
      input,
      outputEncoding,
      expected,
      ...(mode === "hmac"
        ? { key: { encoding: keyEncoding, value: key } }
        : {}),
    };
    const controller = new AbortController();
    abortRef.current = controller;
    setRunning(true);
    setError(null);
    const startedAt = Date.now();
    const next = await executor.execute(request, { signal: controller.signal });
    if (abortRef.current === controller) abortRef.current = null;
    setRunning(false);
    if (!next.ok) {
      setResult(null);
      setError(localizedError(next.error, locale));
      return;
    }
    setResult(next.value);
    await recordSuccess({
      action: "hash",
      startedAt,
      input: {
        mode,
        algorithm,
        inputKind,
        byteLength: next.value.byteLength,
        fileName: input.kind === "file" ? input.fileName : undefined,
      },
      output: next.value,
      detail: `${mode === "hmac" ? "HMAC" : "Hash"} ${algorithm} · ${next.value.byteLength} B`,
      snapshot: {
        version: 1,
        kind: "hash-hmac",
        state: {
          settings,
          sourceText: input.kind === "text" ? source : undefined,
          expected,
          result: next.value,
        },
      },
    });
  }

  function selectFile(selected: File | undefined) {
    if (!selected) return;
    if (selected.size > hashFileByteLimit) {
      setFile(null);
      setError(copy.fileTooLarge);
      setResult(null);
      return;
    }
    setFile(selected);
    clearResult();
  }

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col">
      <div className="bg-muted/35 flex flex-wrap items-center gap-2 border-b px-3 py-2">
        <SelectControl
          label={copy.mode}
          value={mode}
          onValueChange={(value) => {
            const nextMode = value as HashMode;
            setMode(nextMode);
            if (!supportsHashMode(algorithm, nextMode)) {
              setAlgorithm("SHA-256");
            }
            clearResult();
          }}
          options={modes.map((value) => ({ value, label: copy.modes[value] }))}
        />
        <SelectControl
          label={copy.algorithm}
          value={algorithm}
          onValueChange={(value) => {
            setAlgorithm(value as HashAlgorithm);
            clearResult();
          }}
          options={availableAlgorithms.map((value) => ({
            value,
            label: value,
          }))}
        />
        <SelectControl
          label={copy.inputType}
          value={inputKind}
          onValueChange={(value) => {
            setInputKind(value as (typeof inputKinds)[number]);
            setFile(null);
            clearResult();
          }}
          options={inputKinds.map((value) => ({
            value,
            label: copy.inputTypes[value],
          }))}
        />
        <SelectControl
          label={copy.outputEncoding}
          value={outputEncoding}
          onValueChange={(value) => {
            setOutputEncoding(value as HashOutputEncoding);
            clearResult();
          }}
          options={outputEncodings.map((value) => ({
            value,
            label:
              value === "hex"
                ? "Hex"
                : value === "base64"
                  ? "Base64"
                  : "Base64URL",
          }))}
        />
        {inputKind !== "batch" ? (
          <>
            <Button
              size="sm"
              disabled={running}
              onClick={() => void calculate()}
            >
              <Play />
              {running ? copy.calculating : copy.calculate}
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={!running}
              onClick={() => abortRef.current?.abort()}
            >
              <Square />
              {copy.cancel}
            </Button>
          </>
        ) : null}
      </div>

      {algorithmCapability.warning ? (
        <p className="flex items-center gap-2 border-b bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
          <TriangleAlert className="size-3.5 shrink-0" />
          {algorithmCapability.warning === "compatibility"
            ? copy.compatibilityWarning
            : copy.corruptionWarning}
        </p>
      ) : null}

      <p className="text-muted-foreground flex items-center gap-2 border-b px-3 py-2 text-xs">
        <ShieldCheck className="text-primary size-3.5 shrink-0" />
        {copy.localNotice}
      </p>

      {algorithmCapability.engine === "wasm" ? (
        <p className="text-muted-foreground border-b px-3 py-2 text-xs">
          {copy.onDemandNotice}
        </p>
      ) : null}

      {mode === "hmac" ? (
        <div className="flex flex-wrap items-end gap-2 border-b px-3 py-2">
          <SelectControl
            label={copy.keyEncoding}
            value={keyEncoding}
            onValueChange={(value) => {
              setKeyEncoding(value as HashKeyEncoding);
              setKey("");
              clearResult();
            }}
            options={keyEncodings.map((value) => ({
              value,
              label:
                value === "text"
                  ? copy.inputTypes.text
                  : value === "hex"
                    ? "Hex"
                    : "Base64",
            }))}
          />
          <label className="min-w-64 flex-1 text-xs">
            <span className="mb-1 flex items-center gap-1 font-medium">
              <KeyRound className="size-3.5" /> {copy.key}
            </span>
            <Input
              type="password"
              aria-label={copy.key}
              value={key}
              autoComplete="off"
              spellCheck={false}
              placeholder={copy.keyPlaceholder}
              onChange={(event) => {
                setKey(event.target.value);
                clearResult();
              }}
            />
          </label>
        </div>
      ) : null}

      {error ? (
        <p
          role="alert"
          className="border-b px-3 py-2 text-xs text-red-600 dark:text-red-400"
        >
          {error}
        </p>
      ) : null}

      {inputKind === "batch" ? (
        <HashFileBatch
          key={batchEpoch}
          locale={locale}
          mode={mode}
          algorithm={algorithm}
          outputEncoding={outputEncoding}
          keyEncoding={keyEncoding}
          keyValue={key}
          executor={executor}
          onCompleted={recordBatchSuccess}
          onHasContentChange={setBatchHasContent}
        />
      ) : (
        <div className="grid flex-1 lg:grid-cols-2">
          <section className="flex min-h-[360px] flex-col border-b p-3 lg:border-r lg:border-b-0">
            {inputKind === "text" ? (
              <>
                <label
                  className="mb-2 text-xs font-semibold"
                  htmlFor="hash-hmac-source"
                >
                  {copy.source}
                </label>
                <Textarea
                  id="hash-hmac-source"
                  aria-label={copy.source}
                  className="bg-muted/20 min-h-72 flex-1 resize-none font-mono text-sm"
                  value={source}
                  spellCheck={false}
                  placeholder={copy.sourcePlaceholder}
                  onChange={(event) => {
                    setSource(event.target.value);
                    clearResult();
                  }}
                />
              </>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center rounded-md border border-dashed p-6 text-center">
                <FileUp className="text-muted-foreground size-9" />
                <p className="text-muted-foreground mt-3 text-xs">
                  {file
                    ? `${file.name} · ${file.size.toLocaleString()} B`
                    : copy.noFile}
                </p>
                <Button
                  className="mt-4"
                  size="sm"
                  variant="outline"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <FileUp />
                  {copy.chooseFile}
                </Button>
                <input
                  ref={fileInputRef}
                  className="hidden"
                  type="file"
                  aria-label={copy.chooseFile}
                  onChange={(event) => selectFile(event.target.files?.[0])}
                />
              </div>
            )}

            <label
              className="mt-3 text-xs font-semibold"
              htmlFor="hash-hmac-expected"
            >
              {copy.expected}
            </label>
            <Input
              id="hash-hmac-expected"
              className="mt-2 font-mono"
              aria-label={copy.expected}
              value={expected}
              spellCheck={false}
              placeholder={copy.expectedPlaceholder}
              onChange={(event) => {
                setExpected(event.target.value);
                clearResult();
              }}
            />
          </section>

          <section className="flex min-h-[360px] flex-col p-3">
            <div className="mb-2 flex flex-wrap items-center gap-1">
              <label
                className="mr-auto flex items-center gap-1 text-xs font-semibold"
                htmlFor="hash-hmac-output"
              >
                <Hash className="size-3.5" /> {copy.output}
              </label>
              <Button
                size="sm"
                variant="ghost"
                disabled={!result}
                onClick={() => void copyText(result?.text ?? "", locale)}
              >
                <Clipboard />
                {copy.copy}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                disabled={!result}
                onClick={() =>
                  result && downloadText(result.text, result.downloadName)
                }
              >
                <Download />
                {copy.download}
              </Button>
            </div>
            <Textarea
              id="hash-hmac-output"
              aria-label={copy.output}
              className="bg-muted/20 min-h-52 resize-none font-mono text-sm"
              value={result?.text ?? ""}
              readOnly
              spellCheck={false}
              placeholder={copy.outputPlaceholder}
            />
            {result ? (
              <div className="mt-3 rounded-md border p-3 text-xs">
                <p className="flex items-center gap-2 font-medium">
                  {result.match === true ? (
                    <CircleCheck className="size-4 text-green-600" />
                  ) : result.match === false ? (
                    <CircleX className="size-4 text-red-600" />
                  ) : (
                    <Hash className="text-muted-foreground size-4" />
                  )}
                  {result.match === true
                    ? copy.matched
                    : result.match === false
                      ? copy.mismatched
                      : copy.notCompared}
                </p>
                <p className="text-muted-foreground mt-2">
                  {copy.bytes}: {result.byteLength.toLocaleString()}
                  {result.fileName ? ` · ${result.fileName}` : ""}
                </p>
              </div>
            ) : null}
          </section>
        </div>
      )}
    </div>
  );
}

function SelectControl({
  label,
  value,
  options,
  onValueChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onValueChange: (value: string) => void;
}) {
  return (
    <label className="inline-flex items-center gap-1.5 text-xs">
      <span>{label}</span>
      <Select value={value} onValueChange={onValueChange}>
        <SelectTrigger aria-label={label} controlSize="sm">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </label>
  );
}
