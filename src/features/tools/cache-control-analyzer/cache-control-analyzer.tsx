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
import {
  cacheControlAnalyzerCopyFor,
  cacheControlAnalyzerErrorCopyFor,
  type CacheControlAnalyzerCopy,
} from "@/lib/i18n/tool-copy/cache-control-analyzer";
import { analyzeCacheControl } from "@/lib/tools/cache-control/transform";
import type {
  CacheControlAnalysis,
  CacheControlContext,
} from "@/lib/tools/cache-control/types";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { getCodeLanguage } from "../data-format/editor-language";
import { getEditorHistoryControls } from "../editor-history";
import { copyText, downloadText } from "../text/text-tool-shared";
import { ToolErrorAlert } from "../tool-feedback-shared";

interface WorkbenchState {
  context: CacheControlContext;
  headers: string;
}

const responseSample = [
  "Date: Wed, 21 Oct 2015 07:28:00 GMT",
  "Cache-Control: private, max-age=300, must-revalidate",
].join("\r\n");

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
  copy: CacheControlAnalyzerCopy;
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

function localizedError(
  locale: Locale,
  error: { code: string; message: string },
) {
  if (locale === "en") return error.message;
  const copy = cacheControlAnalyzerErrorCopyFor(locale);
  return error.code === "EMPTY_INPUT" ? copy.emptyInput : copy.invalidInput;
}

export function CacheControlAnalyzer({ locale }: { locale: Locale }) {
  const copy = cacheControlAnalyzerCopyFor(locale);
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
      setError(localizedError(locale, result.error));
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
    await copyText(analysis.report, locale);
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
            <ToolErrorAlert variant="banner">{error}</ToolErrorAlert>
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
