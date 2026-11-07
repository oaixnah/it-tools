"use client";

import {
  Clipboard,
  Download,
  Eraser,
  Minus,
  Play,
  Plus,
  ShieldCheck,
} from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { useToolExecutionHistory } from "@/components/layout/tool-history-provider";
import { useToolTextOutput } from "@/components/layout/tool-workspace-provider";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { compactCheckboxLabelClasses } from "@/components/ui/control-size";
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
  WorkspaceInput,
} from "@/features/tools/workspace-fields";
import type { Locale } from "@/lib/i18n/config";
import {
  generateRequestCode,
  maximumHttpRequestBytes,
  maximumRequestUrlBytes,
} from "@/lib/tools/request-foundations/transform";
import type {
  OrderedRequestValue,
  RequestCodeGenerationResult,
  RequestCodeTarget,
} from "@/lib/tools/request-foundations/types";
import type { ToolError } from "@/lib/tools/types";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { getCodeLanguage } from "../data-format/editor-language";
import { getEditorHistoryControls } from "../editor-history";
import { copyText, downloadText } from "../text/text-tool-shared";

const commonMethods = [
  "GET",
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
  "HEAD",
  "OPTIONS",
] as const;
const customMethod = "__custom__";
const targets = ["fetch", "axios", "python", "go", "java"] as const;

interface RequestCodeGeneratorState {
  target: RequestCodeTarget;
  method: string;
  url: string;
  query: OrderedRequestValue[];
  headers: OrderedRequestValue[];
  includeBody: boolean;
  body: string;
}

const emptyPair = (): OrderedRequestValue => ({ name: "", value: "" });

function initialState(): RequestCodeGeneratorState {
  return {
    target: "fetch",
    method: "GET",
    url: "",
    query: [emptyPair()],
    headers: [emptyPair()],
    includeBody: false,
    body: "",
  };
}

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    generate: zh ? "生成代码" : "Generate code",
    sample: zh ? "载入示例" : "Load sample",
    clear: zh ? "清空" : "Clear",
    target: zh ? "目标语言" : "Target language",
    method: zh ? "HTTP 方法" : "HTTP method",
    customMethod: zh ? "自定义方法" : "Custom method",
    custom: zh ? "自定义…" : "Custom…",
    url: zh ? "绝对 HTTP(S) URL" : "Absolute HTTP(S) URL",
    query: zh ? "结构化查询参数" : "Structured query parameters",
    headers: zh ? "有序 Header" : "Ordered headers",
    name: zh ? "名称" : "Name",
    value: zh ? "值" : "Value",
    addQuery: zh ? "添加查询参数" : "Add query parameter",
    addHeader: zh ? "添加 Header" : "Add header",
    removeQuery: zh ? "删除查询参数" : "Remove query parameter",
    removeHeader: zh ? "删除 Header" : "Remove header",
    includeBody: zh ? "包含请求正文" : "Include request body",
    body: zh ? "原始正文" : "Raw body",
    privacy: zh
      ? "代码只在当前浏览器中生成，不会执行、发送请求或访问目标地址。输入和生成代码按机密数据处理，仅可在当前会话恢复。"
      : "Code is generated only in this browser. It is never executed, no request is sent, and the target URL is never visited. Input and generated code are secret and can be restored only in this session.",
    results: zh ? "生成结果" : "Generated result",
    empty: zh
      ? "填写结构化请求并选择目标语言，以生成确定性的请求代码。"
      : "Fill in a structured request and choose a target to generate deterministic request code.",
    finalUrl: zh ? "最终 URL" : "Final URL",
    code: zh ? "请求代码" : "Request code",
    copyCode: zh ? "复制代码" : "Copy code",
    downloadCode: zh ? "下载代码文件" : "Download code file",
    downloaded: zh ? "已开始下载" : "Download started",
    copyFailed: zh ? "复制失败" : "Copy failed",
    emptyMethod: zh ? "请输入 HTTP 方法。" : "Enter an HTTP method.",
    invalidMethod: zh
      ? "HTTP 方法只能包含 token 字符。"
      : "HTTP method must contain token characters only.",
    invalidUrl: zh
      ? "请输入有效且不含嵌入凭据的绝对 HTTP(S) URL。"
      : "Enter a valid absolute HTTP(S) URL without embedded credentials.",
    invalidHeaderName: zh
      ? "Header 名称必须是非空 HTTP token。"
      : "Header name must be a non-empty HTTP token.",
    invalidHeaderValue: zh
      ? "Header 值不能包含换行或控制字符（制表符除外）。"
      : "Header value cannot contain line breaks or control characters other than tab.",
    tooLargeUrl: zh
      ? `URL 不得超过 ${maximumRequestUrlBytes} 字节。`
      : `URL is limited to ${maximumRequestUrlBytes} bytes.`,
    tooLargeRequest: zh
      ? `完整请求不得超过 ${maximumHttpRequestBytes / 1024} KiB。`
      : `The complete request is limited to ${maximumHttpRequestBytes / 1024} KiB.`,
    duplicateHeader: zh
      ? "所选目标无法无损保留重复 Header 名称。"
      : "The selected target cannot preserve repeated header names without normalization.",
    fetchBody: zh
      ? "Fetch 不允许 GET 或 HEAD 请求包含正文。"
      : "Fetch does not allow a body with GET or HEAD.",
    unsupportedMethod: zh
      ? "所选目标不支持该 HTTP 方法。"
      : "The selected target does not support this HTTP method.",
    restrictedHeader: zh
      ? "所选目标的运行时无法由应用无损控制该 Header。"
      : "The selected target runtime cannot preserve application control of this header.",
    invalidTarget: zh
      ? "请选择受支持的目标语言。"
      : "Choose a supported target language.",
  };
}

