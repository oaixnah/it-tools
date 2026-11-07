"use client";

import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  BookOpen,
  Check,
  Clipboard,
  Download,
  LoaderCircle,
  RotateCcw,
  Search,
  Table2,
  Trash2,
  X,
} from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { WorkspaceCodeEditor as CodeEditor } from "@/features/tools/workspace-fields";
import { compactCheckboxLabelClasses } from "@/components/ui/control-size";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToolExecutionHistory } from "@/components/layout/tool-history-provider";
import { useToolPresetAdapter } from "@/components/layout/tool-workspace-provider";
import type { DelimitedDataDictionary } from "@/lib/i18n/dictionaries";
import { dataFormatExamples } from "@/lib/tools/data-format/examples";
import type { DataFormat } from "@/lib/tools/data-format/types";
import type {
  DelimitedDataset,
  DelimitedExportFormat,
  DelimitedExportOutput,
  DelimitedFormat,
  DelimitedSort,
  DelimitedTransformOptions,
  DelimitedWorkerInput,
  DelimitedWorkerOutput,
} from "@/lib/tools/delimited-data/types";
import type { ToolExecutor } from "@/lib/tools/types";
import { getDataFormatLanguage } from "../data-format/editor-language";
import { getEditorHistoryControls } from "../editor-history";
import { delimitedWorkerExecutor } from "./worker-executor";
import { AdvancedTableWorkbench } from "./advanced-table-workbench";

const PAGE_SIZE = 100;

function defaultTransformOptions(): DelimitedTransformOptions {
  return { query: "", deduplicate: false };
}

function nextSort(sort: DelimitedSort | undefined, columnIndex: number) {
  if (!sort || sort.columnIndex !== columnIndex) {
    return { columnIndex, direction: "asc" } satisfies DelimitedSort;
  }
  if (sort.direction === "asc") {
    return { columnIndex, direction: "desc" } satisfies DelimitedSort;
  }
  return undefined;
}

