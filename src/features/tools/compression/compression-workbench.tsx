"use client";

import {
  Clipboard,
  Download,
  FileUp,
  Play,
  Square,
  Trash2,
} from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { useToolExecutionHistory } from "@/components/layout/tool-history-provider";
import { useToolPresetAdapter } from "@/components/layout/tool-workspace-provider";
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
import {
  WorkspaceCodeEditor as CodeEditor,
  WorkspaceTextarea as Textarea,
} from "@/features/tools/workspace-fields";
import type { Locale } from "@/lib/i18n/config";
import { base64ToBytes, bytesToBase64 } from "@/lib/tools/binary";
import type {
  CompressionBinaryEncoding,
  CompressionFormat,
  CompressionInputMode,
  CompressionOperation,
  CompressionRequest,
  CompressionResponse,
} from "@/lib/tools/compression/types";
import type { ToolExecutor } from "@/lib/tools/types";
import { getCodeLanguage } from "../data-format/editor-language";
import { getEditorHistoryControls } from "../editor-history";
import { formatBytes } from "../encoding/shared";
import { copyText } from "../text/text-tool-shared";
import { compressionWorkerExecutor } from "./worker-executor";

const formats: CompressionFormat[] = ["gzip", "zlib", "deflate-raw", "brotli"];

const formatLabels: Record<CompressionFormat, string> = {
  gzip: "Gzip",
  zlib: "Deflate (zlib)",
  "deflate-raw": "Raw Deflate",
  brotli: "Brotli",
};

type OutputMode = "text" | "hex" | "base64";

function serializeResult(result: CompressionResponse | null) {
  return result
    ? {
        ...result,
        bytes: undefined,
        snapshotBytes: bytesToBase64(result.bytes),
      }
    : null;
}

function restoreResult(value: unknown): CompressionResponse | null {
  if (!value || typeof value !== "object") return null;
  const candidate = value as Record<string, unknown>;
  if (
    typeof candidate.snapshotBytes !== "string" ||
    !formats.includes(candidate.format as CompressionFormat) ||
    !["compress", "decompress"].includes(String(candidate.operation))
  ) {
    return null;
  }
  return {
    ...candidate,
    bytes: base64ToBytes(candidate.snapshotBytes),
  } as unknown as CompressionResponse;
}

function download(result: CompressionResponse) {
  const blob = new Blob([new Uint8Array(result.bytes)], {
    type: result.mimeType,
  });
  const anchor = document.createElement("a");
  anchor.href = URL.createObjectURL(blob);
  anchor.download = result.fileName;
  anchor.click();
  URL.revokeObjectURL(anchor.href);
}

function ratioLabel(result: CompressionResponse, zh: boolean) {
  if (result.operation !== "compress" || result.stats.ratio === null) {
    return null;
  }
  const savings = (1 - result.stats.ratio) * 100;
  return `${zh ? "节省" : "Saved"} ${savings.toFixed(1)}%`;
}

