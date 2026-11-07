"use client";

import {
  Clipboard,
  Download,
  Eraser,
  Eye,
  EyeOff,
  Play,
  ShieldAlert,
} from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { useToolExecutionHistory } from "@/components/layout/tool-history-provider";
import { useToolTextOutput } from "@/components/layout/tool-workspace-provider";
import { Button } from "@/components/ui/button";
import {
  WorkspaceCodeEditor as CodeEditor,
  WorkspaceInput,
} from "@/features/tools/workspace-fields";
import type { Locale } from "@/lib/i18n/config";
import { analyzeHttpHeaders } from "@/lib/tools/http-header/transform";
import type { HttpHeaderAnalysis } from "@/lib/tools/http-header/types";
import { maximumHttpInputBytes } from "@/lib/tools/http/transform";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { getCodeLanguage } from "../data-format/editor-language";
import { getEditorHistoryControls } from "../editor-history";
import { copyText, downloadText } from "../text/text-tool-shared";

interface AnalyzerState {
  headers: string;
  requestUrl: string;
}

const sampleHeaders = [
  "HTTP/1.1 200 OK",
  "Content-Type: application/json",
  "Cache-Control: private, max-age=60",
  "Set-Cookie: session=secret; Path=/; Secure; HttpOnly; SameSite=Lax",
].join("\r\n");

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    headers: zh ? "HTTP 字段段" : "HTTP field section",
    requestUrl: zh ? "请求 URL（可选）" : "Request URL (optional)",
    requestUrlPlaceholder: "https://api.example.com/path",
    placeholder: zh
      ? "粘贴请求或响应起始行与字段；不包含消息体"
      : "Paste a request or response start line and fields; omit the body",
    analyze: zh ? "分析" : "Analyze",
    clear: zh ? "清空" : "Clear",
    sample: zh ? "载入示例" : "Load sample",
    input: zh ? "输入" : "Input",
    result: zh ? "分析结果" : "Analysis result",
    fields: zh ? "字段" : "Fields",
    cookies: zh ? "Cookie" : "Cookies",
    warnings: zh ? "警告" : "Warnings",
    noWarnings: zh
      ? "未发现结构或 Cookie 警告。"
      : "No structural or cookie warnings found.",
    empty: zh
      ? "输入 HTTP 字段并运行后，将在这里显示结构、Cookie 与脱敏报告。"
      : "Enter HTTP fields and run the analyzer to see structure, cookies, and a redacted report.",
    notice: zh
      ? "全部分析在浏览器本地完成。Authorization、Cookie 和 Set-Cookie 在报告中始终脱敏；临时揭示只影响当前界面。"
      : "All analysis stays in this browser. Authorization, Cookie, and Set-Cookie are always redacted in reports; temporary reveal only affects this view.",
    hidden: zh ? "已隐藏" : "hidden",
    reveal: zh ? "揭示敏感值" : "Reveal sensitive value",
    hide: zh ? "隐藏敏感值" : "Hide sensitive value",
    copyReport: zh ? "复制脱敏报告" : "Copy redacted report",
    downloadReport: zh ? "下载脱敏报告" : "Download redacted report",
    downloaded: zh ? "已开始下载" : "Download started",
    copyFailed: zh ? "复制失败" : "Copy failed",
    invalid: zh ? "HTTP 输入无效。" : "Invalid HTTP input.",
    tooLarge: zh
      ? `输入最多 ${maximumHttpInputBytes / 1024} KiB。`
      : `Input is limited to ${maximumHttpInputBytes / 1024} KiB.`,
  };
}

function isState(value: unknown): value is AnalyzerState {
  if (!value || typeof value !== "object") return false;
  const state = value as Partial<AnalyzerState>;
  return (
    typeof state.headers === "string" && typeof state.requestUrl === "string"
  );
}

function localizeError(
  code: string,
  message: string,
  locale: Locale,
  tooLarge: string,
) {
  if (locale === "en") return message;
  if (code === "EMPTY_INPUT") return "请输入至少一个 HTTP 字段。";
  if (code === "LIMIT_EXCEEDED") return tooLarge;
  if (message.includes("URL")) return "请求 URL 必须是绝对 HTTP 或 HTTPS URL。";
  if (message.includes("folded")) return "不接受已废弃的 HTTP 折行字段。";
  return "HTTP 字段格式无效；请检查字段名、冒号和控制字符。";
}

