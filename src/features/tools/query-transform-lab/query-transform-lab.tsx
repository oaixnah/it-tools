"use client";

import { Clipboard, Download, LoaderCircle, Play, X } from "lucide-react";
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
  ExpressionEngine,
  ExpressionInput,
  ExpressionOutput,
} from "@/lib/tools/expression/types";
import type { ToolExecutor } from "@/lib/tools/types";
import { expressionWorkerExecutor } from "./worker-executor";

const defaults: Record<
  ExpressionEngine,
  { source: string; expression: string }
> = {
  jsonpath: {
    source: '{"items":[{"name":"Ada"},{"name":"Lin"}]}',
    expression: "$.items[*].name",
  },
  jmespath: {
    source: '{"items":[{"name":"Ada"},{"name":"Lin"}]}',
    expression: "items[].name",
  },
  jq: { source: '{"items":[1,2,3]}', expression: ".items | add" },
  xpath: {
    source: '<root xmlns:x="urn:demo"><x:item>Ada</x:item></root>',
    expression: "//x:item/text()",
  },
  xslt: {
    source: "<root><item>Ada</item></root>",
    expression:
      '<?xml version="1.0"?><xsl:stylesheet version="1.0" xmlns:xsl="http://www.w3.org/1999/XSL/Transform"><xsl:output method="xml"/><xsl:template match="/"><names><xsl:copy-of select="root/item"/></names></xsl:template></xsl:stylesheet>',
  },
};

const labels = {
  zh: {
    run: "运行",
    input: "输入",
    expression: "表达式 / 样式表",
    output: "输出",
    namespaces: "命名空间 JSON",
    parameters: "参数 JSON",
    copy: "复制",
    download: "下载",
    cancel: "取消",
    processing: "处理中…",
    editHistory: "编辑历史",
    undo: "撤销",
    redo: "重做",
  },
  en: {
    run: "Run",
    input: "Input",
    expression: "Expression / stylesheet",
    output: "Output",
    namespaces: "Namespace JSON",
    parameters: "Parameter JSON",
    copy: "Copy",
    download: "Download",
    cancel: "Cancel",
    processing: "Processing…",
    editHistory: "Edit history",
    undo: "Undo",
    redo: "Redo",
  },
} as const;

