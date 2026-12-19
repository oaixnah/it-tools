"use client";

import {
  AlertCircle,
  ArrowDownAZ,
  BookOpen,
  CheckCircle2,
  Clipboard,
  Download,
  FileText,
  FileUp,
  ListTree,
  LoaderCircle,
  Minimize2,
  Repeat2,
  Search,
  Sparkles,
  Trash2,
  Wrench,
  X,
} from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { WorkspaceCodeEditor as CodeEditor } from "@/features/tools/workspace-fields";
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
import { copyText } from "@/lib/clipboard";
import type { Locale } from "@/lib/i18n/config";
import { dataFormatSharedCopyFor } from "@/lib/i18n/tool-copy/data-format-shared";
import type {
  DataFormatterDictionary,
  JsonExplorerDictionary,
} from "@/lib/i18n/dictionaries";
import { dataFormatExamples } from "@/lib/tools/data-format/examples";
import {
  getStructuredDataFileAccept,
  readStructuredDataFile,
  structuredDataFileMetadata,
  type StructuredDataFileReadError,
} from "@/lib/tools/data-format/file-import";
import type {
  DataFormat,
  DataOperation,
  DataTransformInput,
  DataTransformOutput,
  StructuredDataFormat,
} from "@/lib/tools/data-format/types";
import type { ToolExecutor } from "@/lib/tools/types";
import { cn } from "@/lib/utils";
import { downloadParts } from "../download-shared";
import { getDataFormatLanguage } from "./editor-language";
import { JsonTree } from "./json-tree";
import { dataWorkerExecutor } from "./worker-executor";
import { ToolErrorAlert } from "../tool-feedback-shared";

interface DataFormatterHistoryState {
  input: string;
  targetFormat: DataFormat;
  result: DataTransformOutput | null;
  operation: DataOperation;
  queryExpression: string;
  outputView: "text" | "tree";
}

const structuredDataFormats: StructuredDataFormat[] = [
  "json",
  "yaml",
  "xml",
  "toml",
  "ini",
  "properties",
];

const conversionTargets = Object.fromEntries([
  ...structuredDataFormats.map((source) => [
    source,
    [
      ...structuredDataFormats.filter((target) => target !== source),
      ...(source === "json" ? (["csv", "tsv"] as DataFormat[]) : []),
    ],
  ]),
  ["csv", ["json"]],
  ["tsv", ["json"]],
]) as Record<DataFormat, DataFormat[]>;

