"use client";

import {
  Check,
  Clipboard,
  Download,
  Eraser,
  Play,
  ShieldCheck,
  X,
} from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { useToolExecutionHistory } from "@/components/layout/tool-history-provider";
import { useToolTextOutput } from "@/components/layout/tool-workspace-provider";
import { Button } from "@/components/ui/button";
import { WorkspaceInput } from "@/features/tools/workspace-fields";
import type { Locale } from "@/lib/i18n/config";
import {
  inspectAndCompareUrls,
  maximumRequestUrlBytes,
} from "@/lib/tools/request-foundations/transform";
import type {
  HttpUrlInspection,
  UrlInspectionResult,
} from "@/lib/tools/request-foundations/types";
import type { ToolError } from "@/lib/tools/types";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { copyText, downloadText } from "../text/text-tool-shared";

interface UrlInspectorState {
  primaryUrl: string;
  comparisonUrl: string;
}

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    inspect: zh ? "检查 URL" : "Inspect URLs",
    sample: zh ? "载入比较示例" : "Load comparison sample",
    clear: zh ? "清空" : "Clear",
    primaryUrl: zh ? "主 URL" : "Primary URL",
    comparisonUrl: zh ? "比较 URL（可选）" : "Comparison URL (optional)",
    primaryPlaceholder: zh
      ? "例如 https://example.com/path?q=1#section"
      : "For example, https://example.com/path?q=1#section",
    comparisonPlaceholder: zh
      ? "例如 https://example.com/path?q=1#other"
      : "For example, https://example.com/path?q=1#other",
    privacy: zh
      ? "URL 只在当前浏览器中解析和比较，不会被访问、发送或用于 DNS 查询。输入按机密数据处理，仅可在当前会话恢复。"
      : "URLs are parsed and compared only in this browser. They are never visited, sent, or used for DNS lookups. Input is treated as secret and can be restored only in this session.",
    results: zh ? "检查结果" : "Inspection results",
    empty: zh
      ? "输入一个绝对 HTTP(S) URL，然后运行检查。"
      : "Enter an absolute HTTP(S) URL, then run the inspection.",
    primary: zh ? "主 URL" : "Primary URL",
    comparison: zh ? "比较 URL" : "Comparison URL",
    comparisonResults: zh ? "比较结论" : "Comparison results",
    serialized: zh ? "WHATWG 规范 URL" : "WHATWG serialized URL",
    protocol: zh ? "协议" : "Protocol",
    origin: zh ? "Origin" : "Origin",
    hostname: zh ? "主机名" : "Hostname",
    host: zh ? "主机与端口" : "Host and port",
    port: zh ? "端口" : "Port",
    defaultPort: zh ? "默认" : "default",
    pathname: zh ? "路径" : "Pathname",
    search: zh ? "查询字符串" : "Search",
    none: zh ? "无" : "none",
    query: zh ? "有序查询参数" : "Ordered query parameters",
    hash: zh ? "Hash" : "Hash",
    fragment: zh ? "Fragment" : "Fragment",
    requestTarget: zh ? "HTTP request-target" : "HTTP request-target",
    sameCanonical: zh ? "规范 URL 相同" : "Same canonical URL",
    sameResource: zh
      ? "忽略 fragment 后资源相同"
      : "Same resource without fragment",
    sameOrigin: zh ? "Origin 相同" : "Same origin",
    yes: zh ? "是" : "Yes",
    no: zh ? "否" : "No",
    copyValue: zh ? "复制值" : "Copy value",
    copyReport: zh ? "复制完整报告" : "Copy full report",
    downloadReport: zh ? "下载完整报告" : "Download full report",
    downloaded: zh ? "已开始下载" : "Download started",
    copyFailed: zh ? "复制失败" : "Copy failed",
    emptyInput: zh
      ? "请输入一个绝对 HTTP 或 HTTPS URL。"
      : "Enter an absolute HTTP or HTTPS URL.",
    invalid: zh
      ? "请输入有效的绝对 HTTP 或 HTTPS URL。"
      : "Enter a valid absolute HTTP or HTTPS URL.",
    unsupported: zh
      ? "仅支持不含嵌入式用户名或密码的绝对 HTTP(S) URL。"
      : "Only absolute HTTP(S) URLs without embedded usernames or passwords are supported.",
    tooLarge: zh
      ? `每个 URL 不得超过 ${maximumRequestUrlBytes} 字节。`
      : `Each URL is limited to ${maximumRequestUrlBytes} bytes.`,
  };
}

function isState(value: unknown): value is UrlInspectorState {
  if (!value || typeof value !== "object") return false;
  const state = value as Partial<UrlInspectorState>;
  return (
    typeof state.primaryUrl === "string" &&
    typeof state.comparisonUrl === "string"
  );
}

