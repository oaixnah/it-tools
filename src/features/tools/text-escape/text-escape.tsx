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
import { Button } from "@/components/ui/button";
import type { Locale } from "@/lib/i18n/config";
import type {
  EncodingRequest,
  EncodingResponse,
  EscapeFormat,
} from "@/lib/tools/encoding/types";
import type { ToolExecutor } from "@/lib/tools/types";
import { copyText, readTextFile } from "../text/text-tool-shared";
import { encodingWorkerExecutor } from "../encoding/worker-executor";
import { downloadEncodingResult, restoreResponse } from "../encoding/shared";

const formats: EscapeFormat[] = ["html", "unicode", "javascript"];

export function TextEscape({
  locale,
  executor = encodingWorkerExecutor,
}: {
  locale: Locale;
  executor?: ToolExecutor<EncodingRequest, EncodingResponse>;
}) {
  const zh = locale === "zh";
  const [format, setFormat] = React.useState<EscapeFormat>("html");
  const [operation, setOperation] = React.useState<"escape" | "unescape">(
    "escape",
  );
  const [source, setSource] = React.useState(
    '<p title="你好">Tom & Jerry 😀</p>',
  );
  const [htmlAllNonAscii, setHtmlAllNonAscii] = React.useState(false);
  const [unicodeAll, setUnicodeAll] = React.useState(false);
  const [unicodeSurrogatePairs, setUnicodeSurrogatePairs] =
    React.useState(false);
  const [quote, setQuote] = React.useState<"single" | "double" | "backtick">(
    "double",
  );
  const [wrap, setWrap] = React.useState(true);
  const [javascriptEscapeNonAscii, setJavascriptEscapeNonAscii] =
    React.useState(false);
  const [result, setResult] = React.useState<Extract<
    EncodingResponse,
    { kind: "text" }
  > | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [running, setRunning] = React.useState(false);
  const fileRef = React.useRef<HTMLInputElement>(null);
  const controllerRef = React.useRef<AbortController | null>(null);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();

  React.useEffect(
    () =>
      registerRestore({
        kind: "text-escape",
        hasContent: () => Boolean(source || result),
        restore: (snapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "text-escape" ||
            !snapshot.state ||
            typeof snapshot.state !== "object"
          )
            return;
          const state = snapshot.state as Record<string, unknown>;
          if (formats.includes(state.format as EscapeFormat))
            setFormat(state.format as EscapeFormat);
          if (state.operation === "escape" || state.operation === "unescape")
            setOperation(state.operation);
          if (typeof state.source === "string") setSource(state.source);
          if (typeof state.htmlAllNonAscii === "boolean")
            setHtmlAllNonAscii(state.htmlAllNonAscii);
          if (typeof state.unicodeAll === "boolean")
            setUnicodeAll(state.unicodeAll);
          if (typeof state.unicodeSurrogatePairs === "boolean")
            setUnicodeSurrogatePairs(state.unicodeSurrogatePairs);
          if (["single", "double", "backtick"].includes(String(state.quote)))
            setQuote(state.quote as typeof quote);
          if (typeof state.wrap === "boolean") setWrap(state.wrap);
          if (typeof state.javascriptEscapeNonAscii === "boolean")
            setJavascriptEscapeNonAscii(state.javascriptEscapeNonAscii);
          const restored = restoreResponse(state.result);
          setResult(restored?.kind === "text" ? restored : null);
        },
      }),
    [registerRestore, result, source],
  );

  async function run() {
    const request: EncodingRequest = {
      kind: "escape",
      operation,
      format,
      text: source,
      htmlAllNonAscii,
      unicodeAll,
      unicodeSurrogatePairs,
      quote,
      wrap,
      javascriptEscapeNonAscii,
    };
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setRunning(true);
    setError(null);
    const startedAt = Date.now();
    const next = await executor.execute(request, { signal: controller.signal });
    if (controller.signal.aborted) return;
    setRunning(false);
    if (!next.ok) {
      setResult(null);
      setError(next.error.message);
      return;
    }
    if (next.value.kind !== "text") return;
    setResult(next.value);
    await recordSuccess({
      action: operation,
      startedAt,
      input: request,
      output: next.value,
      detail: `${format} · ${operation}`,
      snapshot: {
        version: 1,
        kind: "text-escape",
        state: {
          format,
          operation,
          source,
          htmlAllNonAscii,
          unicodeAll,
          unicodeSurrogatePairs,
          quote,
          wrap,
          javascriptEscapeNonAscii,
          result: next.value,
        },
      },
    });
  }

  async function upload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      setSource(await readTextFile(file));
      setResult(null);
    } catch {
      toast.error(zh ? "无法读取该文本文件" : "Could not read the text file");
    }
  }

  function selectFormat(next: EscapeFormat) {
    setFormat(next);
    setResult(null);
    setError(null);
  }

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-card flex flex-wrap items-center gap-2 border-b p-2">
        {formats.map((item) => (
          <Button
            key={item}
            size="sm"
            variant={format === item ? "default" : "outline"}
            onClick={() => selectFormat(item)}
          >
            {item === "html"
              ? "HTML Entity"
              : item === "unicode"
                ? "Unicode Escape"
                : "JavaScript String"}
          </Button>
        ))}
      </div>
      <div className="bg-muted/20 flex flex-wrap items-center gap-3 border-b p-3 text-sm">
        <label>
          {zh ? "操作" : "Operation"}
          <select
            aria-label={zh ? "操作" : "Operation"}
            className="bg-background ml-2 h-9 rounded border px-2"
            value={operation}
            onChange={(event) => {
              setOperation(event.target.value as typeof operation);
              setResult(null);
            }}
          >
            <option value="escape">{zh ? "转义" : "Escape"}</option>
            <option value="unescape">{zh ? "反转义" : "Unescape"}</option>
          </select>
        </label>
        {format === "html" && operation === "escape" ? (
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={htmlAllNonAscii}
              onChange={(event) => setHtmlAllNonAscii(event.target.checked)}
            />
            {zh ? "转义全部非 ASCII" : "Escape all non-ASCII"}
          </label>
        ) : null}
        {format === "unicode" && operation === "escape" ? (
          <>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={unicodeAll}
                onChange={(event) => setUnicodeAll(event.target.checked)}
              />
              {zh ? "转义全部字符" : "Escape every character"}
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={unicodeSurrogatePairs}
                onChange={(event) =>
                  setUnicodeSurrogatePairs(event.target.checked)
                }
              />
              {zh ? "使用代理对" : "Use surrogate pairs"}
            </label>
          </>
        ) : null}
        {format === "javascript" ? (
          <>
            <label>
              {zh ? "引号" : "Quote"}
              <select
                aria-label={zh ? "引号" : "Quote"}
                className="bg-background ml-2 h-9 rounded border px-2"
                value={quote}
                onChange={(event) =>
                  setQuote(event.target.value as typeof quote)
                }
              >
                <option value="double">&quot;double&quot;</option>
                <option value="single">&apos;single&apos;</option>
                <option value="backtick">`template`</option>
              </select>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={wrap}
                onChange={(event) => setWrap(event.target.checked)}
              />
              {zh ? "包含外层引号" : "Include wrapper quotes"}
            </label>
            {operation === "escape" ? (
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={javascriptEscapeNonAscii}
                  onChange={(event) =>
                    setJavascriptEscapeNonAscii(event.target.checked)
                  }
                />
                {zh ? "转义非 ASCII" : "Escape non-ASCII"}
              </label>
            ) : null}
          </>
        ) : null}
        <Button
          size="sm"
          variant="outline"
          onClick={() => fileRef.current?.click()}
        >
          <FileUp />
          {zh ? "上传" : "Upload"}
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept="text/*"
          className="sr-only"
          aria-label={zh ? "上传文本文件" : "Upload text file"}
          onChange={(event) => void upload(event)}
        />
        <Button
          size="sm"
          disabled={running || !source}
          onClick={() => void run()}
        >
          <Play />
          {operation === "escape"
            ? zh
              ? "转义"
              : "Escape"
            : zh
              ? "反转义"
              : "Unescape"}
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
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            setSource("");
            setResult(null);
            setError(null);
          }}
        >
          <Trash2 />
          {zh ? "清空" : "Clear"}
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
          <label
            htmlFor="text-escape-input"
            className="mb-2 text-xs font-semibold"
          >
            {zh ? "输入" : "Input"}
          </label>
          <textarea
            id="text-escape-input"
            aria-label={zh ? "输入" : "Input"}
            className="bg-background min-h-72 flex-1 resize-none rounded border p-3 font-mono text-sm"
            value={source}
            onChange={(event) => {
              setSource(event.target.value);
              setResult(null);
            }}
          />
        </section>
        <section className="flex min-h-96 min-w-0 flex-col p-3">
          <div className="mb-2 flex items-center gap-1">
            <label
              htmlFor="text-escape-output"
              className="mr-auto text-xs font-semibold"
            >
              {zh ? "输出" : "Output"}
            </label>
            <Button
              size="sm"
              variant="ghost"
              disabled={!result}
              onClick={() => result && void copyText(result.text, locale)}
            >
              <Clipboard />
              {zh ? "复制" : "Copy"}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={!result}
              onClick={() => result && downloadEncodingResult(result)}
            >
              <Download />
              {zh ? "下载" : "Download"}
            </Button>
          </div>
          <textarea
            id="text-escape-output"
            aria-label={zh ? "输出" : "Output"}
            className="bg-muted/20 min-h-72 flex-1 resize-none rounded border p-3 font-mono text-sm"
            readOnly
            value={result?.text ?? ""}
          />
        </section>
      </div>
    </div>
  );
}
