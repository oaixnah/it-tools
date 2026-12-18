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
import { formatLocalizedCopy } from "@/lib/i18n/copy";
import {
  httpRequestBuilderCopyFor,
  httpRequestBuilderErrorCopyFor,
  type HttpRequestBuilderCopy,
} from "@/lib/i18n/tool-copy/http-request-builder";
import {
  buildHttpRequest,
  maximumHttpRequestBytes,
  maximumRequestUrlBytes,
} from "@/lib/tools/request-foundations/transform";
import type {
  HttpRequestBuildResult,
  OrderedRequestValue,
} from "@/lib/tools/request-foundations/types";
import type { ToolError } from "@/lib/tools/types";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { getCodeLanguage } from "../data-format/editor-language";
import { getEditorHistoryControls } from "../editor-history";
import { copyText, downloadText } from "../text/text-tool-shared";
import { ToolErrorAlert } from "../tool-feedback-shared";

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

interface HttpRequestBuilderState {
  method: string;
  url: string;
  query: OrderedRequestValue[];
  headers: OrderedRequestValue[];
  body: string;
}

const emptyPair = (): OrderedRequestValue => ({ name: "", value: "" });

function initialState(): HttpRequestBuilderState {
  return {
    method: "GET",
    url: "",
    query: [emptyPair()],
    headers: [emptyPair()],
    body: "",
  };
}

function isPair(value: unknown): value is OrderedRequestValue {
  if (!value || typeof value !== "object") return false;
  const pair = value as Partial<OrderedRequestValue>;
  return typeof pair.name === "string" && typeof pair.value === "string";
}

function isState(value: unknown): value is HttpRequestBuilderState {
  if (!value || typeof value !== "object") return false;
  const state = value as Partial<HttpRequestBuilderState>;
  return (
    typeof state.method === "string" &&
    typeof state.url === "string" &&
    Array.isArray(state.query) &&
    state.query.every(isPair) &&
    Array.isArray(state.headers) &&
    state.headers.every(isPair) &&
    typeof state.body === "string"
  );
}

function compact(values: OrderedRequestValue[]) {
  return values.filter((item) => item.name !== "" || item.value !== "");
}

function localizedError(error: ToolError, locale: Locale) {
  const errors = httpRequestBuilderErrorCopyFor(locale);
  if (error.code === "LIMIT_EXCEEDED") {
    return error.path === "url"
      ? formatLocalizedCopy(errors.tooLargeUrl, {
          maximum: maximumRequestUrlBytes,
        })
      : formatLocalizedCopy(errors.tooLargeRequest, {
          maximumKiB: maximumHttpRequestBytes / 1024,
        });
  }
  if (error.path === "method") {
    return error.code === "EMPTY_INPUT"
      ? errors.emptyMethod
      : errors.invalidMethod;
  }
  if (error.path === "url") return errors.invalidUrl;
  if (error.path?.endsWith(".name")) return errors.invalidHeaderName;
  if (error.path?.endsWith(".value")) return errors.invalidHeaderValue;
  return errors.invalidUrl;
}