function localizedError(error: ToolError, locale: Locale) {
  const copy = copyFor(locale);
  const prefix =
    error.path === "comparisonUrl"
      ? `${copy.comparison}${locale === "zh" ? "：" : ": "}`
      : `${copy.primary}${locale === "zh" ? "：" : ": "}`;
  if (error.code === "EMPTY_INPUT") return `${prefix}${copy.emptyInput}`;
  if (error.code === "LIMIT_EXCEEDED") return `${prefix}${copy.tooLarge}`;
  if (error.code === "UNSUPPORTED_VALUE") return `${prefix}${copy.unsupported}`;
  return `${prefix}${copy.invalid}`;
}

function inspectionRows(
  inspection: HttpUrlInspection,
  copy: ReturnType<typeof copyFor>,
) {
  return [
    [copy.serialized, inspection.serialized],
    [copy.protocol, inspection.protocol],
    [copy.origin, inspection.origin],
    [copy.hostname, inspection.hostname],
    [copy.host, inspection.host],
    [copy.port, inspection.port || copy.defaultPort],
    [copy.pathname, inspection.pathname],
    [copy.search, inspection.search || copy.none],
    [copy.hash, inspection.hash || copy.none],
    [copy.fragment, inspection.fragment || copy.none],
    [copy.requestTarget, inspection.requestTarget],
  ];
}

