"use client";

import {
  BookOpen,
  CheckCircle2,
  Clipboard,
  Download,
  LoaderCircle,
  Play,
  X,
} from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { WorkspaceCodeEditor as CodeEditor } from "@/features/tools/workspace-fields";
import { Input } from "@/components/ui/input";
import { useToolExecutionHistory } from "@/components/layout/tool-history-provider";
import { useToolPresetAdapter } from "@/components/layout/tool-workspace-provider";
import { getDataFormatLanguage } from "@/features/tools/data-format/editor-language";
import type { Locale } from "@/lib/i18n/config";
import type {
  SchemaMode,
  SchemaToolInput,
  SchemaToolOutput,
} from "@/lib/tools/schema/types";
import type { ToolExecutor } from "@/lib/tools/types";
import { schemaWorkerExecutor } from "./worker-executor";

const examples = {
  schema: `{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"name":{"type":"string","minLength":2},"age":{"type":"integer","minimum":0}},"required":["name"]}`,
  data: `{"name":"Ada","age":36}`,
  sample: `{"name":"Ada","active":true,"tags":["tools","data"]}`,
};

const copy = {
  zh: {
    validate: "校验",
    generate: "生成 Schema",
    mock: "生成 Mock",
    schema: "JSON Schema",
    data: "JSON 数据",
    sample: "JSON 样例",
    run: "运行",
    example: "示例",
    output: "输出",
    copy: "复制",
    download: "下载",
    count: "数量",
    seed: "随机种子",
    cancel: "取消",
    processing: "处理中…",
    valid: "数据符合 Schema",
    invalid: "数据不符合 Schema",
    editHistory: "编辑历史",
    undo: "撤销",
    redo: "重做",
  },
  en: {
    validate: "Validate",
    generate: "Generate schema",
    mock: "Generate mock",
    schema: "JSON Schema",
    data: "JSON data",
    sample: "JSON sample",
    run: "Run",
    example: "Example",
    output: "Output",
    copy: "Copy",
    download: "Download",
    count: "Count",
    seed: "Seed",
    cancel: "Cancel",
    processing: "Processing…",
    valid: "Data matches the schema",
    invalid: "Data does not match the schema",
    editHistory: "Edit history",
    undo: "Undo",
    redo: "Redo",
  },
} as const;

