"use client";

import { Clipboard, Download, Eraser, Play, ShieldCheck } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { useToolExecutionHistory } from "@/components/layout/tool-history-provider";
import { useToolTextOutput } from "@/components/layout/tool-workspace-provider";
import { Button } from "@/components/ui/button";
import { WorkspaceCodeEditor as CodeEditor } from "@/features/tools/workspace-fields";
import type { Locale } from "@/lib/i18n/config";
import { formatLocalizedCopy } from "@/lib/i18n/copy";
import {
  curlRequestConverterCopyFor,
  curlRequestConverterErrorCopyFor,
} from "@/lib/i18n/tool-copy/curl-request-converter";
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
import { ToolErrorAlert } from "../tool-feedback-shared";

interface CurlConverterState {
  source: string;
}

const initialState = (): CurlConverterState => ({ source: "" });

function isState(value: unknown): value is CurlConverterState {
  return (
    Boolean(value) &&
    typeof value === "object" &&
    typeof (value as Partial<CurlConverterState>).source === "string"
  );
}

function localizedError(error: ToolError, locale: Locale) {
  const errors = curlRequestConverterErrorCopyFor(locale);
  if (error.code === "LIMIT_EXCEEDED")
    return formatLocalizedCopy(errors.tooLarge, {
      maximumKiB: maximumHttpRequestBytes / 1024,
    });
  if (error.code === "EMPTY_INPUT" && error.path === "source")
    return errors.emptyInput;
  if (error.path?.startsWith("headers")) return errors.invalidHeader;
  if (error.path === "method") return errors.invalidMethod;
  if (error.path === "url") return errors.invalidUrl;
  if (error.code === "UNSUPPORTED_VALUE") return errors.unsafe;
  return errors.invalidSource;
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
  const copy = curlRequestConverterCopyFor(locale);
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
    await copyText(result.curlText, locale);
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
