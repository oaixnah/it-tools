"use client";

import { Clipboard, Download, FileUp, Play, Square } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";
import { useToolExecutionHistory } from "@/components/layout/tool-history-provider";
import { Button } from "@/components/ui/button";
import { CodeEditor } from "@/components/ui/code-editor";
import type { Locale } from "@/lib/i18n/config";
import type {
  CodeFormatLanguage,
  CodeFormatOperation,
  CodeFormatOptions,
  CodeFormatRequest,
  CodeFormatResponse,
  CodeIndent,
  SqlDialect,
  SqlKeywordCase,
} from "@/lib/tools/code-format/types";
import type { ToolExecutor } from "@/lib/tools/types";
import { getCodeLanguage } from "../data-format/editor-language";
import { copyText, downloadText, readTextFile } from "../text/text-tool-shared";
import { codeFormatWorkerExecutor } from "./worker-executor";

const languages: CodeFormatLanguage[] = [
  "html",
  "css",
  "javascript",
  "sql",
  "markdown",
];
const extensions: Record<CodeFormatLanguage, string> = {
  html: "html",
  css: "css",
  javascript: "js",
  sql: "sql",
  markdown: "md",
};
const examples: Record<CodeFormatLanguage, string> = {
  html: "<main><h1>IT Tools</h1><p>Local and private.</p></main>",
  css: ".card{display:grid;gap:8px;color:rgb(30,41,59)}",
  javascript: "const greet=(name)=>{return `Hello, ${name}!`}",
  sql: "select id,name from users where active=true order by name;",
  markdown: "# IT Tools\n\n- local\n- private\n\n```js\nconst ok=true\n```",
};

function inferLanguage(name: string): CodeFormatLanguage | null {
  const ext = name.toLowerCase().split(".").pop();
  if (["html", "htm"].includes(ext ?? "")) return "html";
  if (ext === "css") return "css";
  if (["js", "jsx", "mjs", "cjs"].includes(ext ?? "")) return "javascript";
  if (ext === "sql") return "sql";
  if (["md", "markdown"].includes(ext ?? "")) return "markdown";
  return null;
}

