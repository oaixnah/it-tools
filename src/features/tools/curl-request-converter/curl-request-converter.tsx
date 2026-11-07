"use client";

import { Clipboard, Download, Eraser, Play, ShieldCheck } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { useToolExecutionHistory } from "@/components/layout/tool-history-provider";
import { useToolTextOutput } from "@/components/layout/tool-workspace-provider";
import { Button } from "@/components/ui/button";
import { WorkspaceCodeEditor as CodeEditor } from "@/features/tools/workspace-fields";
import type { Locale } from "@/lib/i18n/config";
import {
  maximumHttpRequestBytes,
  parseCurlRequest,
} from "@/lib/tools/request-foundations/transform";
import type { CurlRequestConversionResult } from "@/lib/tools/request-foundations/types";
import type { ToolError } from "@/lib/tools/types";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { getCodeLanguage } from "../data-format/editor-language";
import { getEditorHistoryControls } from "../editor-history";
import { copyText, downloadText } from "../text/text-tool-shared";

interface CurlConverterState {
  source: string;
}

const initialState = (): CurlConverterState => ({ source: "" });

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    convert: zh ? "转换 cURL" : "Convert cURL",
    sample: zh ? "载入示例" : "Load sample",
    clear: zh ? "清空" : "Clear",
    source: zh ? "cURL 命令" : "cURL command",
    sourcePlaceholder: zh
      ? "粘贴以 curl 开头的受限命令"
      : "Paste a restricted command beginning with curl",
    privacy: zh
      ? "命令只在当前浏览器中解析，不会执行、读取文件、发送请求或访问目标地址。输入按机密数据处理，仅可在当前会话恢复。"
      : "The command is parsed only in this browser. It is never executed, no files are read, no request is sent, and the target URL is never visited. Input is secret and can be restored only in this session.",
    results: zh ? "转换结果" : "Conversion result",
    empty: zh
      ? "粘贴受支持的 cURL 命令，以查看共享请求模型和规范化输出。"
      : "Paste a supported cURL command to inspect the shared request model and normalized output.",
    method: zh ? "HTTP 方法" : "HTTP method",
    finalUrl: zh ? "最终 URL" : "Final URL",
    headers: zh ? "有序 Header" : "Ordered headers",
    noHeaders: zh ? "无" : "None",
    body: zh ? "原始正文" : "Raw body",
    emptyBody: zh ? "（空正文）" : "(empty body)",
    noBody: zh ? "未提供" : "Not provided",
    normalized: zh ? "规范化 cURL" : "Normalized cURL",
    copyCurl: zh ? "复制规范化 cURL" : "Copy normalized cURL",
    downloadCurl: zh ? "下载 .sh 文件" : "Download .sh file",
    downloaded: zh ? "已开始下载" : "Download started",
    copyFailed: zh ? "复制失败" : "Copy failed",
    emptyInput: zh ? "请输入 cURL 命令。" : "Enter a cURL command.",
    tooLarge: zh
      ? `cURL 输入不得超过 ${maximumHttpRequestBytes / 1024} KiB。`
      : `cURL input is limited to ${maximumHttpRequestBytes / 1024} KiB.`,
    unsafe: zh
      ? "命令包含不受支持的选项、文件引用或 shell 语义。"
      : "The command contains an unsupported option, file reference, or shell construct.",
    invalidHeader: zh
      ? "Header 必须包含冒号，名称必须是 HTTP token，值不能包含控制字符。"
      : "Headers require a colon, an HTTP token name, and a value without control characters.",
    invalidMethod: zh
      ? "HTTP 方法必须是非空 token，且只能指定一次。"
      : "The HTTP method must be a non-empty token and can be specified only once.",
    invalidUrl: zh
      ? "请输入一个有效且不含嵌入凭据的绝对 HTTP(S) URL。"
      : "Enter one valid absolute HTTP(S) URL without embedded credentials.",
    invalidSource: zh
      ? "cURL 命令无效；请检查引号、转义和参数值。"
      : "The cURL command is invalid. Check quotes, escapes, and option values.",
  };
}

function isState(value: unknown): value is CurlConverterState {
  return (
    Boolean(value) &&
    typeof value === "object" &&
    typeof (value as Partial<CurlConverterState>).source === "string"
  );
}

function localizedError(error: ToolError, locale: Locale) {
  const copy = copyFor(locale);
  if (error.code === "LIMIT_EXCEEDED") return copy.tooLarge;
  if (error.code === "EMPTY_INPUT" && error.path === "source")
    return copy.emptyInput;
  if (error.path?.startsWith("headers")) return copy.invalidHeader;
  if (error.path === "method") return copy.invalidMethod;
  if (error.path === "url") return copy.invalidUrl;
  if (error.code === "UNSUPPORTED_VALUE") return copy.unsafe;
  return copy.invalidSource;
}

function ResultValue({
  label,
  value,
}: {
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="space-y-1 rounded-md border p-3">
      <h3 className="text-muted-foreground text-xs">{label}</h3>
      <div className="overflow-x-auto font-mono text-sm break-all whitespace-pre-wrap">
        {value}
      </div>
    </div>
  );
}

