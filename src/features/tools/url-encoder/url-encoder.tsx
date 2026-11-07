"use client";

import {
  Clipboard,
  Download,
  FileUp,
  Minus,
  Play,
  Plus,
  Square,
  Trash2,
} from "lucide-react";
import * as React from "react";

import { useToolExecutionHistory } from "@/components/layout/tool-history-provider";
import { useToolPresetAdapter } from "@/components/layout/tool-workspace-provider";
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
import {
  WorkspaceCodeEditor as CodeEditor,
  WorkspaceTextarea as Textarea,
} from "@/features/tools/workspace-fields";
import type { Locale } from "@/lib/i18n/config";
import type {
  EncodingRequest,
  EncodingResponse,
  QueryEntry,
  UrlMode,
} from "@/lib/tools/encoding/types";
import type { ToolExecutor } from "@/lib/tools/types";
import type { StrictTextFilePolicy } from "@/lib/tools/text/file-import";
import {
  TextFileOverwriteDialog,
  useStrictTextFileImport,
} from "../text/strict-text-file-import";
import { getCodeLanguage } from "../data-format/editor-language";
import { getEditorHistoryControls } from "../editor-history";
import { copyText } from "../text/text-tool-shared";
import { encodingWorkerExecutor } from "../encoding/worker-executor";
import { downloadEncodingResult, restoreResponse } from "../encoding/shared";

const urlTextFilePolicy = {
  extensions: [
    ".txt",
    ".url",
    ".uri",
    ".md",
    ".markdown",
    ".log",
    ".csv",
    ".tsv",
  ],
  mimeTypes: [
    "text/plain",
    "text/uri-list",
    "text/markdown",
    "text/x-markdown",
    "text/csv",
    "text/tab-separated-values",
  ],
  mimePrefixes: ["text/"],
} as const satisfies StrictTextFilePolicy;