function isPair(value: unknown): value is OrderedRequestValue {
  if (!value || typeof value !== "object") return false;
  const pair = value as Partial<OrderedRequestValue>;
  return typeof pair.name === "string" && typeof pair.value === "string";
}

function isTarget(value: unknown): value is RequestCodeTarget {
  return targets.includes(value as RequestCodeTarget);
}

function isState(value: unknown): value is RequestCodeGeneratorState {
  if (!value || typeof value !== "object") return false;
  const state = value as Partial<RequestCodeGeneratorState>;
  return (
    isTarget(state.target) &&
    typeof state.method === "string" &&
    typeof state.url === "string" &&
    Array.isArray(state.query) &&
    state.query.every(isPair) &&
    Array.isArray(state.headers) &&
    state.headers.every(isPair) &&
    typeof state.includeBody === "boolean" &&
    typeof state.body === "string"
  );
}

function compact(values: OrderedRequestValue[]) {
  return values.filter((item) => item.name !== "" || item.value !== "");
}

function localizedError(error: ToolError, locale: Locale) {
  const copy = copyFor(locale);
  if (error.code === "LIMIT_EXCEEDED") {
    return error.path === "url" ? copy.tooLargeUrl : copy.tooLargeRequest;
  }
  if (error.path === "target") return copy.invalidTarget;
  if (error.path === "method") {
    if (error.code === "EMPTY_INPUT") return copy.emptyMethod;
    if (error.code === "UNSUPPORTED_VALUE") return copy.unsupportedMethod;
    return copy.invalidMethod;
  }
  if (error.path === "url") return copy.invalidUrl;
  if (error.path === "body") return copy.fetchBody;
  if (error.path?.endsWith(".value")) return copy.invalidHeaderValue;
  if (error.path?.startsWith("headers")) {
    return error.message.includes("repeated")
      ? copy.duplicateHeader
      : error.code === "UNSUPPORTED_VALUE"
        ? copy.restrictedHeader
        : copy.invalidHeaderName;
  }
  return copy.invalidUrl;
}

