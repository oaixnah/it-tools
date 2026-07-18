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
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { compactCheckboxLabelClasses } from "@/components/ui/control-size";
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

  useToolPresetAdapter({
    kind: "text-escape",
    version: 1,
    capture: () => ({
      format,
      operation,
      htmlAllNonAscii,
      unicodeAll,
      unicodeSurrogatePairs,
      quote,
      wrap,
      javascriptEscapeNonAscii,
    }),
    apply: (value) => {
      if (!value || typeof value !== "object") return false;
      const next = value as Record<string, unknown>;
      if (
        !formats.includes(next.format as EscapeFormat) ||
        (next.operation !== "escape" && next.operation !== "unescape") ||
        !["single", "double", "backtick"].includes(String(next.quote))
      )
        return false;
      setFormat(next.format as EscapeFormat);
      setOperation(next.operation);
      setQuote(next.quote as typeof quote);
      if (typeof next.htmlAllNonAscii === "boolean")
        setHtmlAllNonAscii(next.htmlAllNonAscii);
      if (typeof next.unicodeAll === "boolean") setUnicodeAll(next.unicodeAll);
      if (typeof next.unicodeSurrogatePairs === "boolean")
        setUnicodeSurrogatePairs(next.unicodeSurrogatePairs);
      if (typeof next.wrap === "boolean") setWrap(next.wrap);
      if (typeof next.javascriptEscapeNonAscii === "boolean")
        setJavascriptEscapeNonAscii(next.javascriptEscapeNonAscii);
      return true;
    },
  });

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
        <label className="inline-flex items-center gap-2">
          <span className="shrink-0">{zh ? "操作" : "Operation"}</span>
          <Select
            value={operation}
            onValueChange={(value) => {
              setOperation(value as typeof operation);
              setResult(null);
            }}
          >
            <SelectTrigger
              aria-label={zh ? "操作" : "Operation"}
              controlSize="sm"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="escape">{zh ? "转义" : "Escape"}</SelectItem>
              <SelectItem value="unescape">
                {zh ? "反转义" : "Unescape"}
              </SelectItem>
            </SelectContent>
          </Select>
        </label>
        {format === "html" && operation === "escape" ? (
          <label className={compactCheckboxLabelClasses}>
            <Checkbox
              aria-label={zh ? "转义全部非 ASCII" : "Escape all non-ASCII"}
              checked={htmlAllNonAscii}
              onCheckedChange={(checked) =>
                setHtmlAllNonAscii(checked === true)
              }
            />
            <span>{zh ? "转义全部非 ASCII" : "Escape all non-ASCII"}</span>
          </label>
        ) : null}
        {format === "unicode" && operation === "escape" ? (
          <>
            <label className={compactCheckboxLabelClasses}>
              <Checkbox
                aria-label={zh ? "转义全部字符" : "Escape every character"}
                checked={unicodeAll}
                onCheckedChange={(checked) => setUnicodeAll(checked === true)}
              />
              <span>{zh ? "转义全部字符" : "Escape every character"}</span>
            </label>
            <label className={compactCheckboxLabelClasses}>
              <Checkbox
                aria-label={zh ? "使用代理对" : "Use surrogate pairs"}
                checked={unicodeSurrogatePairs}
                onCheckedChange={(checked) =>
                  setUnicodeSurrogatePairs(checked === true)
                }
              />
              <span>{zh ? "使用代理对" : "Use surrogate pairs"}</span>
            </label>
          </>
        ) : null}
        {format === "javascript" ? (
          <>
            <label className="inline-flex items-center gap-2">
              <span className="shrink-0">{zh ? "引号" : "Quote"}</span>
              <Select
                value={quote}
                onValueChange={(value) => setQuote(value as typeof quote)}
              >
                <SelectTrigger
                  aria-label={zh ? "引号" : "Quote"}
                  controlSize="sm"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="double">&quot;double&quot;</SelectItem>
                  <SelectItem value="single">&apos;single&apos;</SelectItem>
                  <SelectItem value="backtick">`template`</SelectItem>
                </SelectContent>
              </Select>
            </label>
            <label className={compactCheckboxLabelClasses}>
              <Checkbox
                aria-label={zh ? "包含外层引号" : "Include wrapper quotes"}
                checked={wrap}
                onCheckedChange={(checked) => setWrap(checked === true)}
              />
              <span>{zh ? "包含外层引号" : "Include wrapper quotes"}</span>
            </label>
            {operation === "escape" ? (
              <label className={compactCheckboxLabelClasses}>
                <Checkbox
                  aria-label={zh ? "转义非 ASCII" : "Escape non-ASCII"}
                  checked={javascriptEscapeNonAscii}
                  onCheckedChange={(checked) =>
                    setJavascriptEscapeNonAscii(checked === true)
                  }
                />
                <span>{zh ? "转义非 ASCII" : "Escape non-ASCII"}</span>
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
          <Textarea
            id="text-escape-input"
            aria-label={zh ? "输入" : "Input"}
            className="min-h-72 flex-1 resize-none font-mono text-sm"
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
          <Textarea
            id="text-escape-output"
            aria-label={zh ? "输出" : "Output"}
            className="bg-muted/20 min-h-72 flex-1 resize-none font-mono text-sm"
            readOnly
            value={result?.text ?? ""}
          />
        </section>
      </div>
    </div>
  );
}
