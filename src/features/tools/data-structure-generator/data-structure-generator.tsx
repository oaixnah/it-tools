"use client";

import { Clipboard, Download, LoaderCircle, Play, X } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { WorkspaceCodeEditor as CodeEditor } from "@/features/tools/workspace-fields";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToolExecutionHistory } from "@/components/layout/tool-history-provider";
import { useToolPresetAdapter } from "@/components/layout/tool-workspace-provider";
import {
  getCodeLanguage,
  getDataFormatLanguage,
} from "@/features/tools/data-format/editor-language";
import type { Locale } from "@/lib/i18n/config";
import type {
  CodegenInput,
  CodegenLanguage,
  CodegenOutput,
  CodegenSourceFormat,
} from "@/lib/tools/codegen/types";
import type { ToolExecutor } from "@/lib/tools/types";
import { codegenWorkerExecutor } from "./worker-executor";

const languageNames: Record<CodegenLanguage, string> = {
  typescript: "TypeScript",
  javascript: "JavaScript",
  go: "Go",
  java: "Java",
  python: "Python",
  csharp: "C#",
  rust: "Rust",
};
const examples: Record<CodegenSourceFormat, string> = {
  json: '{"id":1,"name":"Ada","active":true,"tags":["data"]}',
  yaml: "id: 1\nname: Ada\nactive: true\ntags:\n  - data\n",
  xml: '<person id="1"><name>Ada</name><active>true</active></person>',
};
const labels = {
  zh: {
    input: "输入",
    output: "模型代码",
    source: "源格式",
    language: "目标语言",
    root: "根类型",
    generate: "生成",
    processing: "生成中…",
    cancel: "取消",
    copy: "复制",
    download: "下载",
    editHistory: "编辑历史",
    undo: "撤销",
    redo: "重做",
  },
  en: {
    input: "Input",
    output: "Model code",
    source: "Source format",
    language: "Target language",
    root: "Root type",
    generate: "Generate",
    processing: "Generating…",
    cancel: "Cancel",
    copy: "Copy",
    download: "Download",
    editHistory: "Edit history",
    undo: "Undo",
    redo: "Redo",
  },
} as const;