function LegacyDelimitedDataTool({
  format,
  copy,
  formatNames,
  executor = delimitedWorkerExecutor,
  onAdvanced,
}: {
  format: DelimitedFormat;
  copy: DelimitedDataDictionary;
  formatNames: Record<DataFormat, string>;
  executor?: ToolExecutor<DelimitedWorkerInput, DelimitedWorkerOutput>;
  onAdvanced: () => void;
}) {
  const [input, setInput] = React.useState("");
  const [hasHeader, setHasHeader] = React.useState(true);
  const [sourceDataset, setSourceDataset] =
    React.useState<DelimitedDataset | null>(null);
  const [viewDataset, setViewDataset] = React.useState<DelimitedDataset | null>(
    null,
  );
  const [transformOptions, setTransformOptions] =
    React.useState<DelimitedTransformOptions>(defaultTransformOptions);
  const [targetFormat, setTargetFormat] =
    React.useState<DelimitedExportFormat>("json");
  const [output, setOutput] = React.useState<DelimitedExportOutput | null>(
    null,
  );
  const [activeView, setActiveView] = React.useState<"table" | "output">(
    "table",
  );
  const [page, setPage] = React.useState(1);
  const [error, setError] = React.useState<string | null>(null);
  const [isProcessing, setIsProcessing] = React.useState(false);
  const abortController = React.useRef<AbortController | null>(null);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  const inputLabelId = `${format}-input-label`;
  const outputLabelId = `${format}-output-label`;

  useToolPresetAdapter({
    kind: `delimited-data:${format}`,
    version: 1,
    capture: () => ({ hasHeader, targetFormat, activeView }),
    apply: (value) => {
      if (!value || typeof value !== "object") return false;
      const next = value as Record<string, unknown>;
      if (
        typeof next.hasHeader !== "boolean" ||
        typeof next.targetFormat !== "string" ||
        (next.activeView !== "table" && next.activeView !== "output")
      )
        return false;
      setHasHeader(next.hasHeader);
      setTargetFormat(next.targetFormat as DelimitedExportFormat);
      setActiveView(next.activeView);
      return true;
    },
  });

  const showError = React.useCallback(
    (toolError: {
      code: string;
      message: string;
      location?: { line: number; column: number };
    }) => {
      const location = toolError.location
        ? ` (${copy.line} ${toolError.location.line}, ${copy.column} ${toolError.location.column})`
        : "";
      switch (toolError.code) {
        case "EMPTY_INPUT":
          setError(copy.emptyError);
          break;
        case "CANCELLED":
          setError(copy.cancelled);
          break;
        case "UNSUPPORTED_VALUE":
          setError(`${copy.unsupportedError}: ${toolError.message}${location}`);
          break;
        default:
          setError(`${copy.invalidError}: ${toolError.message}${location}`);
      }
    },
    [copy],
  );

  const execute = React.useCallback(
    async (request: DelimitedWorkerInput) => {
      abortController.current?.abort();
      const controller = new AbortController();
      abortController.current = controller;
      setIsProcessing(true);
      setError(null);

      const result = await executor.execute(request, {
        signal: controller.signal,
      });
      if (abortController.current !== controller) return null;

      abortController.current = null;
      setIsProcessing(false);
      if (!result.ok) {
        showError(result.error);
        return null;
      }
      return result.value;
    },
    [executor, showError],
  );

  React.useEffect(
    () => () => {
      abortController.current?.abort();
    },
    [],
  );

  React.useEffect(
    () =>
      registerRestore({
        kind: `delimited-basic:${format}`,
        hasContent: () => Boolean(input || sourceDataset || output),
        restore: (snapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== `delimited-basic:${format}` ||
            !snapshot.state ||
            typeof snapshot.state !== "object"
          )
            return;
          const state = snapshot.state as Record<string, unknown>;
          if (typeof state.input !== "string") return;
          abortController.current?.abort();
          setInput(state.input);
          setHasHeader(state.hasHeader !== false);
          setSourceDataset(
            (state.sourceDataset as DelimitedDataset | null) ?? null,
          );
          setViewDataset(
            (state.viewDataset as DelimitedDataset | null) ?? null,
          );
          setTransformOptions(
            (state.transformOptions as DelimitedTransformOptions) ??
              defaultTransformOptions(),
          );
          setTargetFormat(
            (state.targetFormat as DelimitedExportFormat) ?? "json",
          );
          setOutput((state.output as DelimitedExportOutput | null) ?? null);
          setActiveView(state.activeView === "output" ? "output" : "table");
          setPage(1);
          setError(null);
          setIsProcessing(false);
        },
      }),
    [input, output, registerRestore, sourceDataset, format],
  );

  React.useEffect(() => {
    if (!sourceDataset) return;

    if (
      !transformOptions.query &&
      !transformOptions.deduplicate &&
      !transformOptions.sort
    ) {
      setViewDataset(sourceDataset);
      return;
    }

    const timeout = window.setTimeout(() => {
      void (async () => {
        const result = await execute({
          kind: "transform",
          dataset: sourceDataset,
          options: transformOptions,
        });
        if (result?.kind === "dataset") {
          setViewDataset(result.dataset);
        }
      })();
    }, 200);

    return () => window.clearTimeout(timeout);
  }, [execute, sourceDataset, transformOptions]);

  React.useEffect(() => setPage(1), [transformOptions]);

  function invalidatePreview() {
    abortController.current?.abort();
    abortController.current = null;
    setSourceDataset(null);
    setViewDataset(null);
    setTransformOptions(defaultTransformOptions());
    setOutput(null);
    setActiveView("table");
    setPage(1);
    setError(null);
    setIsProcessing(false);
  }

  async function preview() {
    invalidatePreview();
    const startedAt = Date.now();
    const result = await execute({
      kind: "parse",
      text: input,
      format,
      hasHeader,
    });
    if (result?.kind === "dataset") {
      setSourceDataset(result.dataset);
      setViewDataset(result.dataset);
      setActiveView("table");
      void recordSuccess({
        action: "preview",
        startedAt,
        input: { kind: "parse" as const, text: input, format, hasHeader },
        output: result,
        detail: `${result.dataset.rows.length.toLocaleString()} rows`,
        snapshot: {
          version: 1,
          kind: `delimited-basic:${format}`,
          state: {
            input,
            hasHeader,
            sourceDataset: result.dataset,
            viewDataset: result.dataset,
            transformOptions: defaultTransformOptions(),
            targetFormat,
            output: null,
            activeView: "table",
          },
        },
      });
    }
  }

  function loadExample() {
    invalidatePreview();
    setInput(dataFormatExamples[format]);
  }

  function clear() {
    invalidatePreview();
    setInput("");
    setHasHeader(true);
  }

  async function exportData() {
    if (!viewDataset) return;
    const startedAt = Date.now();
    const result = await execute({
      kind: "export",
      dataset: viewDataset,
      targetFormat,
    });
    if (result?.kind === "export") {
      setOutput(result.output);
      setActiveView("output");
      void recordSuccess({
        action: "export",
        startedAt,
        input: { kind: "export" as const, dataset: viewDataset, targetFormat },
        output: result,
        detail: `${viewDataset.rows.length.toLocaleString()} rows · ${targetFormat.toUpperCase()}`,
        snapshot: {
          version: 1,
          kind: `delimited-basic:${format}`,
          state: {
            input,
            hasHeader,
            sourceDataset,
            viewDataset,
            transformOptions,
            targetFormat,
            output: result.output,
            activeView: "output",
          },
        },
      });
    }
  }

  async function copyOutput() {
    if (!output?.text) return;
    try {
      await navigator.clipboard.writeText(output.text);
      toast.success(copy.copySuccess, { icon: <Check className="size-4" /> });
    } catch {
      toast.error(copy.copyError);
    }
  }

  function downloadOutput() {
    if (!output?.text) return;
    const blob = new Blob([output.text], {
      type: `${output.mimeType};charset=utf-8`,
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = output.fileName;
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success(copy.downloadSuccess);
  }

  const rows = viewDataset?.rows ?? [];
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const pageRows = rows.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );
  const isCleanupActive =
    Boolean(transformOptions.query) ||
    transformOptions.deduplicate ||
    Boolean(transformOptions.sort);
  const outputLanguage =
    output?.format === "markdown"
      ? []
      : getDataFormatLanguage(output?.format ?? format);
  const hasInput = Boolean(input.trim());

  return (
    <div className="bg-background flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-card flex min-h-10 flex-wrap items-center gap-1 border-b px-2 py-1.5">
        <Button
          size="sm"
          variant="outline"
          onClick={onAdvanced}
          disabled={isProcessing}
        >
          <Table2 />
          {copy.localBadge.includes("本地")
            ? "完整表格工作台"
            : "Full table workspace"}
        </Button>
        <Button
          size="sm"
          onClick={() => void preview()}
          disabled={isProcessing || !hasInput}
        >
          {isProcessing ? (
            <LoaderCircle className="animate-spin" />
          ) : (
            <Table2 />
          )}
          {isProcessing ? copy.processing : copy.preview}
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={loadExample}
          disabled={isProcessing}
        >
          <BookOpen />
          {copy.example}
        </Button>
        <label className={`${compactCheckboxLabelClasses} px-2`}>
          <Checkbox
            aria-label={copy.hasHeader}
            checked={hasHeader}
            onCheckedChange={(checked) => {
              invalidatePreview();
              setHasHeader(checked === true);
            }}
            disabled={isProcessing}
          />
          <span>{copy.hasHeader}</span>
        </label>

        <div className="flex items-stretch overflow-hidden rounded-[4px] border">
          <label htmlFor={`${format}-export-format`} className="sr-only">
            {copy.exportFormat}
          </label>
          <Select
            value={targetFormat}
            onValueChange={(value) =>
              setTargetFormat(value as DelimitedExportFormat)
            }
            disabled={isProcessing}
          >
            <SelectTrigger
              id={`${format}-export-format`}
              aria-label={copy.exportFormat}
              className="rounded-none border-0 px-2 text-[11px] font-medium shadow-none"
              controlSize="sm"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="csv">{formatNames.csv}</SelectItem>
              <SelectItem value="tsv">{formatNames.tsv}</SelectItem>
              <SelectItem value="json">{formatNames.json}</SelectItem>
              <SelectItem value="markdown">Markdown</SelectItem>
            </SelectContent>
          </Select>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void exportData()}
            disabled={isProcessing || !viewDataset}
            className="h-full rounded-none border-l"
            aria-label={`${copy.export} ${targetFormat === "markdown" ? "Markdown" : formatNames[targetFormat]}`}
          >
            <Download />
            {copy.export}
          </Button>
        </div>

        {isProcessing ? (
          <Button
            variant="outline"
            size="sm"
            onClick={() => abortController.current?.abort()}
          >
            <X />
            {copy.cancel}
          </Button>
        ) : null}
        <Button
          variant="ghost"
          size="sm"
          onClick={clear}
          disabled={!input && !sourceDataset && !output && !error}
          className="sm:ml-auto"
        >
          <Trash2 />
          {copy.clear}
        </Button>
      </div>

      <div className="grid flex-1 lg:grid-cols-2 lg:divide-x">
        <section className="flex min-h-[360px] min-w-0 flex-col lg:min-h-0">
          <div className="bg-muted/35 flex min-h-10 items-center justify-between border-b px-3 sm:min-h-9">
            <span
              id={inputLabelId}
              className="text-[11px] font-semibold tracking-wide uppercase"
            >
              {copy.input} · {formatNames[format]}
            </span>
            <span className="text-muted-foreground font-mono text-[10px] tabular-nums">
              {input.length.toLocaleString()} {copy.characters}
            </span>
          </div>
          <CodeEditor
            value={input}
            onChange={(value) => {
              setInput(value);
              invalidatePreview();
            }}
            language={getDataFormatLanguage(format)}
            languageName={format}
            ariaLabelledBy={inputLabelId}
            placeholder={copy.inputPlaceholder}
            historyControls={getEditorHistoryControls(
              copy.localBadge.includes("本地") ? "zh" : "en",
            )}
            className="min-h-[324px] flex-1 lg:min-h-0"
          />
        </section>

        <section className="flex min-h-[360px] min-w-0 flex-col border-t lg:min-h-0 lg:border-t-0">
          <div className="bg-muted/35 flex min-h-10 items-center justify-between border-b px-2 sm:min-h-9">
            <div className="flex items-center gap-1" role="tablist">
              <Button
                variant={activeView === "table" ? "secondary" : "ghost"}
                size="sm"
                role="tab"
                aria-selected={activeView === "table"}
                onClick={() => setActiveView("table")}
              >
                {copy.table}
              </Button>
              <Button
                variant={activeView === "output" ? "secondary" : "ghost"}
                size="sm"
                role="tab"
                aria-selected={activeView === "output"}
                onClick={() => setActiveView("output")}
              >
                {copy.output}
              </Button>
            </div>
            {activeView === "output" ? (
              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => void copyOutput()}
                  disabled={!output?.text}
                  aria-label={copy.copy}
                >
                  <Clipboard />
                  <span className="hidden sm:inline">{copy.copy}</span>
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={downloadOutput}
                  disabled={!output?.text}
                  aria-label={copy.download}
                >
                  <Download />
                  <span className="hidden sm:inline">{copy.download}</span>
                </Button>
              </div>
            ) : null}
          </div>

          <div className="relative flex min-h-0 flex-1 flex-col">
            {activeView === "table" ? (
              viewDataset ? (
                <>
                  <div className="flex flex-wrap items-center gap-2 border-b p-2">
                    <div className="relative min-w-48 flex-1">
                      <Search className="text-muted-foreground absolute top-1/2 left-2 size-3.5 -translate-y-1/2" />
                      <Input
                        aria-label={copy.search}
                        placeholder={copy.searchPlaceholder}
                        value={transformOptions.query}
                        onChange={(event) =>
                          setTransformOptions((current) => ({
                            ...current,
                            query: event.target.value,
                          }))
                        }
                        disabled={isProcessing}
                        className="pl-7"
                      />
                    </div>
                    <label className={`${compactCheckboxLabelClasses} px-1`}>
                      <Checkbox
                        aria-label={copy.deduplicate}
                        checked={transformOptions.deduplicate}
                        onCheckedChange={(checked) =>
                          setTransformOptions((current) => ({
                            ...current,
                            deduplicate: checked === true,
                          }))
                        }
                        disabled={isProcessing}
                      />
                      <span>{copy.deduplicate}</span>
                    </label>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setTransformOptions(defaultTransformOptions())
                      }
                      disabled={isProcessing || !isCleanupActive}
                    >
                      <RotateCcw />
                      {copy.reset}
                    </Button>
                    <span className="text-muted-foreground ml-auto text-[11px] tabular-nums">
                      {rows.length.toLocaleString()} /{" "}
                      {sourceDataset?.rows.length.toLocaleString()} {copy.rows}
                    </span>
                  </div>

                  {pageRows.length > 0 ? (
                    <div className="min-h-0 flex-1 overflow-auto">
                      <table className="w-full min-w-max border-collapse text-left text-xs">
                        <thead className="bg-muted sticky top-0 z-10">
                          <tr>
                            {viewDataset.columns.map((column, columnIndex) => {
                              const sort = transformOptions.sort;
                              const active = sort?.columnIndex === columnIndex;
                              return (
                                <th
                                  key={`${column}-${columnIndex}`}
                                  aria-sort={
                                    active
                                      ? sort.direction === "asc"
                                        ? "ascending"
                                        : "descending"
                                      : "none"
                                  }
                                  className="border-r border-b px-1 font-semibold last:border-r-0"
                                >
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setTransformOptions((current) => ({
                                        ...current,
                                        sort: nextSort(
                                          current.sort,
                                          columnIndex,
                                        ),
                                      }))
                                    }
                                    disabled={isProcessing}
                                    className="hover:bg-accent flex h-9 w-full min-w-28 items-center justify-between gap-2 px-2 text-left"
                                  >
                                    <span className="truncate">{column}</span>
                                    {active ? (
                                      sort.direction === "asc" ? (
                                        <ArrowUp className="size-3.5 shrink-0" />
                                      ) : (
                                        <ArrowDown className="size-3.5 shrink-0" />
                                      )
                                    ) : (
                                      <ArrowUpDown className="text-muted-foreground size-3.5 shrink-0" />
                                    )}
                                  </button>
                                </th>
                              );
                            })}
                          </tr>
                        </thead>
                        <tbody>
                          {pageRows.map((row, rowIndex) => (
                            <tr
                              key={`${currentPage}-${rowIndex}-${JSON.stringify(row)}`}
                              className="odd:bg-background even:bg-muted/20 hover:bg-accent/35"
                            >
                              {row.map((value, columnIndex) => (
                                <td
                                  key={columnIndex}
                                  className="max-w-80 min-w-28 border-r border-b px-3 py-2 align-top whitespace-pre-wrap last:border-r-0"
                                >
                                  {value}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="text-muted-foreground flex flex-1 items-center justify-center p-6 text-xs">
                      {copy.noRows}
                    </div>
                  )}

                  <div className="flex min-h-10 items-center justify-between border-t px-2 py-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setPage((current) => Math.max(1, current - 1))
                      }
                      disabled={currentPage <= 1}
                    >
                      {copy.previous}
                    </Button>
                    <span className="text-muted-foreground text-[11px] tabular-nums">
                      {copy.page} {currentPage} / {pageCount}
                    </span>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setPage((current) => Math.min(pageCount, current + 1))
                      }
                      disabled={currentPage >= pageCount}
                    >
                      {copy.next}
                    </Button>
                  </div>
                </>
              ) : (
                <div className="text-muted-foreground flex flex-1 items-center justify-center p-6 text-center text-xs">
                  {copy.noPreview}
                </div>
              )
            ) : (
              <>
                <span id={outputLabelId} className="sr-only">
                  {copy.output}
                </span>
                <CodeEditor
                  value={output?.text ?? ""}
                  readOnly
                  language={outputLanguage}
                  languageName={output?.format ?? targetFormat}
                  ariaLabelledBy={outputLabelId}
                  placeholder={copy.outputPlaceholder}
                  className="min-h-[324px] flex-1 lg:min-h-0"
                />
              </>
            )}

            {isProcessing ? (
              <div
                className="bg-background/75 absolute inset-0 flex items-center justify-center backdrop-blur-[1px]"
                aria-live="polite"
              >
                <div className="text-muted-foreground flex items-center gap-2 text-[13px]">
                  <LoaderCircle className="text-primary size-4 animate-spin" />
                  {copy.processing}
                </div>
              </div>
            ) : null}
            {error ? (
              <div
                role="alert"
                className="border-destructive/25 bg-destructive/8 text-destructive absolute right-2 bottom-2 left-2 flex items-start gap-2 rounded-[4px] border px-2.5 py-2 text-xs leading-5"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <span className="min-w-0 break-words">{error}</span>
              </div>
            ) : null}
          </div>
        </section>
      </div>
    </div>
  );
}

export function DelimitedDataTool(props: {
  format: DelimitedFormat;
  copy: DelimitedDataDictionary;
  formatNames: Record<DataFormat, string>;
  executor?: ToolExecutor<DelimitedWorkerInput, DelimitedWorkerOutput>;
}) {
  const [advanced, setAdvanced] = React.useState(false);
  if (advanced) {
    return (
      <AdvancedTableWorkbench
        initialFormat={props.format}
        locale={props.copy.localBadge.includes("本地") ? "zh" : "en"}
        onBack={() => setAdvanced(false)}
        formatNames={props.formatNames}
      />
    );
  }
  return (
    <LegacyDelimitedDataTool {...props} onAdvanced={() => setAdvanced(true)} />
  );
}
