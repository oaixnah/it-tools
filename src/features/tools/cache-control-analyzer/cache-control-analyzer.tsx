"use client";

import { Clipboard, Download, Eraser, Play, TriangleAlert } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { useToolExecutionHistory } from "@/components/layout/tool-history-provider";
import {
  useToolPresetAdapter,
  useToolTextOutput,
} from "@/components/layout/tool-workspace-provider";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { WorkspaceCodeEditor as CodeEditor } from "@/features/tools/workspace-fields";
import type { Locale } from "@/lib/i18n/config";
import { analyzeCacheControl } from "@/lib/tools/cache-control/transform";
import type {
  CacheControlAnalysis,
  CacheControlContext,
} from "@/lib/tools/cache-control/types";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { getCodeLanguage } from "../data-format/editor-language";
import { getEditorHistoryControls } from "../editor-history";
import { copyText, downloadText } from "../text/text-tool-shared";

interface WorkbenchState {
  context: CacheControlContext;
  headers: string;
}

const responseSample = [
  "Date: Wed, 21 Oct 2015 07:28:00 GMT",
  "Cache-Control: private, max-age=300, must-revalidate",
].join("\r\n");

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    context: zh ? "消息语境" : "Message context",
    request: zh ? "请求策略" : "Request policy",
    response: zh ? "响应策略" : "Response policy",
    headers: zh
      ? "包含 Cache-Control 的 HTTP 字段"
      : "HTTP fields containing Cache-Control",
    placeholder: zh
      ? "Cache-Control: private, max-age=300"
      : "Cache-Control: private, max-age=300",
    analyze: zh ? "分析" : "Analyze",
    sample: zh ? "载入示例" : "Load sample",
    clear: zh ? "清空" : "Clear",
    input: zh ? "策略输入" : "Policy input",
    result: zh ? "缓存结论" : "Cache conclusions",
    privateCache: zh ? "私有缓存" : "Private cache",
    sharedCache: zh ? "共享缓存" : "Shared cache",
    store: zh ? "允许存储" : "Storage allowed",
    reuse: zh ? "无需验证即可复用" : "Reusable without validation",
    freshness: zh ? "显式新鲜期" : "Explicit freshness",
    seconds: zh ? "秒" : "seconds",
    yes: zh ? "是" : "Yes",
    no: zh ? "否" : "No",
    none: zh ? "无" : "None",
    directives: zh ? "指令" : "Directives",
    warnings: zh ? "警告" : "Warnings",
    noWarnings: zh ? "未发现指令警告。" : "No directive warnings found.",
    empty: zh
      ? "输入 Cache-Control 字段并运行后，将在这里显示私有与共享缓存结论。"
      : "Enter Cache-Control fields and run the analyzer to compare private and shared caches.",
    notice: zh
      ? "依据 RFC 9111 解释显式策略；不模拟启发式新鲜期、CDN 扩展、网络重新验证或具体浏览器缓存。"
      : "Interprets explicit RFC 9111 policy without simulating heuristic freshness, CDN extensions, network revalidation, or a specific browser cache.",
    copyReport: zh ? "复制报告" : "Copy report",
    downloadReport: zh ? "下载报告" : "Download report",
    downloaded: zh ? "已开始下载" : "Download started",
    copyFailed: zh ? "复制失败" : "Copy failed",
  };
}

function isState(value: unknown): value is WorkbenchState {
  if (!value || typeof value !== "object") return false;
  const state = value as Partial<WorkbenchState>;
  return (
    (state.context === "request" || state.context === "response") &&
    typeof state.headers === "string"
  );
}

function DecisionCard({
  label,
  decision,
  copy,
}: {
  label: string;
  decision: CacheControlAnalysis["privateCache"];
  copy: ReturnType<typeof copyFor>;
}) {
  return (
    <div className="rounded-md border p-3 text-xs">
      <h3 className="mb-2 font-semibold">{label}</h3>
      <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1">
        <dt>{copy.store}</dt>
        <dd className="font-semibold">{decision.store ? copy.yes : copy.no}</dd>
        <dt>{copy.reuse}</dt>
        <dd className="font-semibold">
          {decision.reuseWithoutValidation ? copy.yes : copy.no}
        </dd>
        <dt>{copy.freshness}</dt>
        <dd className="font-mono">
          {decision.freshnessSeconds
            ? `${decision.freshnessSeconds} ${copy.seconds}`
            : copy.none}
        </dd>
      </dl>
      <ul className="text-muted-foreground mt-2 list-inside list-disc">
        {decision.reasons.map((reason) => (
          <li key={reason}>{reason}</li>
        ))}
      </ul>
    </div>
  );
}