export function UrlEncoder({
  locale,
  executor = encodingWorkerExecutor,
}: {
  locale: Locale;
  executor?: ToolExecutor<EncodingRequest, EncodingResponse>;
}) {
  const zh = locale === "zh";
  const [tab, setTab] = React.useState<"url" | "query">("url");
  const [operation, setOperation] = React.useState<"encode" | "decode">(
    "encode",
  );
  const [urlMode, setUrlMode] = React.useState<UrlMode>("component");
  const [source, setSource] = React.useState("https://example.com/你好?q=a b");
  const [sourceWasImported, setSourceWasImported] = React.useState(false);
  const [compatible, setCompatible] = React.useState(false);
  const [entries, setEntries] = React.useState<QueryEntry[]>([
    { key: "q", value: "a b" },
  ]);
  const [entriesWereImported, setEntriesWereImported] = React.useState(false);
  const [includeQuestionMark, setIncludeQuestionMark] = React.useState(true);
  const [result, setResult] = React.useState<EncodingResponse | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [running, setRunning] = React.useState(false);
  const fileRef = React.useRef<HTMLInputElement>(null);
  const controllerRef = React.useRef<AbortController | null>(null);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  const sourceLabel =
    tab === "query"
      ? zh
        ? "URL 或查询字符串"
        : "URL or query string"
      : zh
        ? "输入"
        : "Input";
  const fileImport = useStrictTextFileImport({
    locale,
    value: source,
    targetLabel: sourceLabel,
    policy: urlTextFilePolicy,
    onImport: (value) => {
      setSource(value);
      setSourceWasImported(true);
      setResult(null);
    },
  });

  useToolPresetAdapter({
    kind: "url-encoder",
    version: 1,
    capture: () => ({
      tab,
      operation,
      urlMode,
      compatible,
      includeQuestionMark,
    }),
    apply: (value) => {
      if (!value || typeof value !== "object") return false;
      const next = value as Record<string, unknown>;
      if (
        (next.tab !== "url" && next.tab !== "query") ||
        (next.operation !== "encode" && next.operation !== "decode") ||
        (next.urlMode !== "uri" && next.urlMode !== "component")
      )
        return false;
      setTab(next.tab);
      setOperation(next.operation);
      setUrlMode(next.urlMode);
      if (typeof next.compatible === "boolean") setCompatible(next.compatible);
      if (typeof next.includeQuestionMark === "boolean")
        setIncludeQuestionMark(next.includeQuestionMark);
      return true;
    },
  });

  React.useEffect(
    () =>
      registerRestore({
        kind: "url-encoder",
        hasContent: () => Boolean(source || entries.length || result),
        restore: (snapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "url-encoder" ||
            !snapshot.state ||
            typeof snapshot.state !== "object"
          )
            return;
          const state = snapshot.state as Record<string, unknown>;
          if (state.tab === "url" || state.tab === "query") setTab(state.tab);
          if (state.operation === "encode" || state.operation === "decode")
            setOperation(state.operation);
          if (state.urlMode === "uri" || state.urlMode === "component")
            setUrlMode(state.urlMode);
          if (typeof state.source === "string") setSource(state.source);
          setSourceWasImported(false);
          setEntriesWereImported(false);
          if (typeof state.compatible === "boolean")
            setCompatible(state.compatible);
          if (Array.isArray(state.entries))
            setEntries(state.entries as QueryEntry[]);
          if (typeof state.includeQuestionMark === "boolean")
            setIncludeQuestionMark(state.includeQuestionMark);
          setResult(restoreResponse(state.result));
        },
      }),
    [entries.length, registerRestore, result, source],
  );

  async function execute(request: EncodingRequest, action: string) {
    const usesImportedInput =
      request.kind === "query-build" ? entriesWereImported : sourceWasImported;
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
    setResult(next.value);
    if (next.value.kind === "query") {
      setEntries(next.value.entries);
      setEntriesWereImported(sourceWasImported);
    }
    if (usesImportedInput) return;
    await recordSuccess({
      action,
      startedAt,
      input: request,
      output: next.value,
      detail: tab === "url" ? `${urlMode} · ${operation}` : action,
      snapshot: {
        version: 1,
        kind: "url-encoder",
        state: {
          tab,
          operation,
          urlMode,
          source,
          compatible,
          entries: next.value.kind === "query" ? next.value.entries : entries,
          includeQuestionMark,
          result: next.value,
        },
      },
    });
  }

  const outputText = result?.kind === "text" ? result.text : "";
  const warnings = result?.warnings ?? [];

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-card flex items-center gap-2 border-b p-2">
        <Button
          size="sm"
          variant={tab === "url" ? "default" : "outline"}
          onClick={() => {
            setTab("url");
            setResult(null);
          }}
        >
          {zh ? "URL 编解码" : "URL encode/decode"}
        </Button>
        <Button
          size="sm"
          variant={tab === "query" ? "default" : "outline"}
          onClick={() => {
            setTab("query");
            setResult(null);
          }}
        >
          {zh ? "查询字符串" : "Query string"}
        </Button>
      </div>
      <div className="bg-muted/20 flex flex-wrap items-center gap-3 border-b p-3 text-sm">
        {tab === "url" ? (
          <>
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
                  <SelectItem value="encode">
                    {zh ? "编码" : "Encode"}
                  </SelectItem>
                  <SelectItem value="decode">
                    {zh ? "解码" : "Decode"}
                  </SelectItem>
                </SelectContent>
              </Select>
            </label>
            <label className="inline-flex items-center gap-2">
              <span className="shrink-0">{zh ? "范围" : "Scope"}</span>
              <Select
                value={urlMode}
                onValueChange={(value) => {
                  setUrlMode(value as UrlMode);
                  setResult(null);
                }}
              >
                <SelectTrigger
                  aria-label={zh ? "范围" : "Scope"}
                  controlSize="sm"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="component">
                    {zh ? "URL 组件" : "URL component"}
                  </SelectItem>
                  <SelectItem value="uri">
                    {zh ? "完整 URI" : "Full URI"}
                  </SelectItem>
                </SelectContent>
              </Select>
            </label>
            {operation === "decode" ? (
              <label className={compactCheckboxLabelClasses}>
                <Checkbox
                  aria-label={
                    zh ? "保留非法百分号" : "Preserve malformed percent signs"
                  }
                  checked={compatible}
                  onCheckedChange={(checked) => setCompatible(checked === true)}
                />
                <span>
                  {zh ? "保留非法百分号" : "Preserve malformed percent signs"}
                </span>
              </label>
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
              accept={fileImport.accept}
              className="sr-only"
              aria-label={zh ? "上传文本文件" : "Upload text file"}
              onChange={(event) => void fileImport.upload(event)}
            />
            <Button
              size="sm"
              disabled={running || !source}
              onClick={() =>
                void execute(
                  {
                    kind: "url",
                    operation,
                    mode: urlMode,
                    text: source,
                    compatible,
                  },
                  operation,
                )
              }
            >
              <Play />
              {operation === "encode"
                ? zh
                  ? "编码"
                  : "Encode"
                : zh
                  ? "解码"
                  : "Decode"}
            </Button>
          </>
        ) : (
          <>
            <Button
              size="sm"
              disabled={running || !source}
              onClick={() =>
                void execute(
                  { kind: "query-parse", text: source, compatible },
                  "parse",
                )
              }
            >
              <Play />
              {zh ? "解析" : "Parse"}
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={running}
              onClick={() =>
                void execute(
                  { kind: "query-build", entries, includeQuestionMark },
                  "build",
                )
              }
            >
              {zh ? "构建" : "Build"}
            </Button>
            <label className={compactCheckboxLabelClasses}>
              <Checkbox
                aria-label={zh ? "包含 ? 前缀" : "Include ? prefix"}
                checked={includeQuestionMark}
                onCheckedChange={(checked) =>
                  setIncludeQuestionMark(checked === true)
                }
              />
              <span>{zh ? "包含 ? 前缀" : "Include ? prefix"}</span>
            </label>
            <label className={compactCheckboxLabelClasses}>
              <Checkbox
                aria-label={
                  zh ? "保留非法百分号" : "Preserve malformed percent signs"
                }
                checked={compatible}
                onCheckedChange={(checked) => setCompatible(checked === true)}
              />
              <span>
                {zh ? "保留非法百分号" : "Preserve malformed percent signs"}
              </span>
            </label>
          </>
        )}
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
            fileImport.clearFileError();
            setSource("");
            setSourceWasImported(false);
            setEntries([]);
            setEntriesWereImported(false);
            setResult(null);
            setError(null);
          }}
        >
          <Trash2 />
          {zh ? "清空" : "Clear"}
        </Button>
      </div>
      {fileImport.fileError ? (
        <p
          role="alert"
          className="border-b px-3 py-2 text-xs text-red-600 dark:text-red-400"
        >
          {fileImport.fileError}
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
      {warnings.map((warning) => (
        <p
          key={warning}
          className="border-b px-3 py-2 text-xs text-amber-700 dark:text-amber-300"
        >
          {warning}
        </p>
      ))}
      <div className="grid flex-1 lg:grid-cols-2 lg:divide-x">
        <section className="flex min-h-96 min-w-0 flex-col p-3">
          <label
            id="url-encoder-input-label"
            className="mb-2 text-xs font-semibold"
          >
            {tab === "query"
              ? zh
                ? "URL 或查询字符串"
                : "URL or query string"
              : zh
                ? "输入"
                : "Input"}
          </label>
          <CodeEditor
            ariaLabelledBy="url-encoder-input-label"
            className="min-h-48"
            value={source}
            onChange={(next) => {
              fileImport.clearFileError();
              setSource(next);
              setSourceWasImported(false);
              setResult(null);
            }}
            workspacePersistenceDisabled={sourceWasImported}
            language={getCodeLanguage("plain-text")}
            languageName="plain-text"
            historyControls={getEditorHistoryControls(locale)}
          />
          {tab === "query" ? (
            <div
              className="mt-3 space-y-2"
              aria-label={zh ? "查询参数" : "Query parameters"}
            >
              {entries.map((entry, index) => (
                <div key={index} className="flex gap-2">
                  <Input
                    aria-label={`${zh ? "键" : "Key"} ${index + 1}`}
                    className="min-w-0 flex-1 font-mono text-sm"
                    value={entry.key}
                    onChange={(event) => {
                      setEntriesWereImported(false);
                      setEntries((current) =>
                        current.map((item, itemIndex) =>
                          itemIndex === index
                            ? { ...item, key: event.target.value }
                            : item,
                        ),
                      );
                    }}
                  />
                  <Input
                    aria-label={`${zh ? "值" : "Value"} ${index + 1}`}
                    className="min-w-0 flex-1 font-mono text-sm"
                    value={entry.value}
                    onChange={(event) => {
                      setEntriesWereImported(false);
                      setEntries((current) =>
                        current.map((item, itemIndex) =>
                          itemIndex === index
                            ? { ...item, value: event.target.value }
                            : item,
                        ),
                      );
                    }}
                  />
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={zh ? "删除参数" : "Remove parameter"}
                    onClick={() => {
                      setEntriesWereImported(false);
                      setEntries((current) =>
                        current.filter((_, itemIndex) => itemIndex !== index),
                      );
                    }}
                  >
                    <Minus />
                  </Button>
                </div>
              ))}
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setEntriesWereImported(false);
                  setEntries((current) => [...current, { key: "", value: "" }]);
                }}
              >
                <Plus />
                {zh ? "添加参数" : "Add parameter"}
              </Button>
            </div>
          ) : null}
        </section>
        <section className="flex min-h-96 min-w-0 flex-col p-3">
          <div className="mb-2 flex items-center gap-1">
            <label
              htmlFor="url-encoder-output"
              className="mr-auto text-xs font-semibold"
            >
              {zh ? "输出" : "Output"}
            </label>
            <Button
              size="sm"
              variant="ghost"
              disabled={!outputText}
              onClick={() => void copyText(outputText, locale)}
            >
              <Clipboard />
              {zh ? "复制" : "Copy"}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={result?.kind !== "text"}
              onClick={() =>
                result?.kind === "text" && downloadEncodingResult(result)
              }
            >
              <Download />
              {zh ? "下载" : "Download"}
            </Button>
          </div>
          <Textarea
            id="url-encoder-output"
            aria-label={zh ? "输出" : "Output"}
            className="bg-muted/20 min-h-72 flex-1 resize-none font-mono text-sm"
            readOnly
            value={outputText}
          />
        </section>
      </div>
      <TextFileOverwriteDialog {...fileImport.overwriteDialogProps} />
    </div>
  );
}
