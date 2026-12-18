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
import { formatLocalizedCopy } from "@/lib/i18n/copy";
import {
  requestCodeGeneratorCopyFor,
  requestCodeGeneratorErrorCopyFor,
  type RequestCodeGeneratorCopy,
} from "@/lib/i18n/tool-copy/request-code-generator";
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
  const errors = requestCodeGeneratorErrorCopyFor(locale);
  if (error.code === "LIMIT_EXCEEDED") {
    return error.path === "url"
      ? formatLocalizedCopy(errors.tooLargeUrl, {
          maximum: maximumRequestUrlBytes,
        })
      : formatLocalizedCopy(errors.tooLargeRequest, {
          maximumKiB: maximumHttpRequestBytes / 1024,
        });
  }
  if (error.path === "target") return errors.invalidTarget;
  if (error.path === "method") {
    if (error.code === "EMPTY_INPUT") return errors.emptyMethod;
    if (error.code === "UNSUPPORTED_VALUE") return errors.unsupportedMethod;
    return errors.invalidMethod;
  }
  if (error.path === "url") return errors.invalidUrl;
  if (error.path === "body") return errors.fetchBody;
  if (error.path?.endsWith(".value")) return errors.invalidHeaderValue;
  if (error.path?.startsWith("headers")) {
    return error.message.includes("repeated")
      ? errors.duplicateHeader
      : error.code === "UNSUPPORTED_VALUE"
        ? errors.restrictedHeader
        : errors.invalidHeaderName;
  }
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
  copy: RequestCodeGeneratorCopy;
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
  const copy = requestCodeGeneratorCopyFor(locale);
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
    await copyText(result.code, locale);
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