export function JsonSchemaMockTool({
  locale,
  executor = schemaWorkerExecutor,
}: {
  locale: Locale;
  executor?: ToolExecutor<SchemaToolInput, SchemaToolOutput>;
}) {
  const t = copy[locale];
  const [mode, setMode] = React.useState<SchemaMode>("validate");
  const [schemaText, setSchemaText] = React.useState("");
  const [dataText, setDataText] = React.useState("");
  const [sampleText, setSampleText] = React.useState("");
  const [count, setCount] = React.useState(1);
  const [seed, setSeed] = React.useState(1);
  const [result, setResult] = React.useState<SchemaToolOutput | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [processing, setProcessing] = React.useState(false);
  const controller = React.useRef<AbortController | null>(null);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();

  useToolPresetAdapter({
    kind: "json-schema-mock",
    version: 1,
    capture: () => ({ mode, count, seed }),
    apply: (value) => {
      if (!value || typeof value !== "object") return false;
      const next = value as Record<string, unknown>;
      if (!["validate", "generate", "mock"].includes(String(next.mode)))
        return false;
      setMode(next.mode as SchemaMode);
      if (typeof next.count === "number") setCount(next.count);
      if (typeof next.seed === "number") setSeed(next.seed);
      return true;
    },
  });

  React.useEffect(
    () =>
      registerRestore({
        kind: "json-schema-mock",
        hasContent: () =>
          Boolean(schemaText || dataText || sampleText || result),
        restore: (snapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "json-schema-mock" ||
            !snapshot.state ||
            typeof snapshot.state !== "object"
          )
            return;
          const state = snapshot.state as Record<string, unknown>;
          if (
            !(["validate", "generate", "mock"] as unknown[]).includes(
              state.mode,
            )
          )
            return;
          controller.current?.abort();
          setMode(state.mode as SchemaMode);
          setSchemaText(
            typeof state.schemaText === "string" ? state.schemaText : "",
          );
          setDataText(typeof state.dataText === "string" ? state.dataText : "");
          setSampleText(
            typeof state.sampleText === "string" ? state.sampleText : "",
          );
          setCount(typeof state.count === "number" ? state.count : 1);
          setSeed(typeof state.seed === "number" ? state.seed : 1);
          setResult((state.result as SchemaToolOutput | null) ?? null);
          setError(null);
          setProcessing(false);
        },
      }),
    [dataText, registerRestore, result, sampleText, schemaText],
  );

  async function run() {
    controller.current?.abort();
    const next = new AbortController();
    controller.current = next;
    setProcessing(true);
    setError(null);
    const startedAt = Date.now();
    const input = { mode, schemaText, dataText, sampleText, count, seed };
    const execution = await executor.execute(input, { signal: next.signal });
    if (controller.current !== next) return;
    setProcessing(false);
    controller.current = null;
    if (execution.ok) {
      setResult(execution.value);
      void recordSuccess({
        action: mode,
        startedAt,
        input,
        output: execution.value,
        detail: `${(schemaText.length + dataText.length + sampleText.length).toLocaleString()} chars`,
        snapshot: {
          version: 1,
          kind: "json-schema-mock",
          state: { ...input, result: execution.value },
        },
      });
    } else setError(execution.error.message);
  }

  function loadExample() {
    setSchemaText(examples.schema);
    setDataText(examples.data);
    setSampleText(examples.sample);
    setResult(null);
    setError(null);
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
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = result.fileName;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  const leftValue = mode === "generate" ? sampleText : schemaText;
  const setLeftValue = mode === "generate" ? setSampleText : setSchemaText;
  const leftLabel = mode === "generate" ? t.sample : t.schema;
  const canRun =
    mode === "validate"
      ? Boolean(schemaText.trim() && dataText.trim())
      : mode === "generate"
        ? Boolean(sampleText.trim())
        : Boolean(schemaText.trim());

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-card flex flex-wrap items-center gap-1 border-b p-2">
        {(["validate", "generate", "mock"] as const).map((item) => (
          <Button
            key={item}
            size="sm"
            variant={mode === item ? "default" : "outline"}
            onClick={() => {
              setMode(item);
              setResult(null);
              setError(null);
            }}
          >
            {t[item]}
          </Button>
        ))}
        <Button
          size="sm"
          variant="secondary"
          onClick={() => void run()}
          disabled={processing || !canRun}
        >
          {processing ? <LoaderCircle className="animate-spin" /> : <Play />}
          {processing ? t.processing : t.run}
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={loadExample}
          disabled={processing}
        >
          <BookOpen />
          {t.example}
        </Button>
        {mode === "mock" ? (
          <>
            <label className="inline-flex items-center gap-1 text-xs">
              <span className="shrink-0">{t.count}</span>
              <Input
                className="w-20"
                controlSize="sm"
                type="number"
                min={1}
                max={100}
                value={count}
                onChange={(event) => setCount(Number(event.target.value))}
              />
            </label>
            <label className="inline-flex items-center gap-1 text-xs">
              <span className="shrink-0">{t.seed}</span>
              <Input
                className="w-24"
                controlSize="sm"
                type="number"
                value={seed}
                onChange={(event) => setSeed(Number(event.target.value))}
              />
            </label>
          </>
        ) : null}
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
            id="schema-left-label"
            className="bg-muted/35 border-b px-3 py-2 text-xs font-semibold"
          >
            {leftLabel}
          </div>
          <CodeEditor
            value={leftValue}
            onChange={setLeftValue}
            language={getDataFormatLanguage("json")}
            languageName="json"
            ariaLabelledBy="schema-left-label"
            historyControls={{
              label: t.editHistory,
              undo: t.undo,
              redo: t.redo,
            }}
            className="min-h-[320px] flex-1"
          />
          {mode === "validate" ? (
            <>
              <div
                id="schema-data-label"
                className="bg-muted/35 border-y px-3 py-2 text-xs font-semibold"
              >
                {t.data}
              </div>
              <CodeEditor
                value={dataText}
                onChange={setDataText}
                language={getDataFormatLanguage("json")}
                languageName="json"
                ariaLabelledBy="schema-data-label"
                historyControls={{
                  label: t.editHistory,
                  undo: t.undo,
                  redo: t.redo,
                }}
                className="min-h-[240px] flex-1"
              />
            </>
          ) : null}
        </section>
        <section className="flex min-h-[360px] flex-col">
          <div className="bg-muted/35 flex items-center justify-between border-b px-3 py-1.5 text-xs font-semibold">
            <span id="schema-output-label">{t.output}</span>
            <span className="flex gap-1">
              <Button
                size="sm"
                variant="ghost"
                onClick={() => void copyOutput()}
                disabled={!result}
              >
                <Clipboard />
                {t.copy}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={download}
                disabled={!result}
              >
                <Download />
                {t.download}
              </Button>
            </span>
          </div>
          {result?.valid !== undefined ? (
            <div
              className={
                result.valid
                  ? "border-b px-3 py-2 text-xs text-emerald-600"
                  : "text-destructive border-b px-3 py-2 text-xs"
              }
            >
              <CheckCircle2 className="mr-1 inline size-4" />
              {result.valid ? t.valid : t.invalid}
            </div>
          ) : null}
          <CodeEditor
            value={result?.text ?? ""}
            readOnly
            language={getDataFormatLanguage("json")}
            languageName="json"
            ariaLabelledBy="schema-output-label"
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
