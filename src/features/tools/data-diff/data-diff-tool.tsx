"use client";

import {
  AlertCircle,
  ArrowLeftRight,
  BookOpen,
  Check,
  Clipboard,
  Download,
  GitCompareArrows,
  LoaderCircle,
  Play,
  Trash2,
  X,
} from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { WorkspaceCodeEditor as CodeEditor } from "@/features/tools/workspace-fields";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToolExecutionHistory } from "@/components/layout/tool-history-provider";
import { useToolPresetAdapter } from "@/components/layout/tool-workspace-provider";
import type { DataDiffDictionary } from "@/lib/i18n/dictionaries";
import type {
  DataCompareOutput,
  DataDiffEntry,
  DataDiffInput,
  DataDiffOutput,
  DataPatchOutput,
  StructureDiffEntry,
} from "@/lib/tools/data-diff/types";
import {
  structuredDataFormats,
  type StructuredDataFormat,
} from "@/lib/tools/data-format/types";
import type { ToolError, ToolExecutor } from "@/lib/tools/types";
import { cn } from "@/lib/utils";
import { getDataFormatLanguage } from "../data-format/editor-language";
import { dataDiffWorkerExecutor } from "./worker-executor";

type ResultTab = "data" | "structure" | "patch";

const compareExample = {
  left: `{
  "app": {
    "name": "IT Tools",
    "enabled": false,
    "features": ["format", "convert"]
  }
}`,
  right: `app:
  name: IT Tools
  enabled: true
  features:
    - format
    - convert
    - diff
`,
};

const applyExample = {
  base: `app:
  name: IT Tools
  enabled: false
`,
  patch: `[
  {
    "op": "replace",
    "path": "/app/enabled",
    "value": true
  },
  {
    "op": "add",
    "path": "/app/version",
    "value": "1.0"
  }
]`,
};

