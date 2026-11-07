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
import type { ToolExecutor } from "@/lib/tools/types";
import type {
  LineTransformOptions,
  TextToolRequest,
  TextToolResponse,
} from "@/lib/tools/text/types";
import {
  commonLabels,
  copyText,
  downloadText,
  InputPanel,
  OutputPanel,
  useTextToolExecution,
} from "../text/text-tool-shared";

type LineOperation = LineTransformOptions["operation"];
const example = "line10\nline2\nAda\nLinus\nAda\n\nline1\n";
const operationLabels: Record<LineOperation, { zh: string; en: string }> = {
  sort: { zh: "行排序", en: "Sort lines" },
  deduplicate: { zh: "行去重", en: "Remove duplicates" },
  reverse: { zh: "反转行序", en: "Reverse lines" },
  filter: { zh: "筛选行", en: "Filter lines" },
  number: { zh: "添加编号", en: "Number lines" },
  affix: { zh: "前后缀", en: "Prefix / suffix" },
  "remove-blank": { zh: "清理空行", en: "Remove blank lines" },
  replace: { zh: "批量替换", en: "Replace text" },
};

export function LineProcessor({
  locale,
  executor,
}: {
  locale: Locale;
  executor?: ToolExecutor<TextToolRequest, TextToolResponse>;
}) {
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
      detail: `${input.length.toLocaleString()} chars · ${operationLabels[operation][locale]}`,
      snapshot: {
        version: 1,
        kind: "line-processor",
        state: { text: input, options, output },
      },
    });
  }
  async function copy() {
    try {
      await copyText(output, locale);
      recordExport();
    } catch {
      toast.error(locale === "zh" ? "复制失败" : "Copy failed");
    }
  }
  function download() {
    downloadText(output, "processed-lines.txt");
    recordExport();
    toast.success(commonLabels[locale].downloaded);
  }

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-card flex flex-wrap items-center gap-2 border-b p-2 text-xs">
        <label className="inline-flex items-center gap-1">
          <span className="shrink-0">
            {locale === "zh" ? "操作" : "Operation"}
          </span>
          <Select
            value={operation}
            onValueChange={(value) => setOperation(value as LineOperation)}
          >
            <SelectTrigger
              aria-label={locale === "zh" ? "操作" : "Operation"}
              controlSize="sm"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(Object.keys(operationLabels) as LineOperation[]).map((item) => (
                <SelectItem key={item} value={item}>
                  {operationLabels[item][locale]}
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
            <SelectTrigger
              aria-label={locale === "zh" ? "排序方向" : "Sort direction"}
              controlSize="sm"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ascending">
                {locale === "zh" ? "升序" : "Ascending"}
              </SelectItem>
              <SelectItem value="descending">
                {locale === "zh" ? "降序" : "Descending"}
              </SelectItem>
            </SelectContent>
          </Select>
        ) : null}
        {operation === "filter" ? (
          <>
            <Input
              aria-label={locale === "zh" ? "筛选文本" : "Filter text"}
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
              <SelectTrigger
                aria-label={locale === "zh" ? "筛选模式" : "Filter mode"}
                controlSize="sm"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="include">
                  {locale === "zh" ? "保留匹配行" : "Include matches"}
                </SelectItem>
                <SelectItem value="exclude">
                  {locale === "zh" ? "排除匹配行" : "Exclude matches"}
                </SelectItem>
              </SelectContent>
            </Select>
          </>
        ) : null}
        {operation === "number" ? (
          <>
            <Input
              type="number"
              aria-label={locale === "zh" ? "起始编号" : "Starting number"}
              className="w-24"
              controlSize="sm"
              value={start}
              onChange={(event) => setStart(Number(event.target.value))}
            />
            <Input
              aria-label={locale === "zh" ? "编号分隔符" : "Number separator"}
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
              aria-label={locale === "zh" ? "前缀" : "Prefix"}
              className="w-36"
              controlSize="sm"
              placeholder={locale === "zh" ? "前缀" : "Prefix"}
              value={prefix}
              onChange={(event) => setPrefix(event.target.value)}
            />
            <Input
              aria-label={locale === "zh" ? "后缀" : "Suffix"}
              className="w-36"
              controlSize="sm"
              placeholder={locale === "zh" ? "后缀" : "Suffix"}
              value={suffix}
              onChange={(event) => setSuffix(event.target.value)}
            />
          </>
        ) : null}
        {operation === "replace" ? (
          <>
            <Input
              aria-label={locale === "zh" ? "查找文本" : "Search text"}
              className="w-36"
              controlSize="sm"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <Input
              aria-label={locale === "zh" ? "替换为" : "Replace with"}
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
              aria-label={locale === "zh" ? "区分大小写" : "Case sensitive"}
              checked={caseSensitive}
              onCheckedChange={(checked) => setCaseSensitive(checked === true)}
            />
            <span>{locale === "zh" ? "区分大小写" : "Case sensitive"}</span>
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
          label={operationLabels[operation][locale]}
        />
      </div>
    </div>
  );
}