function InspectionSection({
  title,
  inspection,
  copy,
  onCopy,
}: {
  title: string;
  inspection: HttpUrlInspection;
  copy: ReturnType<typeof copyFor>;
  onCopy: (value: string) => void;
}) {
  return (
    <section className="space-y-3" aria-label={`${title} ${copy.results}`}>
      <h3 className="text-sm font-semibold">{title}</h3>
      <dl className="divide-y rounded-md border">
        {inspectionRows(inspection, copy).map(([label, value]) => (
          <div
            key={label}
            className="grid min-w-0 gap-1 p-3 sm:grid-cols-[11rem_minmax(0,1fr)] sm:items-center"
          >
            <dt className="text-muted-foreground text-xs">{label}</dt>
            <dd className="flex min-w-0 items-center justify-between gap-2">
              <span className="min-w-0 font-mono text-sm break-all">
                {value}
              </span>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="size-7 shrink-0"
                aria-label={`${copy.copyValue}: ${title} ${label}`}
                onClick={() => onCopy(value)}
              >
                <Clipboard />
              </Button>
            </dd>
          </div>
        ))}
      </dl>
      <div className="rounded-md border p-3">
        <h4 className="text-muted-foreground text-xs">{copy.query}</h4>
        {inspection.query.length ? (
          <ol className="mt-2 space-y-1 text-sm">
            {inspection.query.map((item, index) => (
              <li
                key={`${index}-${item.name}`}
                className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] gap-2 font-mono"
              >
                <span>{index + 1}.</span>
                <span className="break-all">
                  {JSON.stringify(item.name)} = {JSON.stringify(item.value)}
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-muted-foreground mt-2 text-sm">{copy.none}</p>
        )}
      </div>
    </section>
  );
}

export function UrlInspector({ locale }: { locale: Locale }) {
  const copy = copyFor(locale);
  const [primaryUrl, setPrimaryUrl] = React.useState("");
  const [comparisonUrl, setComparisonUrl] = React.useState("");
  const [result, setResult] = React.useState<UrlInspectionResult | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  useToolTextOutput(result?.report ?? "");

  const execute = React.useCallback(
    (state: UrlInspectorState) =>
      inspectAndCompareUrls({
        primaryUrl: state.primaryUrl,
        comparisonUrl: state.comparisonUrl,
      }),
    [],
  );

  React.useEffect(
    () =>
      registerRestore({
        kind: "url-inspector",
        hasContent: () => Boolean(primaryUrl || comparisonUrl || result),
        restore: (snapshot: ToolHistorySnapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "url-inspector" ||
            !isState(snapshot.state)
          )
            return;
          const next = execute(snapshot.state);
          setPrimaryUrl(snapshot.state.primaryUrl);
          setComparisonUrl(snapshot.state.comparisonUrl);
          setResult(next.ok ? next.value : null);
          setError(next.ok ? null : localizedError(next.error, locale));
        },
      }),
    [comparisonUrl, execute, locale, primaryUrl, registerRestore, result],
  );

  function clearResult() {
    setResult(null);
    setError(null);
  }

  function run() {
    const startedAt = Date.now();
    const state = { primaryUrl, comparisonUrl };
    const next = execute(state);
    if (!next.ok) {
      setResult(null);
      setError(localizedError(next.error, locale));
      return;
    }
    setResult(next.value);
    setError(null);
    void recordSuccess({
      action: "url-inspect",
      startedAt,
      input: state,
      output: {
        serialized: next.value.primary.serialized,
        matches: next.value.matches,
      },
      detail: next.value.comparison
        ? `${next.value.primary.origin} · ${next.value.comparison.origin}`
        : next.value.primary.serialized,
      snapshot: {
        version: 1,
        kind: "url-inspector",
        state,
      },
    });
  }

  function clear() {
    setPrimaryUrl("");
    setComparisonUrl("");
    clearResult();
  }

  async function copyValue(value: string) {
    try {
      await copyText(value, locale);
    } catch {
      toast.error(copy.copyFailed);
    }
  }

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-muted/20 flex flex-wrap gap-2 border-b p-3">
        <Button
          type="button"
          size="sm"
          disabled={!primaryUrl.trim()}
          onClick={run}
        >
          <Play />
          {copy.inspect}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => {
            setPrimaryUrl("https://example.com/docs?q=one&q=two#overview");
            setComparisonUrl(
              "HTTPS://EXAMPLE.COM:443/docs?q=one&q=two#details",
            );
            clearResult();
          }}
        >
          {copy.sample}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={clear}>
          <Eraser />
          {copy.clear}
        </Button>
      </div>

      <p className="flex items-start gap-2 border-b px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" />
        {copy.privacy}
      </p>

      <div className="grid flex-1 lg:grid-cols-2 lg:divide-x">
        <section className="flex min-h-72 flex-col gap-4 p-3">
          <label className="flex flex-col gap-2">
            <span className="text-xs font-semibold">{copy.primaryUrl}</span>
            <WorkspaceInput
              aria-label={copy.primaryUrl}
              value={primaryUrl}
              onChange={(event) => {
                setPrimaryUrl(event.target.value);
                clearResult();
              }}
              placeholder={copy.primaryPlaceholder}
              spellCheck={false}
              autoCapitalize="none"
              autoCorrect="off"
              className="font-mono"
              onKeyDown={(event) => {
                if (event.key === "Enter" && primaryUrl.trim()) run();
              }}
            />
          </label>
          <label className="flex flex-col gap-2">
            <span className="text-xs font-semibold">{copy.comparisonUrl}</span>
            <WorkspaceInput
              aria-label={copy.comparisonUrl}
              value={comparisonUrl}
              onChange={(event) => {
                setComparisonUrl(event.target.value);
                clearResult();
              }}
              placeholder={copy.comparisonPlaceholder}
              spellCheck={false}
              autoCapitalize="none"
              autoCorrect="off"
              className="font-mono"
              onKeyDown={(event) => {
                if (event.key === "Enter" && primaryUrl.trim()) run();
              }}
            />
          </label>
          {error ? (
            <p role="alert" className="text-sm text-red-600 dark:text-red-400">
              {error}
            </p>
          ) : null}
        </section>

        <section className="flex min-h-96 min-w-0 flex-col gap-4 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-semibold">{copy.results}</h2>
            {result ? (
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => copyValue(result.report)}
                >
                  <Clipboard />
                  {copy.copyReport}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    downloadText(result.report, "url-inspection-report.txt");
                    toast.success(copy.downloaded);
                  }}
                >
                  <Download />
                  {copy.downloadReport}
                </Button>
              </div>
            ) : null}
          </div>

          {result ? (
            <div className="space-y-5">
              <InspectionSection
                title={copy.primary}
                inspection={result.primary}
                copy={copy}
                onCopy={copyValue}
              />
              {result.comparison && result.matches ? (
                <>
                  <InspectionSection
                    title={copy.comparison}
                    inspection={result.comparison}
                    copy={copy}
                    onCopy={copyValue}
                  />
                  <section
                    className="space-y-2 rounded-md border p-3"
                    aria-label={copy.comparisonResults}
                  >
                    <h3 className="text-sm font-semibold">
                      {copy.comparisonResults}
                    </h3>
                    {[
                      [copy.sameCanonical, result.matches.sameCanonicalUrl],
                      [copy.sameResource, result.matches.sameResource],
                      [copy.sameOrigin, result.matches.sameOrigin],
                    ].map(([label, matches]) => (
                      <div
                        key={String(label)}
                        className="flex items-center justify-between gap-3 text-sm"
                      >
                        <span>{label}</span>
                        <span className="flex items-center gap-1 font-medium">
                          {matches ? (
                            <Check className="size-4 text-emerald-600" />
                          ) : (
                            <X className="size-4 text-red-600" />
                          )}
                          {matches ? copy.yes : copy.no}
                        </span>
                      </div>
                    ))}
                  </section>
                </>
              ) : null}
            </div>
          ) : (
            <p className="text-muted-foreground text-sm">{copy.empty}</p>
          )}
        </section>
      </div>
    </div>
  );
}