export function CodeFormatter({
  locale,
  executor = codeFormatWorkerExecutor,
}: {
  locale: Locale;
  executor?: ToolExecutor<CodeFormatRequest, CodeFormatResponse>;
}) {
  const zh = locale === "zh";
  const [language, setLanguage] =
    React.useState<CodeFormatLanguage>("javascript");
  const [source, setSource] = React.useState(examples.javascript);
  const [options, setOptions] = React.useState<CodeFormatOptions>({
    indent: "2",
    printWidth: 80,
    singleQuote: false,
    semi: true,
    sqlDialect: "sql",
    sqlKeywordCase: "preserve",
  });
  const [result, setResult] = React.useState<CodeFormatResponse | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [running, setRunning] = React.useState(false);
  const [fileName, setFileName] = React.useState("snippet.js");
  const fileRef = React.useRef<HTMLInputElement>(null);
  const controllerRef = React.useRef<AbortController | null>(null);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  const request = React.useMemo<Omit<CodeFormatRequest, "operation">>(
    () => ({ language, source, options }),
    [language, options, source],
  );

  React.useEffect(
    () =>
      registerRestore({
        kind: "code-formatter",
        hasContent: () => Boolean(source || result?.output),
        restore: (snapshot) => {
          if (
            ![1, 2].includes(snapshot.version) ||
            snapshot.kind !== "code-formatter" ||
            !snapshot.state ||
            typeof snapshot.state !== "object"
          )
            return;
          const state = snapshot.state as Record<string, unknown>;
          if (languages.includes(state.language as CodeFormatLanguage))
            setLanguage(state.language as CodeFormatLanguage);
          if (typeof state.source === "string") setSource(state.source);
          if (state.options && typeof state.options === "object")
            setOptions(state.options as CodeFormatOptions);
          const restoredOutput =
            typeof state.output === "string"
              ? state.output
              : typeof state.formatted === "string"
                ? state.formatted
                : "";
          if (restoredOutput) {
            const operation: CodeFormatOperation =
              state.operation === "minify" ? "minify" : "format";
            const inputBytes = new TextEncoder().encode(
              typeof state.source === "string" ? state.source : "",
            ).byteLength;
            const outputBytes = new TextEncoder().encode(
              restoredOutput,
            ).byteLength;
            setResult({
              operation,
              language: languages.includes(state.language as CodeFormatLanguage)
                ? (state.language as CodeFormatLanguage)
                : "javascript",
              output: restoredOutput,
              inputBytes,
              outputBytes,
              savedBytes: Math.max(0, inputBytes - outputBytes),
              reductionRatio:
                inputBytes > 0
                  ? Math.max(0, inputBytes - outputBytes) / inputBytes
                  : 0,
              warnings: [],
            });
          }
          if (typeof state.fileName === "string") setFileName(state.fileName);
        },
      }),
    [registerRestore, result?.output, source],
  );

  function updateOption<Key extends keyof CodeFormatOptions>(
    key: Key,
    value: CodeFormatOptions[Key],
  ) {
    setOptions((current) => ({ ...current, [key]: value }));
  }
  function selectLanguage(next: CodeFormatLanguage) {
    setLanguage(next);
    setResult(null);
    setFileName(`snippet.${extensions[next]}`);
  }
  async function run(operation: CodeFormatOperation) {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setRunning(true);
    setError(null);
    const startedAt = Date.now();
    const nextRequest: CodeFormatRequest = { ...request, operation };
    const next = await executor.execute(nextRequest, {
      signal: controller.signal,
    });
    if (controller.signal.aborted) return;
    setRunning(false);
    if (!next.ok) {
      setResult(null);
      setError(
        next.error.location
          ? `${next.error.message} (${next.error.location.line}:${next.error.location.column})`
          : next.error.message,
      );
      return;
    }
    setResult(next.value);
    await recordSuccess({
      action: operation,
      startedAt,
      input: nextRequest,
      output: next.value,
      detail: `${language.toUpperCase()} · ${source.length.toLocaleString()} chars`,
      snapshot: {
        version: 2,
        kind: "code-formatter",
        state: {
          language,
          source,
          options,
          operation,
          output: next.value.output,
          fileName,
        },
      },
    });
  }
  async function upload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const value = await readTextFile(file);
      const inferred = inferLanguage(file.name);
      if (inferred) setLanguage(inferred);
      setSource(value);
      setResult(null);
      setFileName(file.name);
    } catch {
      toast.error(zh ? "无法读取该文本文件" : "Could not read the text file");
    }
  }

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-card flex flex-wrap items-center gap-2 border-b p-2 text-xs">
        <label>
          {zh ? "语言" : "Language"}
          <select
            aria-label={zh ? "语言" : "Language"}
            className="bg-background ml-1 h-8 rounded border px-2"
            value={language}
            onChange={(event) =>
              selectLanguage(event.target.value as CodeFormatLanguage)
            }
          >
            {languages.map((item) => (
              <option key={item} value={item}>
                {item === "javascript"
                  ? "JavaScript / JSX"
                  : item.toUpperCase()}
              </option>
            ))}
          </select>
        </label>
        <label>
          {zh ? "缩进" : "Indent"}
          <select
            aria-label={zh ? "缩进" : "Indent"}
            className="bg-background ml-1 h-8 rounded border px-2"
            value={options.indent}
            onChange={(event) =>
              updateOption("indent", event.target.value as CodeIndent)
            }
          >
            <option value="2">2 spaces</option>
            <option value="4">4 spaces</option>
            <option value="tab">Tab</option>
          </select>
        </label>
        {language !== "sql" ? (
          <label>
            {zh ? "行宽" : "Print width"}
            <select
              aria-label={zh ? "行宽" : "Print width"}
              className="bg-background ml-1 h-8 rounded border px-2"
              value={options.printWidth}
              onChange={(event) =>
                updateOption(
                  "printWidth",
                  Number(event.target.value) as 80 | 100 | 120,
                )
              }
            >
              {[80, 100, 120].map((width) => (
                <option key={width}>{width}</option>
              ))}
            </select>
          </label>
        ) : null}
        {language === "javascript" ? (
          <>
            <label className="flex items-center gap-1">
              <input
                type="checkbox"
                checked={options.singleQuote}
                onChange={(event) =>
                  updateOption("singleQuote", event.target.checked)
                }
              />
              {zh ? "单引号" : "Single quotes"}
            </label>
            <label className="flex items-center gap-1">
              <input
                type="checkbox"
                checked={options.semi}
                onChange={(event) => updateOption("semi", event.target.checked)}
              />
              {zh ? "分号" : "Semicolons"}
            </label>
          </>
        ) : null}
        {language === "sql" ? (
          <>
            <label>
              {zh ? "方言" : "Dialect"}
              <select
                aria-label={zh ? "方言" : "Dialect"}
                className="bg-background ml-1 h-8 rounded border px-2"
                value={options.sqlDialect}
                onChange={(event) =>
                  updateOption("sqlDialect", event.target.value as SqlDialect)
                }
              >
                {[
                  "sql",
                  "mysql",
                  "postgresql",
                  "sqlite",
                  "transactsql",
                  "plsql",
                  "bigquery",
                ].map((dialect) => (
                  <option key={dialect} value={dialect}>
                    {dialect}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {zh ? "关键字" : "Keywords"}
              <select
                aria-label={zh ? "关键字" : "Keywords"}
                className="bg-background ml-1 h-8 rounded border px-2"
                value={options.sqlKeywordCase}
                onChange={(event) =>
                  updateOption(
                    "sqlKeywordCase",
                    event.target.value as SqlKeywordCase,
                  )
                }
              >
                <option value="preserve">{zh ? "保留" : "Preserve"}</option>
                <option value="upper">UPPER</option>
                <option value="lower">lower</option>
              </select>
            </label>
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
          className="sr-only"
          accept=".html,.htm,.css,.js,.jsx,.mjs,.cjs,.sql,.md,.markdown,text/*"
          aria-label={zh ? "上传代码文件" : "Upload code file"}
          onChange={(event) => void upload(event)}
        />
        <Button
          size="sm"
          disabled={running || !source.trim()}
          onClick={() => void run("format")}
        >
          <Play />
          {zh ? "格式化" : "Format"}
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={running || !source.trim()}
          onClick={() => void run("minify")}
        >
          <Play />
          {zh ? "压缩" : "Minify"}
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
      </div>
      {error ? (
        <p
          role="alert"
          className="border-b px-3 py-2 text-xs text-red-600 dark:text-red-400"
        >
          {error}
        </p>
      ) : null}
      {result?.warnings.map((warning) => (
        <p
          key={warning.code}
          role="status"
          className="border-b px-3 py-2 text-xs text-amber-700 dark:text-amber-300"
        >
          {zh && warning.code === "NO_SAFE_REDUCTION"
            ? "没有可安全缩小的空间，已保留原始内容。"
            : warning.message}
        </p>
      ))}
      <div className="grid flex-1 lg:grid-cols-2 lg:divide-x">
        <section className="flex min-h-[380px] min-w-0 flex-col">
          <div className="bg-muted/35 flex min-h-10 items-center border-b px-3">
            <span id="formatter-input-label" className="text-xs font-semibold">
              {zh ? "输入" : "Input"} · {fileName}
            </span>
          </div>
          <CodeEditor
            value={source}
            onChange={setSource}
            language={getCodeLanguage(language)}
            languageName={language}
            ariaLabelledBy="formatter-input-label"
            className="min-h-[340px] flex-1"
          />
        </section>
        <section className="flex min-h-[380px] min-w-0 flex-col">
          <div className="bg-muted/35 flex min-h-10 items-center border-b px-3">
            <span id="formatter-output-label" className="text-xs font-semibold">
              {result?.operation === "minify"
                ? zh
                  ? "压缩结果"
                  : "Minified output"
                : zh
                  ? "格式化结果"
                  : "Formatted output"}
            </span>
            {result ? (
              <span className="text-muted-foreground mr-auto ml-2 text-xs">
                {result.inputBytes.toLocaleString()} →{" "}
                {result.outputBytes.toLocaleString()} bytes
                {result.savedBytes > 0
                  ? ` · ${(result.reductionRatio * 100).toFixed(1)}%`
                  : ""}
              </span>
            ) : (
              <span className="mr-auto" />
            )}
            <Button
              size="sm"
              variant="ghost"
              disabled={!result?.output}
              onClick={() => void copyText(result?.output ?? "", locale)}
            >
              <Clipboard />
              {zh ? "复制" : "Copy"}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={!result?.output}
              onClick={() =>
                downloadText(
                  result?.output ?? "",
                  `${result?.operation === "minify" ? "minified" : "formatted"}.${extensions[language]}`,
                )
              }
            >
              <Download />
              {zh ? "下载" : "Download"}
            </Button>
          </div>
          <CodeEditor
            value={result?.output ?? ""}
            readOnly
            language={getCodeLanguage(language)}
            languageName={language}
            ariaLabelledBy="formatter-output-label"
            placeholder={
              zh ? "处理结果将在这里显示" : "Processed output appears here"
            }
            className="min-h-[340px] flex-1"
          />
        </section>
      </div>
    </div>
  );
}