export function CompressionWorkbench({
  locale,
  executor = compressionWorkerExecutor,
}: {
  locale: Locale;
  executor?: ToolExecutor<CompressionRequest, CompressionResponse>;
}) {
  const zh = locale === "zh";
  const [format, setFormat] = React.useState<CompressionFormat>("gzip");
  const [operation, setOperation] =
    React.useState<CompressionOperation>("compress");
  const [inputMode, setInputMode] =
    React.useState<CompressionInputMode>("text");
  const [encoding, setEncoding] =
    React.useState<CompressionBinaryEncoding>("hex");
  const [level, setLevel] = React.useState(6);
  const [text, setText] = React.useState("");
  const [binaryText, setBinaryText] = React.useState("");
  const [fileBytes, setFileBytes] = React.useState<Uint8Array | null>(null);
  const [fileName, setFileName] = React.useState("");
  const [result, setResult] = React.useState<CompressionResponse | null>(null);
  const [outputMode, setOutputMode] = React.useState<OutputMode>("hex");
  const [error, setError] = React.useState<string | null>(null);
  const [running, setRunning] = React.useState(false);
  const fileRef = React.useRef<HTMLInputElement>(null);
  const controllerRef = React.useRef<AbortController | null>(null);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();

  useToolPresetAdapter({
    kind: "compression",
    version: 1,
    capture: () => ({
      format,
      operation,
      inputMode,
      encoding,
      level,
      outputMode,
    }),
    apply: (value) => {
      if (!value || typeof value !== "object") return false;
      const next = value as Record<string, unknown>;
      if (
        !formats.includes(next.format as CompressionFormat) ||
        !["compress", "decompress"].includes(String(next.operation)) ||
        !["text", "file"].includes(String(next.inputMode)) ||
        !["hex", "base64", "file"].includes(String(next.encoding))
      )
        return false;
      setFormat(next.format as CompressionFormat);
      setOperation(next.operation as CompressionOperation);
      setInputMode(next.inputMode as CompressionInputMode);
      setEncoding(next.encoding as CompressionBinaryEncoding);
      if (typeof next.level === "number") setLevel(next.level);
      if (["text", "hex", "base64"].includes(String(next.outputMode)))
        setOutputMode(next.outputMode as OutputMode);
      return true;
    },
  });

  React.useEffect(
    () =>
      registerRestore({
        kind: "compression",
        hasContent: () =>
          Boolean(text || binaryText || fileBytes !== null || result),
        restore: (snapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "compression" ||
            !snapshot.state ||
            typeof snapshot.state !== "object"
          ) {
            return;
          }
          const state = snapshot.state as Record<string, unknown>;
          if (formats.includes(state.format as CompressionFormat)) {
            setFormat(state.format as CompressionFormat);
          }
          if (["compress", "decompress"].includes(String(state.operation))) {
            setOperation(state.operation as CompressionOperation);
          }
          if (["text", "file"].includes(String(state.inputMode))) {
            setInputMode(state.inputMode as CompressionInputMode);
          }
          if (["hex", "base64", "file"].includes(String(state.encoding))) {
            setEncoding(state.encoding as CompressionBinaryEncoding);
          }
          if (typeof state.level === "number") setLevel(state.level);
          if (typeof state.text === "string") setText(state.text);
          if (typeof state.binaryText === "string") {
            setBinaryText(state.binaryText);
          }
          if (typeof state.fileName === "string") setFileName(state.fileName);
          setFileBytes(
            typeof state.fileBytes === "string"
              ? base64ToBytes(state.fileBytes)
              : null,
          );
          const restored = restoreResult(state.result);
          setResult(restored);
          setOutputMode(
            restored?.operation === "decompress" && restored.isUtf8
              ? "text"
              : "hex",
          );
          setError(null);
        },
      }),
    [binaryText, fileBytes, registerRestore, result, text],
  );

  function resetResult() {
    setResult(null);
    setError(null);
  }

  async function run() {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    const request: CompressionRequest =
      operation === "compress"
        ? {
            operation,
            format,
            level,
            inputMode,
            text: inputMode === "text" ? text : undefined,
            bytes:
              inputMode === "file" && fileBytes
                ? new Uint8Array(fileBytes)
                : undefined,
            sourceName: inputMode === "file" ? fileName : undefined,
          }
        : {
            operation,
            format,
            encoding,
            binaryText: encoding === "file" ? undefined : binaryText,
            bytes:
              encoding === "file" && fileBytes
                ? new Uint8Array(fileBytes)
                : undefined,
            sourceName: encoding === "file" ? fileName : undefined,
          };
    const startedAt = Date.now();
    setRunning(true);
    setError(null);
    const next = await executor.execute(request, { signal: controller.signal });
    if (controller.signal.aborted) return;
    setRunning(false);
    if (!next.ok) {
      setResult(null);
      setError(next.error.message);
      return;
    }
    setResult(next.value);
    setOutputMode(
      next.value.operation === "decompress" && next.value.isUtf8
        ? "text"
        : "hex",
    );
    await recordSuccess({
      action: operation,
      startedAt,
      input: {
        ...request,
        bytes:
          "bytes" in request && request.bytes
            ? `[${request.bytes.byteLength} bytes]`
            : undefined,
      },
      output: {
        format: next.value.format,
        operation: next.value.operation,
        stats: next.value.stats,
      },
      detail: `${formatLabels[format]} · ${formatBytes(next.value.stats.inputBytes)} → ${formatBytes(next.value.stats.outputBytes)}`,
      snapshot: {
        version: 1,
        kind: "compression",
        state: {
          format,
          operation,
          inputMode,
          encoding,
          level,
          text,
          binaryText,
          fileName,
          fileBytes: fileBytes !== null ? bytesToBase64(fileBytes) : undefined,
          result: serializeResult(next.value),
        },
      },
    });
  }

  async function upload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      setFileBytes(new Uint8Array(await file.arrayBuffer()));
      setFileName(file.name);
      if (operation === "compress") setInputMode("file");
      else setEncoding("file");
      resetResult();
    } catch {
      toast.error(zh ? "无法读取该文件" : "Could not read the file");
    }
  }

  function clear() {
    controllerRef.current?.abort();
    setText("");
    setBinaryText("");
    setFileBytes(null);
    setFileName("");
    setResult(null);
    setError(null);
    setRunning(false);
  }

  const minimum = format === "brotli" ? 1 : 0;
  const maximum = format === "brotli" ? 11 : 9;
  const validLevel =
    Number.isInteger(level) && level >= minimum && level <= maximum;
  const canRun =
    !running &&
    (operation === "compress"
      ? validLevel && (inputMode === "text" || fileBytes !== null)
      : encoding === "file"
        ? Boolean(fileBytes?.byteLength)
        : Boolean(binaryText.trim()));
  const output = !result
    ? ""
    : outputMode === "text"
      ? (result.text ?? "")
      : outputMode === "hex"
        ? result.hex
        : result.base64;
  const rate = result ? ratioLabel(result, zh) : null;

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-card flex flex-wrap items-center gap-2 border-b p-2">
        {formats.map((item) => (
          <Button
            key={item}
            size="sm"
            variant={format === item ? "secondary" : "outline"}
            aria-pressed={format === item}
            onClick={() => {
              setFormat(item);
              setLevel(item === "brotli" ? 5 : 6);
              resetResult();
            }}
          >
            {formatLabels[item]}
          </Button>
        ))}
      </div>

      <p className="text-muted-foreground border-b px-3 py-2 text-xs">
        {zh
          ? "压缩引擎会在首次在线使用时下载，并保存在浏览器中供后续离线使用。"
          : "The compression engine downloads on first online use and is then cached for offline use."}
      </p>

      <div className="bg-muted/20 flex flex-wrap items-center gap-3 border-b p-3 text-sm">
        <label className="inline-flex items-center gap-2">
          <span>{zh ? "操作" : "Operation"}</span>
          <Select
            value={operation}
            onValueChange={(value) => {
              setOperation(value as CompressionOperation);
              resetResult();
            }}
          >
            <SelectTrigger
              aria-label={zh ? "操作" : "Operation"}
              controlSize="sm"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="compress">
                {zh ? "压缩" : "Compress"}
              </SelectItem>
              <SelectItem value="decompress">
                {zh ? "解压" : "Decompress"}
              </SelectItem>
            </SelectContent>
          </Select>
        </label>

        <label className="inline-flex items-center gap-2">
          <span>{zh ? "输入" : "Input"}</span>
          <Select
            value={operation === "compress" ? inputMode : encoding}
            onValueChange={(value) => {
              if (operation === "compress") {
                setInputMode(value as CompressionInputMode);
              } else {
                setEncoding(value as CompressionBinaryEncoding);
              }
              resetResult();
            }}
          >
            <SelectTrigger
              aria-label={zh ? "输入模式" : "Input mode"}
              controlSize="sm"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {operation === "compress" ? (
                <>
                  <SelectItem value="text">{zh ? "文本" : "Text"}</SelectItem>
                  <SelectItem value="file">{zh ? "文件" : "File"}</SelectItem>
                </>
              ) : (
                <>
                  <SelectItem value="hex">Hex</SelectItem>
                  <SelectItem value="base64">Base64</SelectItem>
                  <SelectItem value="file">{zh ? "文件" : "File"}</SelectItem>
                </>
              )}
            </SelectContent>
          </Select>
        </label>

        {operation === "compress" ? (
          <label className="inline-flex items-center gap-2">
            <span>
              {format === "brotli"
                ? zh
                  ? "质量"
                  : "Quality"
                : zh
                  ? "等级"
                  : "Level"}
            </span>
            <Input
              className="w-20"
              type="number"
              controlSize="sm"
              min={minimum}
              max={maximum}
              step={1}
              aria-label={
                format === "brotli"
                  ? zh
                    ? "Brotli 质量"
                    : "Brotli quality"
                  : zh
                    ? "压缩等级"
                    : "Compression level"
              }
              value={Number.isNaN(level) ? "" : level}
              onChange={(event) => {
                setLevel(
                  event.target.value === ""
                    ? Number.NaN
                    : Number(event.target.value),
                );
                resetResult();
              }}
            />
            <span className="text-muted-foreground text-xs">
              {minimum}–{maximum}
            </span>
          </label>
        ) : null}

        <Button size="sm" disabled={!canRun} onClick={() => void run()}>
          <Play />
          {operation === "compress"
            ? zh
              ? "压缩"
              : "Compress"
            : zh
              ? "解压"
              : "Decompress"}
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
            <Square /> {zh ? "取消" : "Cancel"}
          </Button>
        ) : null}
        <Button size="sm" variant="ghost" onClick={clear}>
          <Trash2 /> {zh ? "清空" : "Clear"}
        </Button>
      </div>

      {error ? (
        <p
          role="alert"
          className="border-b px-3 py-2 text-xs text-red-600 dark:text-red-400"
        >
          {error}
        </p>
      ) : null}

      <div className="grid flex-1 lg:grid-cols-2 lg:divide-x">
        <section className="flex min-h-96 min-w-0 flex-col p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2 className="text-xs font-semibold">
              {operation === "compress" && inputMode === "text"
                ? zh
                  ? "UTF-8 文本输入"
                  : "UTF-8 text input"
                : operation === "decompress" && encoding !== "file"
                  ? `${encoding.toUpperCase()} ${zh ? "输入" : "input"}`
                  : zh
                    ? "文件输入"
                    : "File input"}
            </h2>
            <span id="compression-editor-label" className="sr-only">
              {operation === "compress"
                ? zh
                  ? "待压缩文本"
                  : "Text to compress"
                : `${encoding.toUpperCase()} ${zh ? "压缩数据" : "compressed input"}`}
            </span>
            <>
              <Button
                size="sm"
                variant="outline"
                onClick={() => fileRef.current?.click()}
              >
                <FileUp /> {zh ? "选择文件" : "Choose file"}
              </Button>
              <input
                ref={fileRef}
                className="sr-only"
                type="file"
                aria-label={zh ? "选择输入文件" : "Choose input file"}
                onChange={(event) => void upload(event)}
              />
            </>
          </div>
          {operation === "compress" && inputMode === "text" ? (
            <CodeEditor
              key="compress-text"
              ariaLabelledBy="compression-editor-label"
              className="min-h-80 flex-1"
              value={text}
              language={getCodeLanguage("plain-text")}
              languageName="plain-text"
              historyControls={getEditorHistoryControls(locale)}
              placeholder={
                zh
                  ? "输入文本；空文本也是有效输入"
                  : "Enter text; an empty stream is also valid"
              }
              onChange={(value) => {
                setText(value);
                resetResult();
              }}
            />
          ) : (operation === "compress" && inputMode === "file") ||
            (operation === "decompress" && encoding === "file") ? (
            <div className="bg-muted/20 flex min-h-80 flex-1 items-center justify-center rounded-md border p-6 text-center text-sm">
              {fileBytes !== null ? (
                <div>
                  <p className="font-medium">{fileName}</p>
                  <p className="text-muted-foreground mt-1 text-xs">
                    {formatBytes(fileBytes.byteLength)}
                  </p>
                </div>
              ) : (
                <p className="text-muted-foreground">
                  {zh ? "选择任意本地文件" : "Choose any local file"}
                </p>
              )}
            </div>
          ) : (
            <CodeEditor
              key="decompress-binary"
              ariaLabelledBy="compression-editor-label"
              className="min-h-80 flex-1"
              value={binaryText}
              language={getCodeLanguage("plain-text")}
              languageName="plain-text"
              historyControls={getEditorHistoryControls(locale)}
              onChange={(value) => {
                setBinaryText(value);
                resetResult();
              }}
            />
          )}
        </section>

        <section className="flex min-h-96 min-w-0 flex-col p-3">
          <div className="mb-2 flex flex-wrap items-center gap-1">
            <h2 className="mr-auto text-xs font-semibold">
              {zh ? "输出" : "Output"}
            </h2>
            {result?.operation === "decompress" && result.isUtf8 ? (
              <Button
                size="sm"
                variant={outputMode === "text" ? "default" : "outline"}
                aria-pressed={outputMode === "text"}
                onClick={() => setOutputMode("text")}
              >
                UTF-8
              </Button>
            ) : null}
            {(["hex", "base64"] as const).map((mode) => (
              <Button
                key={mode}
                size="sm"
                variant={outputMode === mode ? "default" : "outline"}
                aria-pressed={outputMode === mode}
                onClick={() => setOutputMode(mode)}
              >
                {mode === "hex" ? "Hex" : "Base64"}
              </Button>
            ))}
            <Button
              size="icon"
              variant="ghost"
              aria-label={zh ? "复制输出" : "Copy output"}
              disabled={!result}
              onClick={() => result && void copyText(output, locale)}
            >
              <Clipboard />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              aria-label={zh ? "下载输出" : "Download output"}
              disabled={!result}
              onClick={() => result && download(result)}
            >
              <Download />
            </Button>
          </div>
          {result ? (
            <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
              <Badge variant="outline">{formatLabels[result.format]}</Badge>
              <Badge variant="outline">
                {formatBytes(result.stats.inputBytes)} →{" "}
                {formatBytes(result.stats.outputBytes)}
              </Badge>
              {rate ? <Badge variant="outline">{rate}</Badge> : null}
              {!result.isUtf8 && result.operation === "decompress" ? (
                <span className="text-muted-foreground">
                  {zh
                    ? "结果不是有效 UTF-8，已保留原始字节。"
                    : "The result is not valid UTF-8; raw bytes were preserved."}
                </span>
              ) : null}
              {result.warnings.map((warning) => (
                <span
                  key={warning}
                  className="text-amber-700 dark:text-amber-300"
                >
                  {zh &&
                  warning === "Compressed output is larger than the input."
                    ? "压缩结果大于原始输入。"
                    : warning}
                </span>
              ))}
            </div>
          ) : null}
          <Textarea
            aria-label={zh ? "压缩输出" : "Compression output"}
            className="min-h-80 flex-1 resize-none font-mono text-sm break-all"
            value={output}
            readOnly
            placeholder={
              zh ? "运行后在此显示结果" : "Run the tool to see output"
            }
          />
        </section>
      </div>
    </div>
  );
}
