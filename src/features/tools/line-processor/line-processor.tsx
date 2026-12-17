"use client";

import * as React from "react";
import { toast } from "sonner";
import { useToolExecutionHistory } from "@/components/layout/tool-history-provider";
import { useToolPresetAdapter } from "@/components/layout/tool-workspace-provider";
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
import type { Locale } from "@/lib/i18n/config";
import {
  lineProcessorCopyFor,
  lineProcessorOperationLabelsFor,
} from "@/lib/i18n/tool-copy/line-processor";
import { textToolSharedCopyFor } from "@/lib/i18n/tool-copy/text-tool-shared";
import type { ToolExecutor } from "@/lib/tools/types";
import type {
  LineTransformOptions,
  TextToolRequest,
  TextToolResponse,
} from "@/lib/tools/text/types";
import {
  copyText,
  downloadText,
  InputPanel,
  OutputPanel,
  useTextToolExecution,
} from "../text/text-tool-shared";

type LineOperation = LineTransformOptions["operation"];
const example = "line10\nline2\nAda\nLinus\nAda\n\nline1\n";

export function LineProcessor({
  locale,
  executor,
}: {
  locale: Locale;
  executor?: ToolExecutor<TextToolRequest, TextToolResponse>;
}) {
  const uiCopy = lineProcessorCopyFor(locale);
  const operationLabels = lineProcessorOperationLabelsFor(locale);
  const sharedCopy = textToolSharedCopyFor(locale);
  const [input, setInput] = React.useState(example);
  const [inputWasImported, setInputWasImported] = React.useState(false);
  const [operation, setOperation] = React.useState<LineOperation>("sort");
  const [direction, setDirection] = React.useState<"ascending" | "descending">(
    "ascending",
  );
  const [query, setQuery] = React.useState("Ada");
  const [filterMode, setFilterMode] = React.useState<"include" | "exclude">(
    "include",
  );
  const [caseSensitive, setCaseSensitive] = React.useState(true);
  const [start, setStart] = React.useState(1);
  const [separator, setSeparator] = React.useState(". ");
  const [prefix, setPrefix] = React.useState("");
  const [suffix, setSuffix] = React.useState("");
  const [search, setSearch] = React.useState("Ada");
  const [replacement, setReplacement] = React.useState("Grace");

  const options = React.useMemo<LineTransformOptions>(() => {
    if (operation === "sort") return { operation, direction };
    if (operation === "filter")
      return { operation, query, mode: filterMode, caseSensitive };
    if (operation === "number") return { operation, start, separator };
    if (operation === "affix") return { operation, prefix, suffix };
    if (operation === "replace")
      return { operation, search, replacement, caseSensitive };
    return { operation };
  }, [
    caseSensitive,
    direction,
    filterMode,
    operation,
    prefix,
    query,
    replacement,
    search,
    separator,
    start,
    suffix,
  ]);
  const request = React.useMemo<TextToolRequest>(
    () => ({ kind: "lines", text: input, options, locale }),
    [input, locale, options],
  );
  const { result, error, processing } = useTextToolExecution(
    request,
    locale,
    executor,
  );
  const output = result?.kind === "text" ? result.text : "";
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  const recorded = React.useRef(new Set<string>());

  useToolPresetAdapter({
    kind: "line-processor",
    version: 1,
    capture: () => ({ operation, direction, filterMode, caseSensitive, start }),
    apply: (value) => {
      if (!value || typeof value !== "object") return false;
      const next = value as Record<string, unknown>;
      if (
        typeof next.operation !== "string" ||
        !(next.operation in operationLabels)
      )
        return false;
      setOperation(next.operation as LineOperation);
      if (next.direction === "ascending" || next.direction === "descending")
        setDirection(next.direction);
      if (next.filterMode === "include" || next.filterMode === "exclude")
        setFilterMode(next.filterMode);
      if (typeof next.caseSensitive === "boolean")
        setCaseSensitive(next.caseSensitive);
      if (typeof next.start === "number" && Number.isInteger(next.start))
        setStart(next.start);
      return true;
    },
  });

  React.useEffect(
    () =>
      registerRestore({
        kind: "line-processor",
        hasContent: () => Boolean(input || output),
        restore: (snapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "line-processor" ||
            !snapshot.state ||
            typeof snapshot.state !== "object"
          )
            return;
          const state = snapshot.state as Record<string, unknown>;
          if (
            typeof state.text !== "string" ||
            !state.options ||
            typeof state.options !== "object"
          )
            return;
          const restored = state.options as LineTransformOptions;
          setInput(state.text);
          setInputWasImported(false);
          setOperation(restored.operation);
          if (restored.operation === "sort") setDirection(restored.direction);
          if (restored.operation === "filter") {
            setQuery(restored.query);
            setFilterMode(restored.mode);
            setCaseSensitive(restored.caseSensitive);
          }
          if (restored.operation === "number") {
            setStart(restored.start);
            setSeparator(restored.separator);
          }
          if (restored.operation === "affix") {
            setPrefix(restored.prefix);
            setSuffix(restored.suffix);
          }
          if (restored.operation === "replace") {
            setSearch(restored.search);
            setReplacement(restored.replacement);
            setCaseSensitive(restored.caseSensitive);
          }
        },
      }),
    [input, output, registerRestore],
  );

  function recordExport() {
    if (inputWasImported) return;
    const signature = JSON.stringify([input, options, output]);
    if (recorded.current.has(signature)) return;
    recorded.current.add(signature);
    void recordSuccess({
      action: "transform",
      startedAt: Date.now(),
      input: request,
      output: { text: output },
      detail: `${input.length.toLocaleString()} chars · ${operationLabels[operation]}`,
      snapshot: {
        version: 1,
        kind: "line-processor",
        state: { text: input, options, output },
      },
    });
  }
  async function copy() {
    if (await copyText(output, locale)) recordExport();
  }
  function download() {
    downloadText(output, "processed-lines.txt");
    recordExport();
    toast.success(sharedCopy.downloaded);
  }

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-card flex flex-wrap items-center gap-2 border-b p-2 text-xs">
        <label className="inline-flex items-center gap-1">
          <span className="shrink-0">{uiCopy.operation}</span>
          <Select
            value={operation}
            onValueChange={(value) => setOperation(value as LineOperation)}
          >
            <SelectTrigger aria-label={uiCopy.operation} controlSize="sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(Object.keys(operationLabels) as LineOperation[]).map((item) => (
                <SelectItem key={item} value={item}>
                  {operationLabels[item]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>
        {operation === "sort" ? (
          <Select
            value={direction}
            onValueChange={(value) => setDirection(value as typeof direction)}
          >
            <SelectTrigger aria-label={uiCopy.sortDirection} controlSize="sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ascending">{uiCopy.ascending}</SelectItem>
              <SelectItem value="descending">{uiCopy.descending}</SelectItem>
            </SelectContent>
          </Select>
        ) : null}
        {operation === "filter" ? (
          <>
            <Input
              aria-label={uiCopy.filterText}
              className="w-40"
              controlSize="sm"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            <Select
              value={filterMode}
              onValueChange={(value) =>
                setFilterMode(value as typeof filterMode)
              }
            >
              <SelectTrigger aria-label={uiCopy.filterMode} controlSize="sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="include">{uiCopy.includeMatches}</SelectItem>
                <SelectItem value="exclude">{uiCopy.excludeMatches}</SelectItem>
              </SelectContent>
            </Select>
          </>
        ) : null}
        {operation === "number" ? (
          <>
            <Input
              type="number"
              aria-label={uiCopy.startingNumber}
              className="w-24"
              controlSize="sm"
              value={start}
              onChange={(event) => setStart(Number(event.target.value))}
            />
            <Input
              aria-label={uiCopy.numberSeparator}
              className="w-28"
              controlSize="sm"
              value={separator}
              onChange={(event) => setSeparator(event.target.value)}
            />
          </>
        ) : null}
        {operation === "affix" ? (
          <>
            <Input
              aria-label={uiCopy.prefix}
              className="w-36"
              controlSize="sm"
              placeholder={uiCopy.prefix}
              value={prefix}
              onChange={(event) => setPrefix(event.target.value)}
            />
            <Input
              aria-label={uiCopy.suffix}
              className="w-36"
              controlSize="sm"
              placeholder={uiCopy.suffix}
              value={suffix}
              onChange={(event) => setSuffix(event.target.value)}
            />
          </>
        ) : null}
        {operation === "replace" ? (
          <>
            <Input
              aria-label={uiCopy.searchText}
              className="w-36"
              controlSize="sm"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <Input
              aria-label={uiCopy.replaceWith}
              className="w-36"
              controlSize="sm"
              value={replacement}
              onChange={(event) => setReplacement(event.target.value)}
            />
          </>
        ) : null}
        {operation === "filter" || operation === "replace" ? (
          <label className={compactCheckboxLabelClasses}>
            <Checkbox
              aria-label={uiCopy.caseSensitive}
              checked={caseSensitive}
              onCheckedChange={(checked) => setCaseSensitive(checked === true)}
            />
            <span>{uiCopy.caseSensitive}</span>
          </label>
        ) : null}
      </div>
      <div className="grid flex-1 lg:grid-cols-2 lg:divide-x">
        <InputPanel
          locale={locale}
          value={input}
          onChange={(value) => {
            setInput(value);
            setInputWasImported(false);
          }}
          onImport={(value) => {
            setInput(value);
            setInputWasImported(true);
          }}
          workspacePersistenceDisabled={inputWasImported}
          onExample={() => {
            setInput(example);
            setInputWasImported(false);
          }}
        />
        <OutputPanel
          locale={locale}
          value={output}
          error={error}
          processing={processing}
          onCopy={() => void copy()}
          onDownload={download}
          label={operationLabels[operation]}
        />
      </div>
    </div>
  );
}