export function DataStructureGenerator({
  locale,
  executor = codegenWorkerExecutor,
}: {
  locale: Locale;
  executor?: ToolExecutor<CodegenInput, CodegenOutput>;
}) {
  const t = labels[locale];
  const [sourceFormat, setSourceFormat] =
    React.useState<CodegenSourceFormat>("json");
  const [language, setLanguage] = React.useState<CodegenLanguage>("typescript");
  const [rootName, setRootName] = React.useState("Root");
  const [input, setInput] = React.useState(examples.json);
  const [result, setResult] = React.useState<CodegenOutput | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [processing, setProcessing] = React.useState(false);
  const controller = React.useRef<AbortController | null>(null);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  const canGenerate = Boolean(input.trim() && rootName.trim());

  useToolPresetAdapter({
    kind: "data-structure-generator",
    version: 1,
    capture: () => ({ sourceFormat, language }),
    apply: (value) => {
      if (!value || typeof value !== "object") return false;
      const next = value as Record<string, unknown>;
      if (
        !(String(next.sourceFormat) in examples) ||
        !(String(next.language) in languageNames)
      )
        return false;
      setSourceFormat(next.sourceFormat as CodegenSourceFormat);
      setLanguage(next.language as CodegenLanguage);
      return true;
    },
  });

  React.useEffect(
    () =>
      registerRestore({
        kind: "data-structure-generator",
        hasContent: () => Boolean(input || result),
        restore: (snapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "data-structure-generator" ||
            !snapshot.state ||
            typeof snapshot.state !== "object"
          )
            return;
          const state = snapshot.state as Record<string, unknown>;
          if (
            typeof state.text !== "string" ||
            typeof state.rootName !== "string" ||
            typeof state.sourceFormat !== "string" ||
            typeof state.language !== "string"
          )
            return;
          controller.current?.abort();
          setSourceFormat(state.sourceFormat as CodegenSourceFormat);
          setLanguage(state.language as CodegenLanguage);
          setRootName(state.rootName);
          setInput(state.text);
          setResult((state.result as CodegenOutput | null) ?? null);
          setError(null);
          setProcessing(false);
        },
      }),
    [input, registerRestore, result],
  );
  async function run() {
    controller.current?.abort();
    const next = new AbortController();
    controller.current = next;
    setProcessing(true);
    setError(null);
    const startedAt = Date.now();
    const executionInput = { sourceFormat, language, rootName, text: input };
    const execution = await executor.execute(executionInput, {
      signal: next.signal,
    });
    if (controller.current !== next) return;
    controller.current = null;
    setProcessing(false);
    if (execution.ok) {
      setResult(execution.value);
      void recordSuccess({
        action: "generate",
        startedAt,
        input: executionInput,
        output: execution.value,
        detail: `${input.length.toLocaleString()} chars · ${languageNames[language]}`,
        snapshot: {
          version: 1,
          kind: "data-structure-generator",
          state: { ...executionInput, result: execution.value },
        },
      });
    } else setError(execution.error.message);
  }
  async function copyOutput() {
    if (!result) return;
    await navigator.clipboard.writeText(result.text);
    toast.success(locale === "zh" ? "已复制" : "Copied");
  }
  function download() {
    if (!result) return;
    const url = URL.createObjectURL(
      new Blob([result.text], { type: result.mimeType }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = result.fileName;
    a.click();
    URL.revokeObjectURL(url);
  }
  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-card flex flex-wrap items-center gap-2 border-b p-2 text-xs">
        <label className="inline-flex items-center gap-1">
          <span className="shrink-0">{t.source}</span>
          <Select
            value={sourceFormat}
            onValueChange={(value) => {
              const next = value as CodegenSourceFormat;
              setSourceFormat(next);
              setInput(examples[next]);
              setResult(null);
            }}
          >
            <SelectTrigger aria-label={t.source} controlSize="sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(["json", "yaml", "xml"] as const).map((item) => (
                <SelectItem key={item} value={item}>
                  {item.toUpperCase()}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>
        <label className="inline-flex items-center gap-1">
          <span className="shrink-0">{t.language}</span>
          <Select
            value={language}
            onValueChange={(value) => {
              setLanguage(value as CodegenLanguage);
              setResult(null);
            }}
          >
            <SelectTrigger aria-label={t.language} controlSize="sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(languageNames).map(([value, name]) => (
                <SelectItem key={value} value={value}>
                  {name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>
        <label className="inline-flex items-center gap-1">
          <span className="shrink-0">{t.root}</span>
          <Input
            aria-label={t.root}
            className="w-36"
            controlSize="sm"
            value={rootName}
            onChange={(event) => setRootName(event.target.value)}
          />
        </label>
        <Button
          size="sm"
          onClick={() => void run()}
          disabled={processing || !canGenerate}
        >
          {processing ? <LoaderCircle className="animate-spin" /> : <Play />}
          {processing ? t.processing : t.generate}
        </Button>
        {processing ? (
          <Button
            size="sm"
            variant="outline"
            onClick={() => controller.current?.abort()}
          >
            <X />
            {t.cancel}
          </Button>
        ) : null}
      </div>
      <div className="grid flex-1 lg:grid-cols-2 lg:divide-x">
        <section className="flex min-h-[360px] flex-col">
          <div
            id="codegen-input-label"
            className="bg-muted/35 border-b px-3 py-2 text-xs font-semibold"
          >
            {t.input} · {sourceFormat.toUpperCase()}
          </div>
          <CodeEditor
            value={input}
            onChange={setInput}
            language={getDataFormatLanguage(sourceFormat)}
            languageName={sourceFormat}
            ariaLabelledBy="codegen-input-label"
            historyControls={{
              label: t.editHistory,
              undo: t.undo,
              redo: t.redo,
            }}
            className="min-h-[320px] flex-1"
          />
        </section>
        <section className="flex min-h-[360px] flex-col">
          <div className="bg-muted/35 flex items-center justify-between border-b px-3 py-1.5 text-xs font-semibold">
            <span id="codegen-output-label">
              {t.output} · {languageNames[language]}
            </span>
            <span>
              <Button
                size="sm"
                variant="ghost"
                disabled={!result}
                onClick={() => void copyOutput()}
              >
                <Clipboard />
                {t.copy}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                disabled={!result}
                onClick={download}
              >
                <Download />
                {t.download}
              </Button>
            </span>
          </div>
          <CodeEditor
            value={result?.text ?? ""}
            readOnly
            language={getCodeLanguage(language)}
            languageName={language}
            ariaLabelledBy="codegen-output-label"
            className="min-h-[320px] flex-1"
          />
          {error ? (
            <div
              role="alert"
              className="text-destructive border-t px-3 py-2 text-sm"
            >
              {error}
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}