export function DataFormatter({
  sourceFormat,
  locale,
  copy,
  formatNames,
  jsonExplorerCopy,
  executor = dataWorkerExecutor,
}: {
  sourceFormat: StructuredDataFormat;
  locale: Locale;
  copy: DataFormatterDictionary;
  formatNames: Record<DataFormat, string>;
  jsonExplorerCopy?: JsonExplorerDictionary;
  executor?: ToolExecutor<DataTransformInput, DataTransformOutput>;
}) {
  const sharedCopy = dataFormatSharedCopyFor(locale);
  const targets = conversionTargets[sourceFormat];
  const [targetFormat, setTargetFormat] = React.useState<DataFormat>(
    targets[0],
  );
  const [input, setInput] = React.useState("");
  const [result, setResult] = React.useState<DataTransformOutput | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [isProcessing, setIsProcessing] = React.useState(false);
  const [outputView, setOutputView] = React.useState<"text" | "tree">("text");
  const [queryExpression, setQueryExpression] = React.useState("$");
  const [mobilePanel, setMobilePanel] = React.useState<"input" | "output">(
    "input",
  );
  const [resultInput, setResultInput] = React.useState<string | null>(null);
  const [fileError, setFileError] = React.useState<string | null>(null);
  const [inputWasImported, setInputWasImported] = React.useState(false);
  const [isDraggingFile, setIsDraggingFile] = React.useState(false);
  const [pendingFileText, setPendingFileText] = React.useState<string | null>(
    null,
  );
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [lastOperation, setLastOperation] =
    React.useState<DataOperation>("format");
  const abortController = React.useRef<AbortController | null>(null);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  const output = result?.text ?? "";
  const hasMeaningfulInput = Boolean(input.trim());
  const hasAnyInput = input.length > 0;
  const canQuery = hasMeaningfulInput && Boolean(queryExpression.trim());
  const outputFormat = result?.format ?? sourceFormat;
  const inputLabelId = `${sourceFormat}-input-label`;
  const outputLabelId = `${sourceFormat}-output-label`;
  const fileMetadata = structuredDataFileMetadata[sourceFormat];

  useToolPresetAdapter({
    kind: `data-format:${sourceFormat}`,
    version: 1,
    capture: () => ({ targetFormat, outputView }),
    apply: (value) => {
      if (!value || typeof value !== "object") return false;
      const preset = value as Record<string, unknown>;
      if (
        typeof preset.targetFormat !== "string" ||
        !targets.includes(preset.targetFormat as DataFormat) ||
        (preset.outputView !== "text" && preset.outputView !== "tree")
      ) {
        return false;
      }
      setTargetFormat(preset.targetFormat as DataFormat);
      setOutputView(preset.outputView);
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
        kind: `data-format:${sourceFormat}`,
        hasContent: () => Boolean(input || result),
        restore: (snapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== `data-format:${sourceFormat}` ||
            !snapshot.state ||
            typeof snapshot.state !== "object"
          ) {
            return;
          }
          const state = snapshot.state as Partial<DataFormatterHistoryState>;
          if (
            typeof state.input !== "string" ||
            typeof state.queryExpression !== "string" ||
            !state.targetFormat ||
            !state.operation ||
            !state.outputView
          ) {
            return;
          }
          abortController.current?.abort();
          setInput(state.input);
          setInputWasImported(false);
          setTargetFormat(state.targetFormat);
          setResult(state.result ?? null);
          setResultInput(state.result ? state.input : null);
          setLastOperation(state.operation);
          setQueryExpression(state.queryExpression);
          setOutputView(state.outputView);
          setError(null);
          setIsProcessing(false);
        },
      }),
    [input, registerRestore, result, sourceFormat],
  );

  async function run(
    operation: DataOperation,
    requestedView?: "text" | "tree",
  ) {
    abortController.current?.abort();
    const controller = new AbortController();
    const inputSnapshot = input;
    const inputWasImportedSnapshot = inputWasImported;
    abortController.current = controller;
    setLastOperation(operation);
    setIsProcessing(true);
    setError(null);
    const startedAt = Date.now();

    const execution = await executor.execute(
      {
        text: input,
        sourceFormat,
        operation,
        targetFormat: operation === "convert" ? targetFormat : undefined,
        queryExpression: operation === "query" ? queryExpression : undefined,
      },
      { signal: controller.signal },
    );

    if (abortController.current !== controller) return;

    setIsProcessing(false);
    abortController.current = null;

    if (execution.ok) {
      const nextResult = operation === "validate" ? null : execution.value;
      const nextView =
        requestedView ??
        (execution.value.format !== "json" ? "text" : outputView);
      if (!inputWasImportedSnapshot)
        void recordSuccess({
          action: operation,
          startedAt,
          input: {
            text: inputSnapshot,
            sourceFormat,
            operation,
            targetFormat: operation === "convert" ? targetFormat : undefined,
            queryExpression:
              operation === "query" ? queryExpression : undefined,
          },
          output: execution.value,
          detail: `${inputSnapshot.length.toLocaleString()} chars`,
          snapshot: {
            version: 1,
            kind: `data-format:${sourceFormat}`,
            state: {
              input: inputSnapshot,
              targetFormat,
              result: nextResult,
              operation,
              queryExpression,
              outputView: nextView,
            } satisfies DataFormatterHistoryState,
          },
        });
      if (operation === "validate") {
        toast.success(copy.validationSuccess, {
          icon: <CheckCircle2 className="size-4" />,
        });
      } else {
        setResult(execution.value);
        setResultInput(inputSnapshot);
        setMobilePanel("output");
        if (requestedView) {
          setOutputView(requestedView);
        } else if (execution.value.format !== "json") {
          setOutputView("text");
        }
      }
      return;
    }

    const location = execution.error.location
      ? ` (${copy.line} ${execution.error.location.line}, ${copy.column} ${execution.error.location.column})`
      : "";

    switch (execution.error.code) {
      case "EMPTY_INPUT":
        setError(copy.emptyError);
        break;
      case "CANCELLED":
        setError(copy.cancelled);
        break;
      case "INVALID_EXPRESSION":
        setError(
          `${jsonExplorerCopy?.invalidQuery ?? copy.invalidError}: ${execution.error.message}`,
        );
        break;
      case "UNSUPPORTED_VALUE":
        setError(
          `${copy.unsupportedError}: ${execution.error.message}${location}`,
        );
        break;
      default:
        setError(`${copy.invalidError}: ${execution.error.message}${location}`);
    }
  }

  function showTree() {
    if (
      result?.format === "json" &&
      result.jsonValue !== undefined &&
      resultInput === input
    ) {
      setOutputView("tree");
      return;
    }
    void run("inspect", "tree");
  }

  function cancel() {
    abortController.current?.abort();
  }

  function clear() {
    abortController.current?.abort();
    abortController.current = null;
    setInput("");
    setResult(null);
    setResultInput(null);
    setError(null);
    setFileError(null);
    setInputWasImported(false);
    setPendingFileText(null);
    setIsProcessing(false);
    setOutputView("text");
    setQueryExpression("$");
    setMobilePanel("input");
  }

  function loadExample() {
    abortController.current?.abort();
    abortController.current = null;
    setInput(dataFormatExamples[sourceFormat]);
    setResult(null);
    setResultInput(null);
    setError(null);
    setFileError(null);
    setInputWasImported(false);
    setIsProcessing(false);
    setOutputView("text");
  }

  function replaceInputWithFile(text: string) {
    abortController.current?.abort();
    abortController.current = null;
    setInput(text);
    setResult(null);
    setResultInput(null);
    setError(null);
    setFileError(null);
    setInputWasImported(true);
    setIsProcessing(false);
    setOutputView("text");
    setMobilePanel("input");
  }

  function fileErrorCopy(fileReadError: StructuredDataFileReadError) {
    if (fileReadError === "TOO_MANY_FILES") return copy.oneFileOnly;
    if (fileReadError === "UNSUPPORTED_FILE") return copy.unsupportedFile;
    if (fileReadError === "FILE_TOO_LARGE") return copy.fileTooLarge;
    if (fileReadError === "INVALID_UTF8") return copy.invalidUtf8;
    return copy.fileReadError;
  }

  async function importFiles(files: readonly File[]) {
    setFileError(null);
    const imported = await readStructuredDataFile(files, sourceFormat);
    if (!imported.ok) {
      setFileError(fileErrorCopy(imported.error));
      return;
    }
    if (input.length > 0) {
      setPendingFileText(imported.text);
      return;
    }
    replaceInputWithFile(imported.text);
  }

  async function copyOutput() {
    if (!output) return;
    await copyText(output, locale);
  }

  function downloadOutput() {
    if (!output || !result) return;

    downloadParts(
      [output],
      `${result.mimeType};charset=utf-8`,
      result.fileName,
    );
    toast.success(copy.downloadSuccess);
  }

  function isRunning(operation: DataOperation) {
    return isProcessing && lastOperation === operation;
  }

  return (
    <div className="bg-background flex min-h-[calc(100svh-6rem)] max-w-full min-w-0 flex-col border-b">
      <div className="bg-card relative h-[52px] w-full max-w-full min-w-0 overflow-x-auto border-b sm:h-auto sm:overflow-visible">
        <div className="absolute inset-y-0 left-0 flex w-max items-center gap-1 px-2 py-1.5 sm:static sm:min-h-10 sm:w-full sm:flex-wrap">
          <Button
            size="sm"
            onClick={() => void run("format")}
            disabled={isProcessing || !hasMeaningfulInput}
            aria-label={copy.format}
          >
            {isRunning("format") ? (
              <LoaderCircle className="animate-spin" />
            ) : (
              <Sparkles />
            )}
            {isRunning("format") ? copy.processing : copy.format}
          </Button>
          {sourceFormat === "json" ? (
            <>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void run("minify")}
                disabled={isProcessing || !hasMeaningfulInput}
                aria-label={copy.minify}
              >
                {isRunning("minify") ? (
                  <LoaderCircle className="animate-spin" />
                ) : (
                  <Minimize2 />
                )}
                {isRunning("minify") ? copy.processing : copy.minify}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void run("sort")}
                disabled={isProcessing || !hasMeaningfulInput}
                aria-label={copy.sortKeys}
              >
                {isRunning("sort") ? (
                  <LoaderCircle className="animate-spin" />
                ) : (
                  <ArrowDownAZ />
                )}
                {isRunning("sort") ? copy.processing : copy.sortKeys}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void run("repair")}
                disabled={isProcessing || !hasMeaningfulInput}
                aria-label={copy.repair}
              >
                {isRunning("repair") ? (
                  <LoaderCircle className="animate-spin" />
                ) : (
                  <Wrench />
                )}
                {isRunning("repair") ? copy.processing : copy.repair}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void run("escape")}
                disabled={isProcessing || !hasAnyInput}
                aria-label={copy.escape}
              >
                <FileText />
                {copy.escape}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void run("unescape")}
                disabled={isProcessing || !hasMeaningfulInput}
                aria-label={copy.unescape}
              >
                <FileText />
                {copy.unescape}
              </Button>
            </>
          ) : null}
          <Button
            variant="outline"
            size="sm"
            onClick={() => void run("validate")}
            disabled={isProcessing || !hasMeaningfulInput}
            aria-label={copy.validate}
          >
            {isRunning("validate") ? (
              <LoaderCircle className="animate-spin" />
            ) : (
              <CheckCircle2 />
            )}
            {isRunning("validate") ? copy.processing : copy.validate}
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={loadExample}
            disabled={isProcessing}
            aria-label={copy.example}
          >
            <BookOpen />
            {copy.example}
          </Button>

          <div className="flex items-stretch overflow-hidden rounded-[4px] border">
            <label
              htmlFor={`${sourceFormat}-target-format`}
              className="sr-only"
            >
              {copy.targetFormat}
            </label>
            <Select
              value={targetFormat}
              onValueChange={(value) => setTargetFormat(value as DataFormat)}
              disabled={isProcessing}
            >
              <SelectTrigger
                id={`${sourceFormat}-target-format`}
                aria-label={copy.targetFormat}
                className="rounded-none border-0 px-2 text-[11px] font-medium shadow-none"
                controlSize="sm"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {targets.map((format) => (
                  <SelectItem key={format} value={format}>
                    {formatNames[format]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void run("convert")}
              disabled={isProcessing || !hasMeaningfulInput}
              className="h-full rounded-none border-l"
              aria-label={`${copy.convert} ${formatNames[targetFormat]}`}
            >
              {isRunning("convert") ? (
                <LoaderCircle className="animate-spin" />
              ) : (
                <Repeat2 />
              )}
              {isRunning("convert")
                ? copy.processing
                : `${copy.convert} → ${formatNames[targetFormat]}`}
            </Button>
          </div>

          {isProcessing ? (
            <Button variant="outline" size="sm" onClick={cancel}>
              <X />
              {copy.cancel}
            </Button>
          ) : null}
          <Button
            variant="ghost"
            size="sm"
            onClick={clear}
            disabled={!input && !output && !error && !fileError}
            className="sm:ml-auto"
          >
            <Trash2 />
            {copy.clear}
          </Button>
        </div>
      </div>

      {jsonExplorerCopy ? (
        <form
          className="bg-card flex flex-wrap items-center gap-2 border-b px-2 py-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (!isProcessing && canQuery) void run("query");
          }}
        >
          <label
            htmlFor={`${sourceFormat}-query-expression`}
            className="text-muted-foreground text-[11px] font-semibold tracking-wide uppercase"
          >
            {jsonExplorerCopy.queryLabel}
          </label>
          <Input
            id={`${sourceFormat}-query-expression`}
            value={queryExpression}
            onChange={(event) => {
              setQueryExpression(event.target.value);
              if (error) setError(null);
            }}
            placeholder={jsonExplorerCopy.queryPlaceholder}
            disabled={isProcessing}
            className="min-w-[14rem] flex-1 font-mono"
          />
          <Button
            type="submit"
            variant="outline"
            size="sm"
            disabled={isProcessing || !canQuery}
          >
            {isRunning("query") ? (
              <LoaderCircle className="animate-spin" />
            ) : (
              <Search />
            )}
            {isRunning("query") ? copy.processing : jsonExplorerCopy.query}
          </Button>
        </form>
      ) : null}

      <div
        className="bg-card grid grid-cols-2 border-b p-1 lg:hidden"
        role="tablist"
        aria-label={
          sourceFormat === "json" ? "Editor panels" : "Formatter panels"
        }
      >
        <Button
          role="tab"
          size="sm"
          variant={mobilePanel === "input" ? "secondary" : "ghost"}
          aria-selected={mobilePanel === "input"}
          onClick={() => setMobilePanel("input")}
        >
          {copy.input}
        </Button>
        <Button
          role="tab"
          size="sm"
          variant={mobilePanel === "output" ? "secondary" : "ghost"}
          aria-selected={mobilePanel === "output"}
          onClick={() => setMobilePanel("output")}
        >
          {copy.output}
          {output ? (
            <span
              className="bg-primary ml-1 size-1.5 rounded-full"
              aria-hidden="true"
            />
          ) : null}
        </Button>
      </div>

      <div className="grid flex-1 lg:grid-cols-2 lg:divide-x">
        <section
          className={cn(
            "min-h-[360px] min-w-0 flex-col lg:min-h-0",
            mobilePanel === "input" ? "flex" : "hidden lg:flex",
          )}
        >
          <div className="bg-muted/35 flex min-h-10 items-center justify-between border-b px-3 sm:min-h-9">
            <span
              id={inputLabelId}
              className="text-[11px] font-semibold tracking-wide uppercase"
            >
              {copy.input} · {formatNames[sourceFormat]}
            </span>
            <span className="text-muted-foreground font-mono text-[10px] tabular-nums">
              {input.length.toLocaleString()} {copy.characters}
            </span>
          </div>
          <div
            className={cn(
              "bg-card flex min-h-12 flex-wrap items-center gap-x-2 gap-y-1 border-b border-dashed px-3 py-2 transition-colors",
              isDraggingFile && "border-primary bg-primary/5",
            )}
            data-testid={`${sourceFormat}-file-drop-zone`}
            onDragEnter={(event) => {
              event.preventDefault();
              setIsDraggingFile(true);
            }}
            onDragOver={(event) => {
              event.preventDefault();
              event.dataTransfer.dropEffect = "copy";
              setIsDraggingFile(true);
            }}
            onDragLeave={(event) => {
              const relatedTarget = event.relatedTarget;
              if (
                !(relatedTarget instanceof Node) ||
                !event.currentTarget.contains(relatedTarget)
              ) {
                setIsDraggingFile(false);
              }
            }}
            onDrop={(event) => {
              event.preventDefault();
              setIsDraggingFile(false);
              void importFiles(Array.from(event.dataTransfer.files));
            }}
          >
            <FileUp className="text-muted-foreground size-4 shrink-0" />
            <div className="min-w-40 flex-1">
              <p className="text-xs font-medium">
                {copy.dropFile} · {fileMetadata.extensions.join(" / ")}
              </p>
              <p className="text-muted-foreground mt-0.5 text-[10px] leading-4">
                {copy.fileRequirements}
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => fileInputRef.current?.click()}
              disabled={isProcessing}
            >
              {copy.importFile}
            </Button>
            <input
              ref={fileInputRef}
              className="sr-only"
              type="file"
              accept={getStructuredDataFileAccept(sourceFormat)}
              aria-label={`${copy.importFile} · ${formatNames[sourceFormat]}`}
              onChange={(event) => {
                const files = Array.from(event.target.files ?? []);
                event.target.value = "";
                if (files.length) void importFiles(files);
              }}
            />
            {fileError ? (
              <ToolErrorAlert variant="compact" className="basis-full">
                {fileError}
              </ToolErrorAlert>
            ) : null}
          </div>
          <CodeEditor
            value={input}
            onChange={(value) => {
              setInput(value);
              setInputWasImported(false);
              if (error) setError(null);
              if (fileError) setFileError(null);
            }}
            language={getDataFormatLanguage(sourceFormat)}
            languageName={sourceFormat}
            ariaLabelledBy={inputLabelId}
            placeholder={copy.inputPlaceholder}
            historyControls={{
              label: copy.editHistory,
              undo: copy.undo,
              redo: copy.redo,
            }}
            workspacePersistenceDisabled={inputWasImported}
            className="min-h-[324px] flex-1 lg:min-h-0"
          />
        </section>

        <section
          className={cn(
            "min-h-[360px] min-w-0 flex-col border-t lg:min-h-0 lg:border-t-0",
            mobilePanel === "output" ? "flex" : "hidden lg:flex",
          )}
        >
          <div className="bg-muted/35 flex min-h-10 items-center justify-between border-b px-3 sm:min-h-9">
            <span
              id={outputLabelId}
              className="text-[11px] font-semibold tracking-wide uppercase"
            >
              {copy.output} · {formatNames[outputFormat]}
            </span>
            <div className="flex items-center gap-1">
              {jsonExplorerCopy ? (
                <div className="border-border mr-1 flex overflow-hidden rounded-[4px] border">
                  <Button
                    variant={outputView === "text" ? "secondary" : "ghost"}
                    size="sm"
                    onClick={() => setOutputView("text")}
                    disabled={isProcessing}
                    aria-pressed={outputView === "text"}
                    aria-label={jsonExplorerCopy.textView}
                    className="rounded-none"
                  >
                    <FileText />
                    <span className="hidden sm:inline">
                      {jsonExplorerCopy.textView}
                    </span>
                  </Button>
                  <Button
                    variant={outputView === "tree" ? "secondary" : "ghost"}
                    size="sm"
                    onClick={showTree}
                    disabled={isProcessing || !hasMeaningfulInput}
                    aria-pressed={outputView === "tree"}
                    aria-label={jsonExplorerCopy.treeView}
                    className="rounded-none border-l"
                  >
                    <ListTree />
                    <span className="hidden sm:inline">
                      {jsonExplorerCopy.treeView}
                    </span>
                  </Button>
                </div>
              ) : null}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => void copyOutput()}
                disabled={!output}
                aria-label={copy.copy}
              >
                <Clipboard />
                <span className="hidden sm:inline">{copy.copy}</span>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={downloadOutput}
                disabled={!output}
                aria-label={copy.download}
              >
                <Download />
                <span className="hidden sm:inline">{copy.download}</span>
              </Button>
            </div>
          </div>
          <div className="relative flex flex-1 flex-col">
            {result?.warnings?.length ? (
              <div
                className="border-b bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200"
                role="status"
              >
                {result.warnings.map((warning) => (
                  <p key={`${warning.code}-${warning.message}`}>
                    {warning.message}
                  </p>
                ))}
              </div>
            ) : null}
            {jsonExplorerCopy &&
            outputView === "tree" &&
            result?.jsonValue !== undefined ? (
              <JsonTree copy={jsonExplorerCopy} value={result.jsonValue} />
            ) : (
              <CodeEditor
                value={output}
                readOnly
                language={getDataFormatLanguage(outputFormat)}
                languageName={outputFormat}
                ariaLabelledBy={outputLabelId}
                placeholder={copy.outputPlaceholder}
                className={cn(
                  "min-h-[324px] flex-1 lg:min-h-0",
                  error && "[&_.cm-content]:pb-20",
                )}
              />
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
              <ToolErrorAlert
                as="div"
                variant="bare"
                className="border-destructive/25 bg-destructive/8 absolute right-2 bottom-2 left-2 flex items-start gap-2 rounded-[4px] border px-2.5 py-2 text-xs leading-5"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <span className="min-w-0 break-words">{error}</span>
              </ToolErrorAlert>
            ) : null}
          </div>
        </section>
      </div>
      <Dialog
        open={pendingFileText !== null}
        onOpenChange={(open) => {
          if (!open) setPendingFileText(null);
        }}
      >
        <DialogContent closeLabel={sharedCopy.close} className="p-5">
          <DialogTitle>{copy.overwriteFileTitle}</DialogTitle>
          <DialogDescription className="mt-2">
            {copy.overwriteFileDescription}
          </DialogDescription>
          <div className="mt-5 flex justify-end gap-2">
            <DialogClose asChild>
              <Button variant="outline">{copy.cancel}</Button>
            </DialogClose>
            <Button
              onClick={() => {
                if (pendingFileText !== null) {
                  replaceInputWithFile(pendingFileText);
                }
                setPendingFileText(null);
              }}
            >
              {copy.replaceInput}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