function FormatSelect({
  id,
  value,
  label,
  ariaLabel,
  names,
  disabled,
  onChange,
}: {
  id: string;
  value: StructuredDataFormat;
  label: string;
  ariaLabel: string;
  names: Record<string, string>;
  disabled: boolean;
  onChange: (value: StructuredDataFormat) => void;
}) {
  return (
    <div className="flex items-center gap-1.5">
      <label htmlFor={id} className="text-muted-foreground text-[10px]">
        {label}
      </label>
      <Select
        value={value}
        disabled={disabled}
        onValueChange={(next) => onChange(next as StructuredDataFormat)}
      >
        <SelectTrigger
          id={id}
          aria-label={ariaLabel}
          className="px-2 text-[11px] font-medium"
          controlSize="sm"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {structuredDataFormats.map((format) => (
            <SelectItem key={format} value={format}>
              {names[format]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function DiffValue({ value }: { value: unknown }) {
  return (
    <pre className="bg-muted/45 max-h-32 min-w-0 overflow-auto rounded-[4px] border px-2 py-1.5 font-mono text-[11px] leading-5 break-all whitespace-pre-wrap">
      {JSON.stringify(value, null, 2)}
    </pre>
  );
}

function DiffList({
  entries,
  copy,
  structure = false,
}: {
  entries: DataDiffEntry[] | StructureDiffEntry[];
  copy: DataDiffDictionary;
  structure?: boolean;
}) {
  const kindCopy = {
    added: copy.added,
    removed: copy.removed,
    changed: copy.changed,
    "type-changed": copy.typeChanged,
  };

  if (entries.length === 0) {
    return (
      <div className="text-muted-foreground flex min-h-48 items-center justify-center text-xs">
        {copy.noDifferences}
      </div>
    );
  }

  return (
    <div className="divide-y">
      {entries.map((entry, index) => {
        const dataEntry = entry as DataDiffEntry;
        return (
          <article key={`${entry.path}-${entry.kind}-${index}`} className="p-3">
            <div className="mb-2 flex min-w-0 items-center gap-2">
              <span
                className={cn(
                  "rounded-[3px] border px-1.5 py-0.5 text-[10px] font-semibold tracking-wide uppercase",
                  entry.kind === "added" &&
                    "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
                  entry.kind === "removed" &&
                    "border-red-500/25 bg-red-500/10 text-red-700 dark:text-red-300",
                  entry.kind === "changed" &&
                    "border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-300",
                  entry.kind === "type-changed" &&
                    "border-violet-500/25 bg-violet-500/10 text-violet-700 dark:text-violet-300",
                )}
              >
                {kindCopy[entry.kind]}
              </span>
              <code
                className="min-w-0 truncate font-mono text-xs"
                title={entry.path}
              >
                {entry.path || copy.root}
              </code>
              {entry.beforeType || entry.afterType ? (
                <span className="text-muted-foreground ml-auto shrink-0 font-mono text-[10px]">
                  {entry.beforeType ?? "—"} → {entry.afterType ?? "—"}
                </span>
              ) : null}
            </div>
            {!structure &&
            (dataEntry.before !== undefined ||
              dataEntry.after !== undefined) ? (
              <div className="grid gap-2 sm:grid-cols-2">
                <div className="min-w-0">
                  <p className="text-muted-foreground mb-1 text-[10px] font-semibold tracking-wide uppercase">
                    {copy.before}
                  </p>
                  {dataEntry.before !== undefined ? (
                    <DiffValue value={dataEntry.before} />
                  ) : (
                    <div className="text-muted-foreground px-2 py-1.5 text-xs">
                      —
                    </div>
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-muted-foreground mb-1 text-[10px] font-semibold tracking-wide uppercase">
                    {copy.after}
                  </p>
                  {dataEntry.after !== undefined ? (
                    <DiffValue value={dataEntry.after} />
                  ) : (
                    <div className="text-muted-foreground px-2 py-1.5 text-xs">
                      —
                    </div>
                  )}
                </div>
              </div>
            ) : null}
          </article>
        );
      })}
    </div>
  );
}

function EditorPanel({
  id,
  title,
  value,
  format,
  placeholder,
  copy,
  formatNames,
  disabled,
  readOnly = false,
  onValueChange,
  onFormatChange,
  actions,
  className,
}: {
  id: string;
  title: string;
  value: string;
  format: StructuredDataFormat;
  placeholder: string;
  copy: DataDiffDictionary;
  formatNames: Record<string, string>;
  disabled: boolean;
  readOnly?: boolean;
  onValueChange?: (value: string) => void;
  onFormatChange?: (value: StructuredDataFormat) => void;
  actions?: React.ReactNode;
  className?: string;
}) {
  const labelId = `${id}-label`;
  return (
    <section
      className={cn("bg-card flex min-h-72 min-w-0 flex-col", className)}
    >
      <div className="bg-muted/35 flex min-h-10 flex-wrap items-center justify-between gap-2 border-b px-3 py-1">
        <span
          id={labelId}
          className="text-[11px] font-semibold tracking-wide uppercase"
        >
          {title}
        </span>
        <div className="flex items-center gap-2">
          {actions}
          {onFormatChange ? (
            <FormatSelect
              id={`${id}-format`}
              value={format}
              label={copy.format}
              ariaLabel={`${title} ${copy.format}`}
              names={formatNames}
              disabled={disabled}
              onChange={onFormatChange}
            />
          ) : null}
          <span className="text-muted-foreground font-mono text-[10px] tabular-nums">
            {value.length.toLocaleString()} {copy.characters}
          </span>
        </div>
      </div>
      <CodeEditor
        value={value}
        onChange={onValueChange}
        readOnly={readOnly}
        language={getDataFormatLanguage(format)}
        languageName={format}
        ariaLabelledBy={labelId}
        placeholder={placeholder}
        historyControls={
          readOnly
            ? undefined
            : {
                label: copy.editHistory,
                undo: copy.undo,
                redo: copy.redo,
              }
        }
        className="min-h-64 flex-1"
      />
    </section>
  );
}

export function DataDiffTool({
  copy,
  formatNames,
  executor = dataDiffWorkerExecutor,
}: {
  copy: DataDiffDictionary;
  formatNames: Record<string, string>;
  executor?: ToolExecutor<DataDiffInput, DataDiffOutput>;
}) {
  const [mode, setMode] = React.useState<"compare" | "apply">("compare");
  const [leftFormat, setLeftFormat] =
    React.useState<StructuredDataFormat>("json");
  const [rightFormat, setRightFormat] =
    React.useState<StructuredDataFormat>("yaml");
  const [left, setLeft] = React.useState("");
  const [right, setRight] = React.useState("");
  const [baseFormat, setBaseFormat] =
    React.useState<StructuredDataFormat>("json");
  const [base, setBase] = React.useState("");
  const [patchInput, setPatchInput] = React.useState("");
  const [compareResult, setCompareResult] =
    React.useState<DataCompareOutput | null>(null);
  const [patchResult, setPatchResult] = React.useState<DataPatchOutput | null>(
    null,
  );
  const [resultTab, setResultTab] = React.useState<ResultTab>("data");
  const [error, setError] = React.useState<string | null>(null);
  const [isProcessing, setIsProcessing] = React.useState(false);
  const abortController = React.useRef<AbortController | null>(null);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();

  useToolPresetAdapter({
    kind: "data-diff",
    version: 1,
    capture: () => ({ mode, leftFormat, rightFormat, baseFormat, resultTab }),
    apply: (value) => {
      if (!value || typeof value !== "object") return false;
      const next = value as Record<string, unknown>;
      if (
        (next.mode !== "compare" && next.mode !== "apply") ||
        !structuredDataFormats.includes(
          next.leftFormat as StructuredDataFormat,
        ) ||
        !structuredDataFormats.includes(
          next.rightFormat as StructuredDataFormat,
        ) ||
        !structuredDataFormats.includes(
          next.baseFormat as StructuredDataFormat,
        ) ||
        !["data", "structure", "patch"].includes(String(next.resultTab))
      )
        return false;
      setMode(next.mode);
      setLeftFormat(next.leftFormat as StructuredDataFormat);
      setRightFormat(next.rightFormat as StructuredDataFormat);
      setBaseFormat(next.baseFormat as StructuredDataFormat);
      setResultTab(next.resultTab as ResultTab);
      return true;
    },
  });

  React.useEffect(
    () => () => {
      abortController.current?.abort();
    },
    [],
  );

  React.useEffect(
    () =>
      registerRestore({
        kind: "data-diff",
        hasContent: () =>
          Boolean(
            left || right || base || patchInput || compareResult || patchResult,
          ),
        restore: (snapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "data-diff" ||
            !snapshot.state ||
            typeof snapshot.state !== "object"
          )
            return;
          const state = snapshot.state as Record<string, unknown>;
          if (state.mode !== "compare" && state.mode !== "apply") return;
          abortController.current?.abort();
          setMode(state.mode);
          setLeft(typeof state.left === "string" ? state.left : "");
          setRight(typeof state.right === "string" ? state.right : "");
          setBase(typeof state.base === "string" ? state.base : "");
          setPatchInput(
            typeof state.patchInput === "string" ? state.patchInput : "",
          );
          if (typeof state.leftFormat === "string")
            setLeftFormat(state.leftFormat as StructuredDataFormat);
          if (typeof state.rightFormat === "string")
            setRightFormat(state.rightFormat as StructuredDataFormat);
          if (typeof state.baseFormat === "string")
            setBaseFormat(state.baseFormat as StructuredDataFormat);
          setCompareResult(
            (state.compareResult as DataCompareOutput | null) ?? null,
          );
          setPatchResult((state.patchResult as DataPatchOutput | null) ?? null);
          setResultTab((state.resultTab as ResultTab) ?? "data");
          setError(null);
          setIsProcessing(false);
        },
      }),
    [
      base,
      compareResult,
      left,
      patchInput,
      patchResult,
      registerRestore,
      right,
    ],
  );

  function clearCompareResult() {
    abortController.current?.abort();
    abortController.current = null;
    setIsProcessing(false);
    setCompareResult(null);
    setError(null);
  }

  function clearPatchResult() {
    abortController.current?.abort();
    abortController.current = null;
    setIsProcessing(false);
    setPatchResult(null);
    setError(null);
  }

  function describeError(toolError: ToolError) {
    const fieldLabels = {
      left: copy.leftField,
      right: copy.rightField,
      base: copy.baseField,
      patch: copy.patchField,
    };
    const prefix = toolError.field ? `${fieldLabels[toolError.field]}: ` : "";
    const location = toolError.location
      ? ` (${copy.line} ${toolError.location.line}, ${copy.column} ${toolError.location.column})`
      : "";
    const heading =
      toolError.code === "EMPTY_INPUT"
        ? copy.emptyError
        : toolError.code === "INVALID_PATCH"
          ? copy.invalidPatchError
          : toolError.code === "UNSUPPORTED_VALUE"
            ? copy.unsupportedError
            : toolError.code === "CANCELLED"
              ? copy.cancelled
              : copy.invalidError;
    return `${prefix}${heading}: ${toolError.message}${location}`;
  }

  async function execute(input: DataDiffInput) {
    abortController.current?.abort();
    const controller = new AbortController();
    abortController.current = controller;
    setIsProcessing(true);
    setError(null);
    const startedAt = Date.now();
    const execution = await executor.execute(input, {
      signal: controller.signal,
    });
    if (abortController.current !== controller) return;
    abortController.current = null;
    setIsProcessing(false);
    if (!execution.ok) {
      setError(describeError(execution.error));
      return;
    }
    const nextCompareResult =
      execution.value.operation === "compare" ? execution.value : compareResult;
    const nextPatchResult =
      execution.value.operation === "apply" ? execution.value : patchResult;
    void recordSuccess({
      action: execution.value.operation,
      startedAt,
      input,
      output: execution.value,
      detail:
        input.operation === "compare"
          ? `${input.left.text.length + input.right.text.length} chars`
          : `${input.base.text.length + input.patchText.length} chars`,
      snapshot: {
        version: 1,
        kind: "data-diff",
        state: {
          mode: execution.value.operation,
          leftFormat,
          rightFormat,
          left,
          right,
          baseFormat,
          base,
          patchInput,
          compareResult: nextCompareResult,
          patchResult: nextPatchResult,
          resultTab:
            execution.value.operation === "compare" ? "data" : resultTab,
        },
      },
    });
    if (execution.value.operation === "compare") {
      setCompareResult(execution.value);
      setResultTab("data");
    } else {
      setPatchResult(execution.value);
    }
  }

  function loadExample() {
    abortController.current?.abort();
    abortController.current = null;
    setIsProcessing(false);
    setError(null);
    if (mode === "compare") {
      setLeftFormat("json");
      setRightFormat("yaml");
      setLeft(compareExample.left);
      setRight(compareExample.right);
      setCompareResult(null);
    } else {
      setBaseFormat("yaml");
      setBase(applyExample.base);
      setPatchInput(applyExample.patch);
      setPatchResult(null);
    }
  }

  function clear() {
    abortController.current?.abort();
    abortController.current = null;
    setIsProcessing(false);
    setError(null);
    if (mode === "compare") {
      setLeft("");
      setRight("");
      setCompareResult(null);
      setResultTab("data");
    } else {
      setBase("");
      setPatchInput("");
      setPatchResult(null);
    }
  }

  function switchMode(nextMode: "compare" | "apply") {
    abortController.current?.abort();
    abortController.current = null;
    setIsProcessing(false);
    setError(null);
    setMode(nextMode);
  }

  async function copyText(text: string) {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      toast.success(copy.copySuccess, { icon: <Check className="size-4" /> });
    } catch {
      toast.error(copy.copyError);
    }
  }

  function download(text: string, fileName: string, mimeType: string) {
    if (!text) return;
    const url = URL.createObjectURL(
      new Blob([text], { type: `${mimeType};charset=utf-8` }),
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = fileName;
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success(copy.downloadSuccess);
  }

  const modeHasContent =
    mode === "compare"
      ? Boolean(left || right || compareResult || error)
      : Boolean(base || patchInput || patchResult || error);
  const canExecute =
    mode === "compare"
      ? Boolean(left.trim() && right.trim())
      : Boolean(base.trim() && patchInput.trim());

  return (
    <div className="bg-background flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-card flex min-h-10 flex-wrap items-center gap-1 border-b px-2 py-1.5">
        <div className="mr-1 flex overflow-hidden rounded-[4px] border">
          <Button
            variant={mode === "compare" ? "secondary" : "ghost"}
            size="sm"
            onClick={() => switchMode("compare")}
            aria-pressed={mode === "compare"}
            aria-label={`${copy.compareMode} ${copy.modeLabel}`}
            className="rounded-none"
          >
            <GitCompareArrows />
            {copy.compareMode}
          </Button>
          <Button
            variant={mode === "apply" ? "secondary" : "ghost"}
            size="sm"
            onClick={() => switchMode("apply")}
            aria-pressed={mode === "apply"}
            aria-label={`${copy.applyMode} ${copy.modeLabel}`}
            className="rounded-none border-l"
          >
            <Play />
            {copy.applyMode}
          </Button>
        </div>
        <Button
          size="sm"
          disabled={isProcessing || !canExecute}
          onClick={() =>
            void execute(
              mode === "compare"
                ? {
                    operation: "compare",
                    left: { text: left, format: leftFormat },
                    right: { text: right, format: rightFormat },
                  }
                : {
                    operation: "apply",
                    base: { text: base, format: baseFormat },
                    patchText: patchInput,
                  },
            )
          }
        >
          {isProcessing ? (
            <LoaderCircle className="animate-spin" />
          ) : mode === "compare" ? (
            <GitCompareArrows />
          ) : (
            <Play />
          )}
          {isProcessing
            ? copy.processing
            : mode === "compare"
              ? copy.compare
              : copy.apply}
        </Button>
        {mode === "compare" ? (
          <Button
            variant="outline"
            size="sm"
            disabled={isProcessing}
            onClick={() => {
              setLeft(right);
              setRight(left);
              setLeftFormat(rightFormat);
              setRightFormat(leftFormat);
              clearCompareResult();
            }}
            aria-label={copy.swap}
          >
            <ArrowLeftRight />
            {copy.swap}
          </Button>
        ) : null}
        <Button
          variant="outline"
          size="sm"
          disabled={isProcessing}
          onClick={loadExample}
        >
          <BookOpen />
          {copy.example}
        </Button>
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
          disabled={!modeHasContent}
          onClick={clear}
          className="sm:ml-auto"
        >
          <Trash2 />
          {copy.clear}
        </Button>
      </div>

      <div className="bg-primary/5 text-muted-foreground border-b px-3 py-2 text-[11px] leading-5">
        {copy.normalizationNotice}
        {mode === "apply" ? ` ${copy.applyNotice}` : ""}
      </div>

      {mode === "compare" ? (
        <>
          <div className="grid border-b lg:grid-cols-2 lg:divide-x">
            <EditorPanel
              id="data-diff-left"
              title={copy.leftInput}
              value={left}
              format={leftFormat}
              placeholder={copy.leftPlaceholder}
              copy={copy}
              formatNames={formatNames}
              disabled={isProcessing}
              onValueChange={(value) => {
                setLeft(value);
                clearCompareResult();
              }}
              onFormatChange={(format) => {
                setLeftFormat(format);
                clearCompareResult();
              }}
            />
            <EditorPanel
              id="data-diff-right"
              title={copy.rightInput}
              value={right}
              format={rightFormat}
              placeholder={copy.rightPlaceholder}
              copy={copy}
              formatNames={formatNames}
              disabled={isProcessing}
              onValueChange={(value) => {
                setRight(value);
                clearCompareResult();
              }}
              onFormatChange={(format) => {
                setRightFormat(format);
                clearCompareResult();
              }}
              className="border-t lg:border-t-0"
            />
          </div>

          <section className="bg-card flex min-h-80 flex-1 flex-col">
            <div className="bg-muted/35 flex min-h-10 flex-wrap items-center gap-1 border-b px-2 py-1">
              {(
                [
                  ["data", copy.dataDiff, compareResult?.dataDiff.length ?? 0],
                  [
                    "structure",
                    copy.structureDiff,
                    compareResult?.structureDiff.length ?? 0,
                  ],
                  ["patch", copy.jsonPatch, compareResult?.patch.length ?? 0],
                ] as const
              ).map(([tab, label, count]) => (
                <Button
                  key={tab}
                  variant={resultTab === tab ? "secondary" : "ghost"}
                  size="sm"
                  onClick={() => setResultTab(tab)}
                  aria-pressed={resultTab === tab}
                >
                  {label}
                  <span className="bg-muted rounded-full px-1.5 font-mono text-[10px]">
                    {count}
                  </span>
                </Button>
              ))}
              {compareResult ? (
                <span className="text-muted-foreground ml-1 text-[11px]">
                  {(resultTab === "data"
                    ? compareResult.dataDiff.length
                    : resultTab === "structure"
                      ? compareResult.structureDiff.length
                      : compareResult.patch.length) === 0
                    ? copy.noDifferences
                    : `${
                        resultTab === "data"
                          ? compareResult.dataDiff.length
                          : resultTab === "structure"
                            ? compareResult.structureDiff.length
                            : compareResult.patch.length
                      } ${copy.differences}`}
                </span>
              ) : null}
              {resultTab === "patch" ? (
                <div className="ml-auto flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={!compareResult}
                    onClick={() =>
                      void copyText(compareResult?.patchText ?? "")
                    }
                  >
                    <Clipboard />
                    {copy.copy}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={!compareResult}
                    onClick={() =>
                      compareResult &&
                      download(
                        compareResult.patchText,
                        compareResult.fileName,
                        compareResult.mimeType,
                      )
                    }
                  >
                    <Download />
                    {copy.download}
                  </Button>
                </div>
              ) : null}
            </div>
            <div className="relative flex-1">
              {!compareResult ? (
                <div className="text-muted-foreground flex min-h-72 items-center justify-center text-xs">
                  {copy.outputPlaceholder}
                </div>
              ) : resultTab === "data" ? (
                <DiffList entries={compareResult.dataDiff} copy={copy} />
              ) : resultTab === "structure" ? (
                <DiffList
                  entries={compareResult.structureDiff}
                  copy={copy}
                  structure
                />
              ) : (
                <>
                  <span id="data-diff-patch-result-label" className="sr-only">
                    {copy.jsonPatch}
                  </span>
                  <CodeEditor
                    value={compareResult.patchText}
                    readOnly
                    language={getDataFormatLanguage("json")}
                    languageName="json"
                    ariaLabelledBy="data-diff-patch-result-label"
                    className="min-h-72"
                  />
                </>
              )}
            </div>
          </section>
        </>
      ) : (
        <div className="grid flex-1 lg:grid-cols-3 lg:divide-x">
          <EditorPanel
            id="data-diff-base"
            title={copy.baseInput}
            value={base}
            format={baseFormat}
            placeholder={copy.basePlaceholder}
            copy={copy}
            formatNames={formatNames}
            disabled={isProcessing}
            onValueChange={(value) => {
              setBase(value);
              clearPatchResult();
            }}
            onFormatChange={(format) => {
              setBaseFormat(format);
              clearPatchResult();
            }}
          />
          <EditorPanel
            id="data-diff-patch"
            title={copy.patchInput}
            value={patchInput}
            format="json"
            placeholder={copy.patchPlaceholder}
            copy={copy}
            formatNames={formatNames}
            disabled={isProcessing}
            onValueChange={(value) => {
              setPatchInput(value);
              clearPatchResult();
            }}
            className="border-t lg:border-t-0"
          />
          <EditorPanel
            id="data-diff-result"
            title={copy.result}
            value={patchResult?.text ?? ""}
            format={patchResult?.format ?? baseFormat}
            placeholder={copy.outputPlaceholder}
            copy={copy}
            formatNames={formatNames}
            disabled={isProcessing}
            readOnly
            actions={
              <>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={!patchResult}
                  aria-label={copy.copy}
                  onClick={() => void copyText(patchResult?.text ?? "")}
                >
                  <Clipboard />
                  <span className="hidden sm:inline">{copy.copy}</span>
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={!patchResult}
                  aria-label={copy.download}
                  onClick={() =>
                    patchResult &&
                    download(
                      patchResult.text,
                      patchResult.fileName,
                      patchResult.mimeType,
                    )
                  }
                >
                  <Download />
                  <span className="hidden sm:inline">{copy.download}</span>
                </Button>
              </>
            }
            className="border-t lg:border-t-0"
          />
        </div>
      )}

      {isProcessing ? (
        <div
          className="bg-background/75 fixed inset-0 z-40 flex items-center justify-center backdrop-blur-[1px]"
          aria-live="polite"
        >
          <div className="bg-card text-muted-foreground flex items-center gap-2 rounded-[4px] border px-4 py-3 text-[13px] shadow-lg">
            <LoaderCircle className="text-primary size-4 animate-spin" />
            {copy.processing}
          </div>
        </div>
      ) : null}
      {error ? (
        <div
          role="alert"
          className="border-destructive/25 bg-destructive/8 text-destructive fixed right-3 bottom-3 left-3 z-50 flex items-start gap-2 rounded-[4px] border px-3 py-2 text-xs leading-5 shadow-lg md:left-auto md:max-w-xl"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <span className="min-w-0 break-words">{error}</span>
        </div>
      ) : null}
    </div>
  );
}