function OrderedEditor({
  kind,
  values,
  copy,
  onChange,
}: {
  kind: "query" | "headers";
  values: OrderedRequestValue[];
  copy: HttpRequestBuilderCopy;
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

function ResultValue({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-1 rounded-md border p-3">
      <h3 className="text-muted-foreground text-xs">{label}</h3>
      <pre className="overflow-x-auto font-mono text-sm break-all whitespace-pre-wrap">
        {value}
      </pre>
    </div>
  );
}

export function HttpRequestBuilder({ locale }: { locale: Locale }) {
  const copy = httpRequestBuilderCopyFor(locale);
  const [state, setState] =
    React.useState<HttpRequestBuilderState>(initialState);
  const [result, setResult] = React.useState<HttpRequestBuildResult | null>(
    null,
  );
  const [error, setError] = React.useState<string | null>(null);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  useToolTextOutput(result?.requestText ?? "");

  const execute = React.useCallback(
    (value: HttpRequestBuilderState) =>
      buildHttpRequest({
        version: 1,
        method: value.method,
        url: value.url,
        query: compact(value.query),
        headers: compact(value.headers),
        ...(value.body ? { body: value.body } : {}),
      }),
    [],
  );

  React.useEffect(
    () =>
      registerRestore({
        kind: "http-request-builder",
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
            snapshot.kind !== "http-request-builder" ||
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

  function clearResult() {
    setResult(null);
    setError(null);
  }

  function update(next: HttpRequestBuilderState) {
    setState(next);
    clearResult();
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
      action: "http-request-build",
      startedAt,
      input: state,
      output: { requestLine: next.value.requestLine },
      detail: next.value.requestLine,
      snapshot: {
        version: 1,
        kind: "http-request-builder",
        state,
      },
    });
  }

  async function copyRequest() {
    if (!result) return;
    await copyText(result.requestText, locale);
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
          {copy.build}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => {
            update({
              method: "POST",
              url: "https://api.example.com/v1/items?source=url",
              query: [
                { name: "source", value: "builder" },
                { name: "preview", value: "" },
              ],
              headers: [
                { name: "Content-Type", value: "application/json" },
                { name: "X-Trace-Id", value: "demo-123" },
              ],
              body: '{\n  "name": "example"\n}',
            });
          }}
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
          <div className="grid gap-3 sm:grid-cols-[10rem_minmax(0,1fr)]">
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
                <SelectTrigger aria-label={copy.method} className="w-full">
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
            {selectedMethod === customMethod ? (
              <label className="flex flex-col gap-2">
                <span className="text-xs font-semibold">
                  {copy.customMethod}
                </span>
                <Input
                  aria-label={copy.customMethod}
                  value={state.method}
                  spellCheck={false}
                  autoCapitalize="none"
                  className="font-mono"
                  onChange={(event) =>
                    update({ ...state, method: event.target.value })
                  }
                />
              </label>
            ) : null}
          </div>

          <label className="flex flex-col gap-2">
            <span className="text-xs font-semibold">{copy.url}</span>
            <WorkspaceInput
              aria-label={copy.url}
              value={state.url}
              placeholder={copy.urlPlaceholder}
              spellCheck={false}
              autoCapitalize="none"
              autoCorrect="off"
              className="font-mono"
              onChange={(event) =>
                update({ ...state, url: event.target.value })
              }
              onKeyDown={(event) => {
                if (
                  event.key === "Enter" &&
                  state.url.trim() &&
                  state.method.trim()
                )
                  run();
              }}
            />
          </label>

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

          <div className="flex flex-col gap-2">
            <span
              id="http-request-builder-body-label"
              className="text-xs font-semibold"
            >
              {copy.body}
            </span>
            <CodeEditor
              ariaLabelledBy="http-request-builder-body-label"
              value={state.body}
              placeholder={copy.bodyPlaceholder}
              language={getCodeLanguage("plain-text")}
              languageName="plain-text"
              className="min-h-40"
              historyControls={getEditorHistoryControls(locale)}
              onChange={(body) => update({ ...state, body })}
            />
          </div>
          {error ? (
            <ToolErrorAlert variant="plain">{error}</ToolErrorAlert>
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
                  onClick={copyRequest}
                >
                  <Clipboard />
                  {copy.copyRequest}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    downloadText(result.requestText, "http-request.http");
                    toast.success(copy.downloaded);
                  }}
                >
                  <Download />
                  {copy.downloadRequest}
                </Button>
              </div>
            ) : null}
          </div>
          {result ? (
            <>
              <ResultValue label={copy.finalUrl} value={result.finalUrl} />
              <ResultValue
                label={copy.requestTarget}
                value={result.requestTarget}
              />
              <ResultValue
                label={copy.requestLine}
                value={result.requestLine}
              />
              <ResultValue
                label={copy.headerSection}
                value={result.headerSection}
              />
              <ResultValue
                label={copy.requestText}
                value={result.requestText}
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