function OrderedEditor({
  kind,
  values,
  copy,
  onChange,
}: {
  kind: "query" | "headers";
  values: OrderedRequestValue[];
  copy: ReturnType<typeof copyFor>;
  onChange: (values: OrderedRequestValue[]) => void;
}) {
  const title = kind === "query" ? copy.query : copy.headers;
  const add = kind === "query" ? copy.addQuery : copy.addHeader;
  const remove = kind === "query" ? copy.removeQuery : copy.removeHeader;
  return (
    <fieldset className="space-y-2">
      <legend className="text-xs font-semibold">{title}</legend>
      {values.map((item, index) => (
        <div
          key={index}
          className="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] gap-2"
        >
          <Input
            aria-label={`${title} ${copy.name} ${index + 1}`}
            value={item.name}
            placeholder={copy.name}
            spellCheck={false}
            className="font-mono"
            onChange={(event) =>
              onChange(
                values.map((value, itemIndex) =>
                  itemIndex === index
                    ? { ...value, name: event.target.value }
                    : value,
                ),
              )
            }
          />
          <Input
            aria-label={`${title} ${copy.value} ${index + 1}`}
            value={item.value}
            placeholder={copy.value}
            spellCheck={false}
            className="font-mono"
            onChange={(event) =>
              onChange(
                values.map((value, itemIndex) =>
                  itemIndex === index
                    ? { ...value, value: event.target.value }
                    : value,
                ),
              )
            }
          />
          <Button
            type="button"
            size="icon"
            variant="ghost"
            aria-label={`${remove} ${index + 1}`}
            onClick={() => {
              const remaining = values.filter(
                (_, itemIndex) => itemIndex !== index,
              );
              onChange(remaining.length ? remaining : [emptyPair()]);
            }}
          >
            <Minus />
          </Button>
        </div>
      ))}
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={() => onChange([...values, emptyPair()])}
      >
        <Plus />
        {add}
      </Button>
    </fieldset>
  );
}