export function QueryTransformLab({
  locale,
  executor = expressionWorkerExecutor,
}: {
  locale: Locale;
  executor?: ToolExecutor<ExpressionInput, ExpressionOutput>;
}) {
  const t = labels[locale];
  const [engine, setEngine] = React.useState<ExpressionEngine>("jsonpath");
  const [source, setSource] = React.useState(defaults.jsonpath.source);
  const [expression, setExpression] = React.useState(
    defaults.jsonpath.expression,
  );
  const [namespaces, setNamespaces] = React.useState('{"x":"urn:demo"}');
  const [parameters, setParameters] = React.useState("{}");
  const [result, setResult] = React.useState<ExpressionOutput | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [processing, setProcessing] = React.useState(false);
  const controller = React.useRef<AbortController | null>(null);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  const language = engine === "xpath" || engine === "xslt" ? "xml" : "json";
  const canRun = Boolean(source.trim() && expression.trim());

  useToolPresetAdapter({
    kind: "query-transform-lab",
    version: 1,
    capture: () => ({ engine }),
    apply: (value) => {
      if (!value || typeof value !== "object") return false;
      const next = (value as Record<string, unknown>).engine;
      if (
        !["jsonpath", "jmespath", "jq", "xpath", "xslt"].includes(String(next))
      )
        return false;
      selectEngine(next as ExpressionEngine);
      return true;
    },
  });

  React.useEffect(
    () =>
      registerRestore({
        kind: "query-transform-lab",
        hasContent: () => Boolean(source || expression || result),
        restore: (snapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "query-transform-lab" ||
            !snapshot.state ||
            typeof snapshot.state !== "object"
          )
            return;
          const state = snapshot.state as Record<string, unknown>;
          if (
            !(
              ["jsonpath", "jmespath", "jq", "xpath", "xslt"] as unknown[]
            ).includes(state.engine)
          )
            return;
          controller.current?.abort();
          setEngine(state.engine as ExpressionEngine);
          setSource(typeof state.source === "string" ? state.source : "");
          setExpression(
            typeof state.expression === "string" ? state.expression : "",
          );
          setNamespaces(
            typeof state.namespaces === "string" ? state.namespaces : "{}",
          );
          setParameters(
            typeof state.parameters === "string" ? state.parameters : "{}",
          );
          setResult((state.result as ExpressionOutput | null) ?? null);
          setError(null);
          setProcessing(false);
        },
      }),
    [expression, registerRestore, result, source],
  );

  function selectEngine(next: ExpressionEngine) {
    setEngine(next);
    setSource(defaults[next].source);
    setExpression(defaults[next].expression);
    setResult(null);
    setError(null);
  }
  async function run() {
    controller.current?.abort();
    const next = new AbortController();
    controller.current = next;
    setProcessing(true);
    setError(null);
    const startedAt = Date.now();
    const input = { engine, source, expression, namespaces, parameters };
    const execution = await executor.execute(input, { signal: next.signal });
    if (controller.current !== next) return;
    controller.current = null;
    setProcessing(false);
    if (execution.ok) {
      setResult(execution.value);
      void recordSuccess({
        action: "run",
        startedAt,
        input,
        output: execution.value,
        detail: `${(source.length + expression.length).toLocaleString()} chars · ${engine}`,
        snapshot: {
          version: 1,
          kind: "query-transform-lab",
          state: { ...input, result: execution.value },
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
      <div className="bg-card flex flex-wrap items-center gap-1 border-b p-2">
        {(["jsonpath", "jmespath", "jq", "xpath", "xslt"] as const).map(
          (item) => (
            <Button
              key={item}
              size="sm"
              variant={engine === item ? "default" : "outline"}
              onClick={() => selectEngine(item)}
            >
              {item === "jq" ? "jq" : item.toUpperCase()}
            </Button>
          ),
        )}
        <Button
          size="sm"
          variant="secondary"
          onClick={() => void run()}
          disabled={processing || !canRun}
        >
          {processing ? <LoaderCircle className="animate-spin" /> : <Play />}
          {processing ? t.processing : t.run}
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
        {engine === "xpath" ? (
          <Input
            aria-label={t.namespaces}
            value={namespaces}
            onChange={(event) => setNamespaces(event.target.value)}
            className="ml-auto min-w-56 flex-1 font-mono"
            placeholder={t.namespaces}
          />
        ) : null}
        {engine === "xslt" ? (
          <Input
            aria-label={t.parameters}
            value={parameters}
            onChange={(event) => setParameters(event.target.value)}
            className="ml-auto min-w-56 flex-1 font-mono"
            placeholder={t.parameters}
          />
        ) : null}
      </div>
      <div className="grid flex-1 lg:grid-cols-3 lg:divide-x">
        <section className="flex min-h-[320px] flex-col">
          <div
            id="expression-input-label"
            className="bg-muted/35 border-b px-3 py-2 text-xs font-semibold"
          >
            {t.input}
          </div>
          <CodeEditor
            value={source}
            onChange={setSource}
            language={getDataFormatLanguage(language)}
            languageName={language}
            ariaLabelledBy="expression-input-label"
            historyControls={{
              label: t.editHistory,
              undo: t.undo,
              redo: t.redo,
            }}
            className="min-h-[300px] flex-1"
          />
        </section>
        <section className="flex min-h-[320px] flex-col">
          <div
            id="expression-code-label"
            className="bg-muted/35 border-b px-3 py-2 text-xs font-semibold"
          >
            {t.expression}
          </div>
          <CodeEditor
            value={expression}
            onChange={setExpression}
            language={getDataFormatLanguage(engine === "xslt" ? "xml" : "json")}
            languageName={engine}
            ariaLabelledBy="expression-code-label"
            historyControls={{
              label: t.editHistory,
              undo: t.undo,
              redo: t.redo,
            }}
            className="min-h-[300px] flex-1"
          />
        </section>
        <section className="flex min-h-[320px] flex-col">
          <div className="bg-muted/35 flex items-center justify-between border-b px-3 py-1.5 text-xs font-semibold">
            <span id="expression-output-label">{t.output}</span>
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
            language={getDataFormatLanguage(engine === "xslt" ? "xml" : "json")}
            languageName={engine === "xslt" ? "xml" : "json"}
            ariaLabelledBy="expression-output-label"
            className="min-h-[300px] flex-1"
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