export function HttpHeaderAnalyzer({ locale }: { locale: Locale }) {
  const copy = copyFor(locale);
  const [state, setState] = React.useState<AnalyzerState>({
    headers: "",
    requestUrl: "",
  });
  const [analysis, setAnalysis] = React.useState<HttpHeaderAnalysis | null>(
    null,
  );
  const [error, setError] = React.useState<string | null>(null);
  const [revealed, setRevealed] = React.useState<Set<number>>(new Set());
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  useToolTextOutput(analysis?.report ?? "");

  const execute = React.useCallback(
    (next: AnalyzerState) =>
      analyzeHttpHeaders({
        headers: next.headers,
        requestUrl: next.requestUrl || undefined,
      }),
    [],
  );

  React.useEffect(
    () =>
      registerRestore({
        kind: "http-header-analyzer",
        hasContent: () =>
          Boolean(state.headers || state.requestUrl || analysis),
        restore: (snapshot: ToolHistorySnapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "http-header-analyzer" ||
            !isState(snapshot.state)
          )
            return;
          const result = execute(snapshot.state);
          setState(snapshot.state);
          setAnalysis(result.ok ? result.value : null);
          setError(
            result.ok
              ? null
              : localizeError(
                  result.error.code,
                  result.error.message,
                  locale,
                  copy.tooLarge,
                ),
          );
          setRevealed(new Set());
        },
      }),
    [analysis, copy.tooLarge, execute, locale, registerRestore, state],
  );

  function update(key: keyof AnalyzerState, value: string) {
    setState((current) => ({ ...current, [key]: value }));
    setAnalysis(null);
    setError(null);
    setRevealed(new Set());
  }

  function run() {
    const startedAt = Date.now();
    const result = execute(state);
    if (!result.ok) {
      setAnalysis(null);
      setError(
        localizeError(
          result.error.code,
          result.error.message,
          locale,
          copy.tooLarge,
        ),
      );
      return;
    }
    setAnalysis(result.value);
    setError(null);
    setRevealed(new Set());
    void recordSuccess({
      action: "analyze",
      startedAt,
      input: state,
      output: {
        fields: result.value.section.fields.length,
        cookies: result.value.cookies.length,
        warnings: result.value.warnings.length,
      },
      detail: `${result.value.section.fields.length} fields · ${result.value.warnings.length} warnings`,
      snapshot: {
        version: 1,
        kind: "http-header-analyzer",
        state,
      },
    });
  }

  function clear() {
    setState({ headers: "", requestUrl: "" });
    setAnalysis(null);
    setError(null);
    setRevealed(new Set());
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
    downloadText(analysis.report, "http-header-analysis.txt");
    toast.success(copy.downloaded);
  }

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-muted/20 flex flex-wrap gap-2 border-b p-3">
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
          onClick={() => update("headers", sampleHeaders)}
        >
          {copy.sample}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={clear}>
          <Eraser />
          {copy.clear}
        </Button>
      </div>
      <p className="flex items-start gap-2 border-b px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
        <ShieldAlert className="mt-0.5 size-4 shrink-0" />
        {copy.notice}
      </p>

      <div className="grid flex-1 lg:grid-cols-2 lg:divide-x">
        <section className="flex min-h-96 flex-col gap-3 p-3">
          <h2 className="text-xs font-semibold">{copy.input}</h2>
          <div className="flex flex-col gap-2">
            <span
              id="http-header-analyzer-headers-label"
              className="text-xs font-medium"
            >
              {copy.headers}
            </span>
            <CodeEditor
              ariaLabelledBy="http-header-analyzer-headers-label"
              value={state.headers}
              placeholder={copy.placeholder}
              language={getCodeLanguage("plain-text")}
              languageName="plain-text"
              className="min-h-64 flex-1 text-xs"
              historyControls={getEditorHistoryControls(locale)}
              onChange={(headers) => update("headers", headers)}
            />
          </div>
          <label className="flex flex-col gap-2">
            <span className="text-xs font-medium">{copy.requestUrl}</span>
            <WorkspaceInput
              aria-label={copy.requestUrl}
              value={state.requestUrl}
              placeholder={copy.requestUrlPlaceholder}
              className="font-mono text-xs"
              onChange={(event) => update("requestUrl", event.target.value)}
            />
          </label>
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
              <div>
                <h3 className="mb-2 text-xs font-semibold">{copy.fields}</h3>
                <div className="divide-y rounded-md border font-mono text-xs">
                  {analysis.section.fields.map((field, index) => {
                    const sensitive = [
                      "authorization",
                      "proxy-authorization",
                      "cookie",
                      "set-cookie",
                    ].includes(field.lowerName);
                    const visible = !sensitive || revealed.has(index);
                    return (
                      <div
                        key={`${field.line}-${field.name}`}
                        className="flex items-center gap-2 px-3 py-2"
                      >
                        <span className="font-semibold">{field.name}:</span>
                        <span className="min-w-0 flex-1 break-all">
                          {visible ? field.value : `[${copy.hidden}]`}
                        </span>
                        {sensitive ? (
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            aria-label={visible ? copy.hide : copy.reveal}
                            onClick={() =>
                              setRevealed((current) => {
                                const next = new Set(current);
                                if (next.has(index)) next.delete(index);
                                else next.add(index);
                                return next;
                              })
                            }
                          >
                            {visible ? <EyeOff /> : <Eye />}
                          </Button>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </div>
              <div>
                <h3 className="mb-2 text-xs font-semibold">
                  {copy.cookies} ({analysis.cookies.length})
                </h3>
                <ul className="space-y-1 text-xs">
                  {analysis.cookies.map((cookie, index) => (
                    <li
                      key={`${cookie.source}-${cookie.name}-${index}`}
                      className="rounded-md border px-3 py-2"
                    >
                      <span className="font-mono font-semibold">
                        {cookie.name || "(invalid)"}
                      </span>
                      <span className="text-muted-foreground">
                        {" "}
                        · {cookie.source} ·{" "}
                        {cookie.attributes
                          .map((item) => item.name)
                          .join(", ") || "no attributes"}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="mb-2 text-xs font-semibold">{copy.warnings}</h3>
                {analysis.warnings.length ? (
                  <ul className="space-y-1 text-xs">
                    {analysis.warnings.map((item, index) => (
                      <li
                        key={`${item.code}-${index}`}
                        className="rounded-md border px-3 py-2"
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