export function RequestCodeGenerator({ locale }: { locale: Locale }) {
  const copy = copyFor(locale);
  const [state, setState] =
    React.useState<RequestCodeGeneratorState>(initialState);
  const [result, setResult] =
    React.useState<RequestCodeGenerationResult | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  useToolTextOutput(result?.code ?? "");

  const execute = React.useCallback(
    (value: RequestCodeGeneratorState) =>
      generateRequestCode(
        {
          version: 1,
          method: value.method,
          url: value.url,
          query: compact(value.query),
          headers: compact(value.headers),
          ...(value.includeBody ? { body: value.body } : {}),
        },
        value.target,
      ),
    [],
  );

  React.useEffect(
    () =>
      registerRestore({
        kind: "request-code-generator",
        hasContent: () =>
          Boolean(
            state.url ||
            state.body ||
            compact(state.query).length ||
            compact(state.headers).length ||
            result,
          ),
        restore: (snapshot: ToolHistorySnapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "request-code-generator" ||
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

  function update(next: RequestCodeGeneratorState) {
    setState(next);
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
      action: "request-code-generate",
      startedAt,
      input: state,
      output: {
        target: next.value.target,
        finalUrl: next.value.request.finalUrl,
      },
      detail: `${next.value.target}: ${next.value.request.requestLine}`,
      snapshot: {
        version: 1,
        kind: "request-code-generator",
        state,
      },
    });
  }

  async function copyCode() {
    if (!result) return;
    try {
      await copyText(result.code, locale);
    } catch {
      toast.error(copy.copyFailed);
    }
  }

  const selectedMethod = commonMethods.includes(
    state.method as (typeof commonMethods)[number],
  )
    ? state.method
    : customMethod;

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-muted/20 flex flex-wrap gap-2 border-b p-3">
        <Button
          type="button"
          size="sm"
          disabled={!state.url.trim() || !state.method.trim()}
          onClick={run}
        >
          <Play />
          {copy.generate}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() =>
            update({
              target: "fetch",
              method: "POST",
              url: "https://api.example.com/v1/items?source=url",
              query: [
                { name: "source", value: "generator" },
                { name: "preview", value: "" },
              ],
              headers: [
                { name: "Content-Type", value: "application/json" },
                { name: "X-Trace-Id", value: "demo-123" },
              ],
              includeBody: true,
              body: '{\n  "name": "example"\n}',
            })
          }
        >
          {copy.sample}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => update(initialState())}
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
        <section className="flex min-h-96 min-w-0 flex-col gap-4 p-3">
          <div className="grid gap-3 sm:grid-cols-[10rem_10rem_minmax(0,1fr)]">
            <label className="flex flex-col gap-2">
              <span className="text-xs font-semibold">{copy.target}</span>
              <Select
                value={state.target}
                onValueChange={(target: RequestCodeTarget) =>
                  update({ ...state, target })
                }
              >
                <SelectTrigger aria-label={copy.target}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="fetch">Fetch</SelectItem>
                  <SelectItem value="axios">Axios</SelectItem>
                  <SelectItem value="python">Python</SelectItem>
                  <SelectItem value="go">Go</SelectItem>
                  <SelectItem value="java">Java</SelectItem>
                </SelectContent>
              </Select>
            </label>
            <label className="flex flex-col gap-2">
              <span className="text-xs font-semibold">{copy.method}</span>
              <Select
                value={selectedMethod}
                onValueChange={(value) =>
                  update({
                    ...state,
                    method: value === customMethod ? "" : value,
                  })
                }
              >
                <SelectTrigger aria-label={copy.method}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {commonMethods.map((method) => (
                    <SelectItem key={method} value={method}>
                      {method}
                    </SelectItem>
                  ))}
                  <SelectItem value={customMethod}>{copy.custom}</SelectItem>
                </SelectContent>
              </Select>
            </label>
            <label className="flex flex-col gap-2">
              <span className="text-xs font-semibold">{copy.url}</span>
              <WorkspaceInput
                aria-label={copy.url}
                value={state.url}
                placeholder="https://api.example.com/v1/items"
                spellCheck={false}
                autoCapitalize="none"
                autoCorrect="off"
                className="font-mono"
                onChange={(event) =>
                  update({ ...state, url: event.target.value })
                }
              />
            </label>
          </div>

          {selectedMethod === customMethod ? (
            <label className="flex flex-col gap-2">
              <span className="text-xs font-semibold">{copy.customMethod}</span>
              <Input
                aria-label={copy.customMethod}
                value={state.method}
                spellCheck={false}
                className="font-mono"
                onChange={(event) =>
                  update({ ...state, method: event.target.value })
                }
              />
            </label>
          ) : null}

          <OrderedEditor
            kind="query"
            values={state.query}
            copy={copy}
            onChange={(query) => update({ ...state, query })}
          />
          <OrderedEditor
            kind="headers"
            values={state.headers}
            copy={copy}
            onChange={(headers) => update({ ...state, headers })}
          />

          <label className={compactCheckboxLabelClasses}>
            <Checkbox
              aria-label={copy.includeBody}
              checked={state.includeBody}
              onCheckedChange={(checked) =>
                update({ ...state, includeBody: checked === true })
              }
            />
            {copy.includeBody}
          </label>
          {state.includeBody ? (
            <div className="flex flex-col gap-2">
              <span
                id="request-code-generator-body-label"
                className="text-xs font-semibold"
              >
                {copy.body}
              </span>
              <CodeEditor
                ariaLabelledBy="request-code-generator-body-label"
                value={state.body}
                language={getCodeLanguage("plain-text")}
                languageName="plain-text"
                className="min-h-32"
                historyControls={getEditorHistoryControls(locale)}
                onChange={(body) => update({ ...state, body })}
                onKeyDown={(event) => {
                  if (
                    (event.ctrlKey || event.metaKey) &&
                    event.key === "Enter" &&
                    state.url.trim() &&
                    state.method.trim()
                  ) {
                    event.preventDefault();
                    run();
                  }
                }}
              />
            </div>
          ) : null}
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
                  onClick={copyCode}
                >
                  <Clipboard />
                  {copy.copyCode}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    downloadText(result.code, result.fileName, result.mimeType);
                    toast.success(copy.downloaded);
                  }}
                >
                  <Download />
                  {copy.downloadCode}
                </Button>
              </div>
            ) : null}
          </div>
          {result ? (
            <>
              <div className="space-y-1 rounded-md border p-3">
                <h3 className="text-muted-foreground text-xs">
                  {copy.finalUrl}
                </h3>
                <p className="overflow-x-auto font-mono text-sm break-all">
                  {result.request.finalUrl}
                </p>
              </div>
              <div className="flex min-h-80 flex-1 flex-col gap-1 rounded-md border p-3">
                <h3 className="text-muted-foreground text-xs">{copy.code}</h3>
                <pre
                  tabIndex={0}
                  aria-label={copy.code}
                  className="min-h-72 flex-1 overflow-auto font-mono text-sm whitespace-pre"
                >
                  {result.code}
                </pre>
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
