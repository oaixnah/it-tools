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
import {
  WorkspaceCodeEditor as CodeEditor,
  WorkspaceInput,
} from "@/features/tools/workspace-fields";
import type { Locale } from "@/lib/i18n/config";
import { analyzeCors } from "@/lib/tools/cors/transform";
import type {
  CorsAnalysis,
  CorsAnalysisRequest,
  CorsCredentialsMode,
} from "@/lib/tools/cors/types";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { getCodeLanguage } from "../data-format/editor-language";
import { getEditorHistoryControls } from "../editor-history";
import { copyText, downloadText } from "../text/text-tool-shared";

const sample: CorsAnalysisRequest = {
  requestOrigin: "https://app.example.com",
  targetUrl: "https://api.example.com/resource",
  method: "PUT",
  requestHeaders: "Content-Type: application/json\nX-Request-Id: demo",
  credentials: "include",
  responseHeaders: [
    "Access-Control-Allow-Origin: https://app.example.com",
    "Access-Control-Allow-Credentials: true",
    "Access-Control-Allow-Methods: PUT",
    "Access-Control-Allow-Headers: content-type, x-request-id",
    "Access-Control-Expose-Headers: x-trace-id",
  ].join("\n"),
};

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    requestOrigin: zh ? "请求源" : "Request origin",
    targetUrl: zh ? "目标 URL" : "Target URL",
    method: zh ? "请求方法" : "Request method",
    requestHeaders: zh ? "请求字段（可选）" : "Request fields (optional)",
    credentials: zh ? "凭据模式" : "Credentials mode",
    omit: zh ? "不包含凭据" : "Omit credentials",
    include: zh ? "包含凭据" : "Include credentials",
    responseHeaders: zh ? "响应 CORS 字段" : "Response CORS fields",
    analyze: zh ? "分析" : "Analyze",
    loadSample: zh ? "载入示例" : "Load sample",
    clear: zh ? "清空" : "Clear",
    input: zh ? "请求与响应模型" : "Request and response model",
    result: zh ? "CORS 结论" : "CORS conclusions",
    sameOrigin: zh ? "同源" : "Same origin",
    preflightRequired: zh ? "需要预检" : "Preflight required",
    preflightAllowed: zh ? "预检允许" : "Preflight allowed",
    actualAllowed: zh ? "实际响应允许" : "Actual response allowed",
    readable: zh ? "脚本可读取" : "Readable by script",
    yes: zh ? "是" : "Yes",
    no: zh ? "否" : "No",
    nonSafe: zh ? "非安全列名请求字段" : "Non-safelisted request headers",
    exposed: zh ? "可读取响应字段" : "Exposed response headers",
    reasons: zh ? "原因" : "Reasons",
    warnings: zh ? "警告" : "Warnings",
    none: zh ? "无" : "None",
    empty: zh
      ? "填写请求模型与响应字段后，将在这里显示预检和实际响应判断。"
      : "Enter the request model and response fields to evaluate preflight and actual response access.",
    notice: zh
      ? "依据 Fetch CORS 协议进行本地静态判断；不发送请求，也不模拟重定向、Private Network Access、扩展或代理。"
      : "Performs a local static Fetch CORS evaluation without sending requests or simulating redirects, Private Network Access, extensions, or proxies.",
    copyReport: zh ? "复制报告" : "Copy report",
    downloadReport: zh ? "下载报告" : "Download report",
    downloaded: zh ? "已开始下载" : "Download started",
    copyFailed: zh ? "复制失败" : "Copy failed",
  };
}

function emptyState(): CorsAnalysisRequest {
  return {
    requestOrigin: "",
    targetUrl: "",
    method: "GET",
    requestHeaders: "",
    credentials: "omit",
    responseHeaders: "",
  };
}

function isState(value: unknown): value is CorsAnalysisRequest {
  if (!value || typeof value !== "object") return false;
  const state = value as Partial<CorsAnalysisRequest>;
  return (
    typeof state.requestOrigin === "string" &&
    typeof state.targetUrl === "string" &&
    typeof state.method === "string" &&
    typeof state.requestHeaders === "string" &&
    (state.credentials === "omit" || state.credentials === "include") &&
    typeof state.responseHeaders === "string"
  );
}