export function CacheControlAnalyzer({ locale }: { locale: Locale }) {
  const copy = copyFor(locale);
  const [state, setState] = React.useState<WorkbenchState>({
    context: "response",
    headers: "",
  });
  const [analysis, setAnalysis] = React.useState<CacheControlAnalysis | null>(
    null,
  );
  const [error, setError] = React.useState<string | null>(null);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  useToolTextOutput(analysis?.report ?? "");

  useToolPresetAdapter({
    kind: "cache-control-analyzer",
    version: 1,
    capture: () => ({ context: state.context }),
    apply: (value) => {
      if (
        !value ||
        typeof value !== "object" ||
        !["request", "response"].includes(
          String((value as { context?: unknown }).context),
        )
      )
        return false;
      setState({
        context: (value as { context: CacheControlContext }).context,
        headers: "",
      });
      setAnalysis(null);
      setError(null);
      return true;
    },
  });

  const execute = React.useCallback(
    (next: WorkbenchState) => analyzeCacheControl(next),
    [],
  );
  React.useEffect(
    () =>
      registerRestore({
        kind: "cache-control-analyzer",
        hasContent: () => Boolean(state.headers || analysis),
        restore: (snapshot: ToolHistorySnapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "cache-control-analyzer" ||
            !isState(snapshot.state)
          )
            return;
          const result = execute(snapshot.state);
          setState(snapshot.state);
          setAnalysis(result.ok ? result.value : null);
          setError(result.ok ? null : result.error.message);
        },
      }),
    [analysis, execute, registerRestore, state],
  );

  function update(next: Partial<WorkbenchState>) {
    setState((current) => ({ ...current, ...next }));
    setAnalysis(null);
    setError(null);
  }

  function run() {
    const startedAt = Date.now();
    const result = execute(state);
    if (!result.ok) {
      setAnalysis(null);
      setError(
        locale === "zh"
          ? result.error.code === "EMPTY_INPUT"
            ? "请输入至少一个 Cache-Control 字段。"
            : "Cache-Control 输入无效；请检查字段和指令语法。"
          : result.error.message,
      );
      return;
    }
    setAnalysis(result.value);
    setError(null);
    void recordSuccess({
      action: "analyze",
      startedAt,
      input: state,
      output: result.value,
      detail: `${result.value.directives.length} directives · ${result.value.warnings.length} warnings`,
      snapshot: {
        version: 1,
        kind: "cache-control-analyzer",
        state,
      },
    });
  }

  async function copyReport() {
    if (!analysis) return;
    try {
      await copyText(analysis.report, locale);
    } catch {
      toast.error(copy.copyFailed);
    }
  }

  function downloadReport() {
    if (!analysis) return;
    downloadText(analysis.report, "cache-control-analysis.txt");
    toast.success(copy.downloaded);
  }

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-muted/20 flex flex-wrap items-end gap-3 border-b p-3">
        <label className="flex min-w-52 flex-col gap-1">
          <span className="text-xs font-medium">{copy.context}</span>
          <Select
            value={state.context}
            onValueChange={(value) =>
              update({ context: value as CacheControlContext })
            }
          >
            <SelectTrigger aria-label={copy.context} controlSize="sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="request">{copy.request}</SelectItem>
              <SelectItem value="response">{copy.response}</SelectItem>
            </SelectContent>
          </Select>
        </label>
        <div className="flex gap-2">
          <Button
            type="button"
            size="sm"
            disabled={!state.headers.trim()}
            onClick={run}
          >
            <Play />
            {copy.analyze}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => update({ headers: responseSample })}
          >
            {copy.sample}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => update({ headers: "" })}
          >
            <Eraser />
            {copy.clear}
          </Button>
        </div>
      </div>
      <p className="flex items-start gap-2 border-b px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
        <TriangleAlert className="mt-0.5 size-4 shrink-0" />
        {copy.notice}
      </p>
      <div className="grid flex-1 lg:grid-cols-2 lg:divide-x">
        <section className="flex min-h-96 flex-col gap-3 p-3">
          <h2 className="text-xs font-semibold">{copy.input}</h2>
          <div className="flex flex-1 flex-col gap-2">
            <span
              id="cache-control-headers-label"
              className="text-xs font-medium"
            >
              {copy.headers}
            </span>
            <CodeEditor
              ariaLabelledBy="cache-control-headers-label"
              value={state.headers}
              placeholder={copy.placeholder}
              language={getCodeLanguage("plain-text")}
              languageName="plain-text"
              className="min-h-72 flex-1 text-xs"
              historyControls={getEditorHistoryControls(locale)}
              onChange={(headers) => update({ headers })}
            />
          </div>
          {error ? (
            <p
              role="alert"
              className="border-destructive/40 bg-destructive/5 text-destructive rounded-md border p-3 text-xs"
            >
              {error}
            </p>
          ) : null}
        </section>
        <section className="flex min-h-96 flex-col gap-4 p-3">
          <h2 className="text-xs font-semibold">{copy.result}</h2>
          {analysis ? (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <DecisionCard
                  label={copy.privateCache}
                  decision={analysis.privateCache}
                  copy={copy}
                />
                <DecisionCard
                  label={copy.sharedCache}
                  decision={analysis.sharedCache}
                  copy={copy}
                />
              </div>
              <div>
                <h3 className="mb-2 text-xs font-semibold">
                  {copy.directives}
                </h3>
                <div className="flex flex-wrap gap-2">
                  {analysis.directives.map((directive, index) => (
                    <code
                      key={`${directive.name}-${index}`}
                      className="bg-muted rounded border px-2 py-1 text-xs"
                    >
                      {directive.name}
                      {directive.value === null ? "" : `=${directive.value}`}
                    </code>
                  ))}
                </div>
              </div>
              <div>
                <h3 className="mb-2 text-xs font-semibold">{copy.warnings}</h3>
                {analysis.warnings.length ? (
                  <ul className="space-y-1 text-xs">
                    {analysis.warnings.map((item, index) => (
                      <li
                        key={`${item.code}-${index}`}
                        className="rounded border px-3 py-2"
                      >
                        <code>{item.code}</code>: {item.message}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-muted-foreground text-xs">
                    {copy.noWarnings}
                  </p>
                )}
              </div>
              <div className="mt-auto flex flex-wrap gap-2 border-t pt-3">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void copyReport()}
                >
                  <Clipboard />
                  {copy.copyReport}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={downloadReport}
                >
                  <Download />
                  {copy.downloadReport}
                </Button>
              </div>
            </>
          ) : (
            <p className="text-muted-foreground text-sm">{copy.empty}</p>
          )}
        </section>
      </div>
    </div>
  );
}
