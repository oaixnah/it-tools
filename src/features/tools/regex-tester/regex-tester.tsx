"use client";

import {
  Clipboard,
  Download,
  FileUp,
  LoaderCircle,
  Play,
  Square,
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
import {
  WorkspaceCodeEditor as CodeEditor,
  WorkspaceTextarea as Textarea,
} from "@/features/tools/workspace-fields";
import type { Locale } from "@/lib/i18n/config";
import {
  regexTemplates,
  type RegexFlag,
  type RegexRequest,
  type RegexResponse,
} from "@/lib/tools/regex/types";
import type { ToolExecutor } from "@/lib/tools/types";
import type { StrictTextFilePolicy } from "@/lib/tools/text/file-import";
import { cn } from "@/lib/utils";
import {
  TextFileOverwriteDialog,
  useStrictTextFileImport,
} from "../text/strict-text-file-import";
import { getCodeLanguage } from "../data-format/editor-language";
import { copyText, downloadText } from "../text/text-tool-shared";
import { regexWorkerExecutor } from "./worker-executor";

const flags: RegexFlag[] = ["g", "i", "m", "s", "u", "y"];
const example =
  "Contact ada@example.com or linus@example.org.\nOrder: IT-2026-1042";
const regexTextFilePolicy = {
  extensions: [".txt", ".md", ".markdown", ".log", ".csv", ".tsv"],
  mimeTypes: [
    "text/plain",
    "text/markdown",
    "text/x-markdown",
    "text/csv",
    "text/tab-separated-values",
  ],
  mimePrefixes: ["text/"],
} as const satisfies StrictTextFilePolicy;

const copy = {
  zh: {
    pattern: "正则表达式",
    text: "测试文本",
    replacement: "替换为",
    run: "运行正则",
    cancel: "取消",
    matches: "匹配与捕获组",
    replaced: "替换预览",
    noMatches: "没有匹配项。",
    templates: "常用表达式",
    flags: "正则标志",
    custom: "自定义",
    upload: "上传文本文件",
    copy: "复制替换结果",
    download: "下载替换结果",
    editHistory: "编辑历史",
    undo: "撤销",
    redo: "重做",
  },
  en: {
    pattern: "Regular expression",
    text: "Test text",
    replacement: "Replace with",
    run: "Run regex",
    cancel: "Cancel",
    matches: "Matches and capture groups",
    replaced: "Replacement preview",
    noMatches: "No matches.",
    templates: "Common expressions",
    flags: "Regex flags",
    custom: "Custom",
    upload: "Upload text file",
    copy: "Copy replacement",
    download: "Download replacement",
    editHistory: "Edit history",
    undo: "Undo",
    redo: "Redo",
  },
} as const;

const templateNames = {
  email: { zh: "邮箱", en: "Email" },
  url: { zh: "URL", en: "URL" },
  ipv4: { zh: "IPv4 地址", en: "IPv4 address" },
  uuid: { zh: "UUID", en: "UUID" },
  "iso-date": { zh: "ISO 日期", en: "ISO date" },
  "hex-color": { zh: "十六进制颜色", en: "Hex color" },
} as const;

export function RegexTester({
  locale,
  executor = regexWorkerExecutor,
}: {
  locale: Locale;
  executor?: ToolExecutor<RegexRequest, RegexResponse>;
}) {
  const t = copy[locale];
  const [pattern, setPattern] = React.useState(
    String.raw`(?<user>[\w.+-]+)@(?<host>[\w.-]+)`,
  );
  const [activeFlags, setActiveFlags] = React.useState<RegexFlag[]>(["g", "i"]);
  const [text, setText] = React.useState(example);
  const [textWasImported, setTextWasImported] = React.useState(false);
  const [replacement, setReplacement] = React.useState("$<user> at $<host>");
  const [result, setResult] = React.useState<RegexResponse | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [running, setRunning] = React.useState(false);
  const controllerRef = React.useRef<AbortController | null>(null);
  const fileRef = React.useRef<HTMLInputElement>(null);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  const fileImport = useStrictTextFileImport({
    locale,
    value: text,
    targetLabel: t.text,
    policy: regexTextFilePolicy,
    onImport: (value) => {
      setText(value);
      setTextWasImported(true);
    },
  });

  const request = React.useMemo<RegexRequest>(
    () => ({
      pattern,
      flags: flags.filter((flag) => activeFlags.includes(flag)).join(""),
      text,
      replacement,
    }),
    [activeFlags, pattern, replacement, text],
  );

  useToolPresetAdapter({
    kind: "regex-tester",
    version: 1,
    capture: () => ({ flags: activeFlags }),
    apply: (value) => {
      if (!value || typeof value !== "object") return false;
      const next = (value as Record<string, unknown>).flags;
      if (
        !Array.isArray(next) ||
        !next.every((flag) => flags.includes(flag as RegexFlag))
      )
        return false;
      setActiveFlags(next as RegexFlag[]);
      return true;
    },
  });

  React.useEffect(
    () =>
      registerRestore({
        kind: "regex-tester",
        hasContent: () => Boolean(pattern || text || result),
        restore: (snapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "regex-tester" ||
            !snapshot.state ||
            typeof snapshot.state !== "object"
          )
            return;
          const state = snapshot.state as Record<string, unknown>;
          if (typeof state.pattern === "string") setPattern(state.pattern);
          if (typeof state.text === "string") setText(state.text);
          setTextWasImported(false);
          if (typeof state.replacement === "string")
            setReplacement(state.replacement);
          if (Array.isArray(state.flags))
            setActiveFlags(state.flags as RegexFlag[]);
          if (state.result && typeof state.result === "object")
            setResult(state.result as RegexResponse);
        },
      }),
    [pattern, registerRestore, result, text],
  );

  async function run() {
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
    if (textWasImported) return;
    await recordSuccess({
      action: "run",
      startedAt,
      input: request,
      output: next.value,
      detail: `${next.value.matches.length.toLocaleString()} matches`,
      snapshot: {
        version: 1,
        kind: "regex-tester",
        state: {
          pattern,
          flags: activeFlags,
          text,
          replacement,
          result: next.value,
        },
      },
    });
  }

  function cancel() {
    controllerRef.current?.abort();
    controllerRef.current = null;
    setRunning(false);
  }

  function loadTemplate(id: string) {
    const template = regexTemplates.find((item) => item.id === id);
    if (!template) return;
    setPattern(template.pattern);
    setActiveFlags([...template.flags] as RegexFlag[]);
  }

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-card flex flex-wrap items-center gap-2 border-b p-2 text-xs">
        <label className="inline-flex items-center gap-1">
          <span className="shrink-0">{t.templates}</span>
          <Select
            defaultValue="custom"
            onValueChange={(value) => value !== "custom" && loadTemplate(value)}
          >
            <SelectTrigger aria-label={t.templates} controlSize="sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="custom">{t.custom}</SelectItem>
              {regexTemplates.map((template) => (
                <SelectItem key={template.id} value={template.id}>
                  {templateNames[template.id][locale]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>
        <div
          className="flex items-center gap-1"
          role="group"
          aria-label={t.flags}
        >
          {flags.map((flag) => (
            <Button
              key={flag}
              type="button"
              size="sm"
              variant={activeFlags.includes(flag) ? "default" : "outline"}
              aria-pressed={activeFlags.includes(flag)}
              className="w-10 px-0 font-mono sm:w-7"
              onClick={() =>
                setActiveFlags((current) =>
                  current.includes(flag)
                    ? current.filter((item) => item !== flag)
                    : [...current, flag],
                )
              }
            >
              {flag}
            </Button>
          ))}
        </div>
        <Button
          size="sm"
          onClick={() => void run()}
          disabled={running || !pattern}
        >
          <Play />
          {t.run}
        </Button>
        {running ? (
          <Button size="sm" variant="outline" onClick={cancel}>
            <Square />
            {t.cancel}
          </Button>
        ) : null}
      </div>
      <div className="grid flex-1 lg:grid-cols-2 lg:divide-x">
        <section className="flex min-h-[420px] flex-col">
          <div className="space-y-2 border-b p-3">
            <label className="block text-xs font-semibold">
              {t.pattern}
              <Input
                className="mt-1 font-mono"
                value={pattern}
                onChange={(event) => setPattern(event.target.value)}
              />
            </label>
            <label className="block text-xs font-semibold">
              {t.replacement}
              <Input
                className="mt-1 font-mono"
                value={replacement}
                onChange={(event) => setReplacement(event.target.value)}
              />
            </label>
          </div>
          <div className="bg-muted/35 flex min-h-10 items-center border-b px-3">
            <span
              id="regex-test-text-label"
              className="mr-auto text-xs font-semibold"
            >
              {t.text}
            </span>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => fileRef.current?.click()}
            >
              <FileUp />
              {t.upload}
            </Button>
            <input
              ref={fileRef}
              className="sr-only"
              type="file"
              accept={fileImport.accept}
              aria-label={t.upload}
              onChange={(event) => void fileImport.upload(event)}
            />
          </div>
          {fileImport.fileError ? (
            <p
              role="alert"
              className="border-b px-3 py-2 text-xs text-red-600 dark:text-red-400"
            >
              {fileImport.fileError}
            </p>
          ) : null}
          <CodeEditor
            ariaLabelledBy="regex-test-text-label"
            value={text}
            onChange={(value) => {
              fileImport.clearFileError();
              setText(value);
              setTextWasImported(false);
            }}
            workspacePersistenceDisabled={textWasImported}
            language={getCodeLanguage("plain-text")}
            languageName="plain-text"
            historyControls={{
              label: t.editHistory,
              undo: t.undo,
              redo: t.redo,
            }}
            className="min-h-[300px] flex-1"
          />
        </section>
        <section className="flex min-h-[420px] min-w-0 flex-col">
          {error ? (
            <p
              role="alert"
              className="border-b px-3 py-2 text-xs text-red-600 dark:text-red-400"
            >
              {error}
            </p>
          ) : null}
          <div className="border-b p-3">
            <h2 className="mb-2 flex items-center gap-2 text-xs font-semibold">
              {t.matches}
              {running ? (
                <LoaderCircle className="size-3 animate-spin" />
              ) : null}
            </h2>
            <div className="max-h-64 space-y-2 overflow-auto">
              {result?.matches.length ? (
                result.matches.map((match, index) => (
                  <article
                    key={`${match.index}-${index}`}
                    className="rounded border p-2 text-xs"
                  >
                    <div className="font-mono">
                      <span className="text-muted-foreground">
                        #{index + 1} · {match.index}:
                        {match.index + match.length}
                      </span>{" "}
                      {JSON.stringify(match.value)}
                    </div>
                    {match.captures.length ? (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {match.captures.map((capture) => (
                          <span
                            key={capture.key}
                            className="bg-muted rounded px-1.5 py-0.5 font-mono"
                          >
                            {capture.key}={JSON.stringify(capture.value)}
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </article>
                ))
              ) : (
                <p className="text-muted-foreground py-6 text-center text-xs">
                  {t.noMatches}
                </p>
              )}
            </div>
          </div>
          <div className="bg-muted/35 flex min-h-10 items-center border-b px-3">
            <span className="mr-auto text-xs font-semibold">{t.replaced}</span>
            <Button
              size="sm"
              variant="ghost"
              disabled={!result}
              onClick={() => result && void copyText(result.replaced, locale)}
            >
              <Clipboard />
              {t.copy}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={!result}
              onClick={() =>
                result && downloadText(result.replaced, "regex-replaced.txt")
              }
            >
              <Download />
              {t.download}
            </Button>
          </div>
          <Textarea
            aria-label={t.replaced}
            readOnly
            value={result?.replaced ?? ""}
            className={cn(
              "min-h-[220px] flex-1 resize-none rounded-none border-0 font-mono text-xs shadow-none",
              !result && "text-muted-foreground",
            )}
            spellCheck={false}
          />
        </section>
      </div>
      <TextFileOverwriteDialog {...fileImport.overwriteDialogProps} />
    </div>
  );
}
