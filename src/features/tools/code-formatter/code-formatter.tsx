"use client";

import { Clipboard, Download, FileUp, Play, Square } from "lucide-react";
import * as React from "react";
import { useToolExecutionHistory } from "@/components/layout/tool-history-provider";
import { useToolPresetAdapter } from "@/components/layout/tool-workspace-provider";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { WorkspaceCodeEditor as CodeEditor } from "@/features/tools/workspace-fields";
import { compactCheckboxLabelClasses } from "@/components/ui/control-size";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import {
  getStrictTextFileAccept,
  readStrictTextFile,
  type StrictTextFilePolicy,
} from "@/lib/tools/text/file-import";
import { getCodeLanguage } from "../data-format/editor-language";
import {
  strictTextFileErrorMessage,
  TextFileOverwriteDialog,
} from "../text/strict-text-file-import";
import { copyText, downloadText } from "../text/text-tool-shared";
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
const filePolicies = {
  html: {
    extensions: [".html", ".htm"],
    mimeTypes: ["text/html", "text/plain"],
  },
  css: {
    extensions: [".css"],
    mimeTypes: ["text/css", "text/plain"],
  },
  javascript: {
    extensions: [".js", ".jsx", ".mjs", ".cjs"],
    mimeTypes: [
      "text/javascript",
      "application/javascript",
      "text/ecmascript",
      "application/ecmascript",
      "text/plain",
    ],
  },
  sql: {
    extensions: [".sql"],
    mimeTypes: ["application/sql", "text/sql", "text/plain"],
  },
  markdown: {
    extensions: [".md", ".markdown"],
    mimeTypes: ["text/markdown", "text/x-markdown", "text/plain"],
  },
} as const satisfies Record<CodeFormatLanguage, StrictTextFilePolicy>;
const codeFileAccept = getStrictTextFileAccept({
  extensions: Object.values(filePolicies).flatMap((item) => item.extensions),
  mimeTypes: [
    ...new Set(Object.values(filePolicies).flatMap((item) => item.mimeTypes)),
  ],
});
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
  const [fileError, setFileError] = React.useState<string | null>(null);
  const [sourceWasImported, setSourceWasImported] = React.useState(false);
  const [pendingImport, setPendingImport] = React.useState<{
    text: string;
    fileName: string;
    language: CodeFormatLanguage;
  } | null>(null);
  const [running, setRunning] = React.useState(false);
  const [fileName, setFileName] = React.useState("snippet.js");
  const fileRef = React.useRef<HTMLInputElement>(null);
  const controllerRef = React.useRef<AbortController | null>(null);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  const request = React.useMemo<Omit<CodeFormatRequest, "operation">>(
    () => ({ language, source, options }),
    [language, options, source],
  );

  useToolPresetAdapter({
    kind: "code-formatter",
    version: 1,
    capture: () => ({ language, options }),
    apply: (value) => {
      if (!value || typeof value !== "object") return false;
      const next = value as Record<string, unknown>;
      if (
        !languages.includes(next.language as CodeFormatLanguage) ||
        !next.options ||
        typeof next.options !== "object"
      )
        return false;
      setLanguage(next.language as CodeFormatLanguage);
      setOptions(next.options as CodeFormatOptions);
      return true;
    },
  });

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
          setSourceWasImported(false);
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
    setFileError(null);
    setFileName(`snippet.${extensions[next]}`);
  }
  async function run(operation: CodeFormatOperation) {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setRunning(true);
    setError(null);
    const startedAt = Date.now();
    const sourceWasImportedSnapshot = sourceWasImported;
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
    if (sourceWasImportedSnapshot) return;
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
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (files.length === 0) return;
    const inferred = files.length === 1 ? inferLanguage(files[0].name) : null;
    const readResult = inferred
      ? await readStrictTextFile(files, filePolicies[inferred])
      : { ok: false as const, error: "UNSUPPORTED_FILE" as const };
    if (!readResult.ok) {
      setFileError(strictTextFileErrorMessage(readResult.error, locale));
      return;
    }
    const next = {
      text: readResult.text,
      fileName: files[0].name,
      language: inferred!,
    };
    setFileError(null);
    if (source.length > 0) setPendingImport(next);
    else applyImport(next);
  }

  function applyImport(next: NonNullable<typeof pendingImport>) {
    setLanguage(next.language);
    setSource(next.text);
    setSourceWasImported(true);
    setResult(null);
    setError(null);
    setFileName(next.fileName);
  }

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-card flex flex-wrap items-center gap-2 border-b p-2 text-xs">
        <label className="inline-flex items-center gap-1">
          <span className="shrink-0">{zh ? "语言" : "Language"}</span>
          <Select
            value={language}
            onValueChange={(value) =>
              selectLanguage(value as CodeFormatLanguage)
            }
          >
            <SelectTrigger
              aria-label={zh ? "语言" : "Language"}
              controlSize="sm"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {languages.map((item) => (
                <SelectItem key={item} value={item}>
                  {item === "javascript"
                    ? "JavaScript / JSX"
                    : item.toUpperCase()}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>
        <label className="inline-flex items-center gap-1">
          <span className="shrink-0">{zh ? "缩进" : "Indent"}</span>
          <Select
            value={options.indent}
            onValueChange={(value) =>
              updateOption("indent", value as CodeIndent)
            }
          >
            <SelectTrigger aria-label={zh ? "缩进" : "Indent"} controlSize="sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="2">2 spaces</SelectItem>
              <SelectItem value="4">4 spaces</SelectItem>
              <SelectItem value="tab">Tab</SelectItem>
            </SelectContent>
          </Select>
        </label>
        {language !== "sql" ? (
          <label className="inline-flex items-center gap-1">
            <span className="shrink-0">{zh ? "行宽" : "Print width"}</span>
            <Select
              value={String(options.printWidth)}
              onValueChange={(value) =>
                updateOption("printWidth", Number(value) as 80 | 100 | 120)
              }
            >
              <SelectTrigger
                aria-label={zh ? "行宽" : "Print width"}
                controlSize="sm"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[80, 100, 120].map((width) => (
                  <SelectItem key={width} value={String(width)}>
                    {width}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
        ) : null}
        {language === "javascript" ? (
          <>
            <label className={compactCheckboxLabelClasses}>
              <Checkbox
                aria-label={zh ? "单引号" : "Single quotes"}
                checked={options.singleQuote}
                onCheckedChange={(checked) =>
                  updateOption("singleQuote", checked === true)
                }
              />
              <span>{zh ? "单引号" : "Single quotes"}</span>
            </label>
            <label className={compactCheckboxLabelClasses}>
              <Checkbox
                aria-label={zh ? "分号" : "Semicolons"}
                checked={options.semi}
                onCheckedChange={(checked) =>
                  updateOption("semi", checked === true)
                }
              />
              <span>{zh ? "分号" : "Semicolons"}</span>
            </label>
          </>
        ) : null}
        {language === "sql" ? (
          <>
            <label className="inline-flex items-center gap-1">
              <span className="shrink-0">{zh ? "方言" : "Dialect"}</span>
              <Select
                value={options.sqlDialect}
                onValueChange={(value) =>
                  updateOption("sqlDialect", value as SqlDialect)
                }
              >
                <SelectTrigger
                  aria-label={zh ? "方言" : "Dialect"}
                  controlSize="sm"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[
                    "sql",
                    "mysql",
                    "postgresql",
                    "sqlite",
                    "transactsql",
                    "plsql",
                    "bigquery",
                  ].map((dialect) => (
                    <SelectItem key={dialect} value={dialect}>
                      {dialect}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </label>
            <label className="inline-flex items-center gap-1">
              <span className="shrink-0">{zh ? "关键字" : "Keywords"}</span>
              <Select
                value={options.sqlKeywordCase}
                onValueChange={(value) =>
                  updateOption("sqlKeywordCase", value as SqlKeywordCase)
                }
              >
                <SelectTrigger
                  aria-label={zh ? "关键字" : "Keywords"}
                  controlSize="sm"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="preserve">
                    {zh ? "保留" : "Preserve"}
                  </SelectItem>
                  <SelectItem value="upper">UPPER</SelectItem>
                  <SelectItem value="lower">lower</SelectItem>
                </SelectContent>
              </Select>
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
          accept={codeFileAccept}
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
      {fileError || error ? (
        <p
          role="alert"
          className="border-b px-3 py-2 text-xs text-red-600 dark:text-red-400"
        >
          {fileError ?? error}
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
            onChange={(value) => {
              setSource(value);
              setSourceWasImported(false);
              setFileError(null);
            }}
            workspacePersistenceDisabled={sourceWasImported}
            language={getCodeLanguage(language)}
            languageName={language}
            ariaLabelledBy="formatter-input-label"
            historyControls={{
              label: zh ? "编辑历史" : "Edit history",
              undo: zh ? "撤销" : "Undo",
              redo: zh ? "重做" : "Redo",
            }}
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
      <TextFileOverwriteDialog
        locale={locale}
        open={pendingImport !== null}
        targetLabel={zh ? "代码输入" : "Code input"}
        onCancel={() => setPendingImport(null)}
        onReplace={() => {
          if (pendingImport) applyImport(pendingImport);
          setPendingImport(null);
        }}
      />
    </div>
  );
}