export function CurlRequestConverter({ locale }: { locale: Locale }) {
  const copy = copyFor(locale);
  const [state, setState] = React.useState<CurlConverterState>(initialState);
  const [result, setResult] =
    React.useState<CurlRequestConversionResult | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  useToolTextOutput(result?.curlText ?? "");

  const execute = React.useCallback(
    (value: CurlConverterState) => parseCurlRequest(value.source),
    [],
  );

  React.useEffect(
    () =>
      registerRestore({
        kind: "curl-request-converter",
        hasContent: () => Boolean(state.source || result),
        restore: (snapshot: ToolHistorySnapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "curl-request-converter" ||
            !isState(snapshot.state)
          )
            return;
          const next = execute(snapshot.state);
          setState(snapshot.state);
          setResult(next.ok ? next.value : null);
          setError(next.ok ? null : localizedError(next.error, locale));
        },
      }),
    [execute, locale, registerRestore, result, state],
  );

  function update(source: string) {
    setState({ source });
    setResult(null);
    setError(null);
  }

  function run() {
    const startedAt = Date.now();
    const next = execute(state);
    if (!next.ok) {
      setResult(null);
      setError(localizedError(next.error, locale));
      return;
    }
    setResult(next.value);
    setError(null);
    void recordSuccess({
      action: "curl-request-convert",
      startedAt,
      input: state,
      output: { requestLine: next.value.request.requestLine },
      detail: next.value.request.requestLine,
      snapshot: {
        version: 1,
        kind: "curl-request-converter",
        state,
      },
    });
  }

  async function copyCurl() {
    if (!result) return;
    try {
      await copyText(result.curlText, locale);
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
          disabled={!state.source.trim()}
          onClick={run}
        >
          <Play />
          {copy.convert}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() =>
            update(`curl \\
  -X POST \\
  -H 'Content-Type: application/json' \\
  -H 'X-Trace-Id: demo-123' \\
  --data-raw '{"name":"example"}' \\
  'https://api.example.com/v1/items?preview='`)
          }
        >
          {copy.sample}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => update("")}
        >
          <Eraser />
          {copy.clear}
        </Button>
      </div>

      <p className="flex items-start gap-2 border-b px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" />
        {copy.privacy}
      </p>

      <div className="grid flex-1 lg:grid-cols-2 lg:divide-x">
        <section className="flex min-h-96 min-w-0 flex-col gap-3 p-3">
          <label className="flex flex-1 flex-col gap-2">
            <span
              id="curl-request-source-label"
              className="text-xs font-semibold"
            >
              {copy.source}
            </span>
            <CodeEditor
              ariaLabelledBy="curl-request-source-label"
              value={state.source}
              placeholder={copy.sourcePlaceholder}
              language={getCodeLanguage("plain-text")}
              languageName="plain-text"
              className="min-h-80 flex-1"
              historyControls={getEditorHistoryControls(locale)}
              onChange={update}
              onKeyDown={(event) => {
                if (
                  (event.ctrlKey || event.metaKey) &&
                  event.key === "Enter" &&
                  state.source.trim()
                ) {
                  event.preventDefault();
                  run();
                }
              }}
            />
          </label>
          {error ? (
            <p role="alert" className="text-sm text-red-600 dark:text-red-400">
              {error}
            </p>
          ) : null}
        </section>

        <section className="flex min-h-96 min-w-0 flex-col gap-3 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-semibold">{copy.results}</h2>
            {result ? (
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={copyCurl}
                >
                  <Clipboard />
                  {copy.copyCurl}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    downloadText(result.curlText, "curl-request.sh");
                    toast.success(copy.downloaded);
                  }}
                >
                  <Download />
                  {copy.downloadCurl}
                </Button>
              </div>
            ) : null}
          </div>

          {result ? (
            <>
              <ResultValue label={copy.method} value={result.model.method} />
              <ResultValue
                label={copy.finalUrl}
                value={result.request.finalUrl}
              />
              <ResultValue
                label={copy.headers}
                value={
                  result.model.headers.length ? (
                    result.model.headers.map((header, index) => (
                      <React.Fragment key={index}>
                        {index ? "\n" : ""}
                        {header.name}: {header.value}
                      </React.Fragment>
                    ))
                  ) : (
                    <span className="text-muted-foreground font-sans">
                      {copy.noHeaders}
                    </span>
                  )
                }
              />
              <ResultValue
                label={copy.body}
                value={
                  result.model.body === undefined ? (
                    <span className="text-muted-foreground font-sans">
                      {copy.noBody}
                    </span>
                  ) : result.model.body === "" ? (
                    <span className="text-muted-foreground font-sans">
                      {copy.emptyBody}
                    </span>
                  ) : (
                    result.model.body
                  )
                }
              />
              <ResultValue
                label={copy.normalized}
                value={
                  <pre className="whitespace-pre-wrap">{result.curlText}</pre>
                }
              />
            </>
          ) : (
            <p className="text-muted-foreground text-sm">{copy.empty}</p>
          )}
        </section>
      </div>
    </div>
  );
}