function BooleanRow({
  label,
  value,
  yes,
  no,
}: {
  label: string;
  value: boolean;
  yes: string;
  no: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-b py-2 text-xs last:border-b-0">
      <span>{label}</span>
      <span className="text-foreground font-semibold">{value ? yes : no}</span>
    </div>
  );
}

export function CorsAnalyzer({ locale }: { locale: Locale }) {
  const copy = copyFor(locale);
  const [state, setState] = React.useState<CorsAnalysisRequest>(emptyState);
  const [analysis, setAnalysis] = React.useState<CorsAnalysis | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  useToolTextOutput(analysis?.report ?? "");

  useToolPresetAdapter({
    kind: "cors-analyzer",
    version: 1,
    capture: () => ({
      method: state.method,
      credentials: state.credentials,
    }),
    apply: (value) => {
      if (
        !value ||
        typeof value !== "object" ||
        typeof (value as { method?: unknown }).method !== "string" ||
        !["omit", "include"].includes(
          String((value as { credentials?: unknown }).credentials),
        )
      )
        return false;
      setState({
        ...emptyState(),
        method: (value as { method: string }).method,
        credentials: (value as { credentials: CorsCredentialsMode })
          .credentials,
      });
      setAnalysis(null);
      setError(null);
      return true;
    },
  });

  const execute = React.useCallback(
    (next: CorsAnalysisRequest) => analyzeCors(next),
    [],
  );
  React.useEffect(
    () =>
      registerRestore({
        kind: "cors-analyzer",
        hasContent: () =>
          Boolean(
            state.requestOrigin ||
            state.targetUrl ||
            state.requestHeaders ||
            state.responseHeaders ||
            analysis,
          ),
        restore: (snapshot: ToolHistorySnapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "cors-analyzer" ||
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

  function update(next: Partial<CorsAnalysisRequest>) {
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
          ? "CORS 输入无效；请检查请求源、目标 URL、方法和 HTTP 字段。"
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
      detail: `${result.value.preflightRequired ? "preflight" : "direct"} · ${result.value.readable ? "readable" : "blocked"}`,
      snapshot: { version: 1, kind: "cors-analyzer", state },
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
    downloadText(analysis.report, "cors-analysis.txt");
    toast.success(copy.downloaded);
  }

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-muted/20 flex flex-wrap gap-2 border-b p-3">
        <Button
          type="button"
          size="sm"
          disabled={
            !state.requestOrigin || !state.targetUrl || !state.responseHeaders
          }
          onClick={run}
        >
          <Play />
          {copy.analyze}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => update(sample)}
        >
          {copy.loadSample}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => update(emptyState())}
        >
          <Eraser />
          {copy.clear}
        </Button>
      </div>
      <p className="flex items-start gap-2 border-b px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
        <TriangleAlert className="mt-0.5 size-4 shrink-0" />
        {copy.notice}
      </p>
      <div className="grid flex-1 lg:grid-cols-2 lg:divide-x">
        <section className="flex min-h-96 flex-col gap-3 p-3">
          <h2 className="text-xs font-semibold">{copy.input}</h2>
          <div className="flex flex-col gap-1">
            <span
              id="cors-response-headers-label"
              className="text-xs font-medium"
            >
              {copy.responseHeaders}
            </span>
            <CodeEditor
              ariaLabelledBy="cors-response-headers-label"
              value={state.responseHeaders}
              language={getCodeLanguage("plain-text")}
              languageName="plain-text"
              className="min-h-32 text-xs"
              placeholder="Access-Control-Allow-Origin: https://app.example.com"
              historyControls={getEditorHistoryControls(locale)}
              onChange={(responseHeaders) => update({ responseHeaders })}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className="text-xs font-medium">{copy.requestOrigin}</span>
              <WorkspaceInput
                aria-label={copy.requestOrigin}
                value={state.requestOrigin}
                className="font-mono text-xs"
                placeholder="https://app.example.com"
                onChange={(event) =>
                  update({ requestOrigin: event.target.value })
                }
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-medium">{copy.targetUrl}</span>
              <WorkspaceInput
                aria-label={copy.targetUrl}
                value={state.targetUrl}
                className="font-mono text-xs"
                placeholder="https://api.example.com/resource"
                onChange={(event) => update({ targetUrl: event.target.value })}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-medium">{copy.method}</span>
              <WorkspaceInput
                aria-label={copy.method}
                value={state.method}
                className="font-mono text-xs"
                onChange={(event) => update({ method: event.target.value })}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-medium">{copy.credentials}</span>
              <Select
                value={state.credentials}
                onValueChange={(value) =>
                  update({ credentials: value as CorsCredentialsMode })
                }
              >
                <SelectTrigger aria-label={copy.credentials} controlSize="sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="omit">{copy.omit}</SelectItem>
                  <SelectItem value="include">{copy.include}</SelectItem>
                </SelectContent>
              </Select>
            </label>
          </div>
          <div className="flex flex-col gap-1">
            <span
              id="cors-request-headers-label"
              className="text-xs font-medium"
            >
              {copy.requestHeaders}
            </span>
            <CodeEditor
              ariaLabelledBy="cors-request-headers-label"
              value={state.requestHeaders}
              language={getCodeLanguage("plain-text")}
              languageName="plain-text"
              className="min-h-24 text-xs"
              placeholder="Content-Type: application/json"
              historyControls={getEditorHistoryControls(locale)}
              onChange={(requestHeaders) => update({ requestHeaders })}
            />
          </div>
          {error ? (
            <p
              role="alert"
              className="border-destructive/40 bg-destructive/5 text-destructive rounded border p-3 text-xs"
            >
              {error}
            </p>
          ) : null}
        </section>
        <section className="flex min-h-96 flex-col gap-4 p-3">
          <h2 className="text-xs font-semibold">{copy.result}</h2>
          {analysis ? (
            <>
              <div className="rounded-md border px-3">
                <BooleanRow
                  label={copy.sameOrigin}
                  value={analysis.sameOrigin}
                  yes={copy.yes}
                  no={copy.no}
                />
                <BooleanRow
                  label={copy.preflightRequired}
                  value={analysis.preflightRequired}
                  yes={copy.yes}
                  no={copy.no}
                />
                <BooleanRow
                  label={copy.preflightAllowed}
                  value={analysis.preflightAllowed}
                  yes={copy.yes}
                  no={copy.no}
                />
                <BooleanRow
                  label={copy.actualAllowed}
                  value={analysis.actualResponseAllowed}
                  yes={copy.yes}
                  no={copy.no}
                />
                <BooleanRow
                  label={copy.readable}
                  value={analysis.readable}
                  yes={copy.yes}
                  no={copy.no}
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded border p-3 text-xs">
                  <h3 className="mb-2 font-semibold">{copy.nonSafe}</h3>
                  <p className="font-mono">
                    {analysis.nonSafelistedRequestHeaders.join(", ") ||
                      copy.none}
                  </p>
                </div>
                <div className="rounded border p-3 text-xs">
                  <h3 className="mb-2 font-semibold">{copy.exposed}</h3>
                  <p className="font-mono">
                    {analysis.exposedResponseHeaders.join(", ")}
                  </p>
                </div>
              </div>
              <div className="text-xs">
                <h3 className="mb-2 font-semibold">{copy.reasons}</h3>
                <ul className="list-inside list-disc">
                  {analysis.reasons.map((reason) => (
                    <li key={reason}>{reason}</li>
                  ))}
                </ul>
              </div>
              {analysis.warnings.length ? (
                <div className="text-xs">
                  <h3 className="mb-2 font-semibold">{copy.warnings}</h3>
                  <ul className="space-y-1">
                    {analysis.warnings.map((item, index) => (
                      <li
                        key={`${item.code}-${index}`}
                        className="rounded border px-3 py-2"
                      >
                        <code>{item.code}</code>: {item.message}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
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
