"use client";

import {
  ArrowLeft,
  Clipboard,
  Download,
  FileUp,
  LoaderCircle,
  Play,
  Trash2,
  X,
} from "lucide-react";
import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { WorkspaceCodeEditor as CodeEditor } from "@/features/tools/workspace-fields";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { WorkspaceTextarea as Textarea } from "@/features/tools/workspace-fields";
import { useToolExecutionHistory } from "@/components/layout/tool-history-provider";
import { getDataFormatLanguage } from "@/features/tools/data-format/editor-language";
import { getEditorHistoryControls } from "@/features/tools/editor-history";
import { advancedTableWorkerExecutor } from "./advanced-worker-executor";
import type { DataFormat } from "@/lib/tools/data-format/types";
import type {
  JoinType,
  TabularArtifact,
  TabularColumnType,
  TabularDataset,
  TabularFormat,
  TabularTask,
  TabularTaskOutput,
} from "@/lib/tools/tabular/types";

const formats: TabularFormat[] = [
  "csv",
  "tsv",
  "json",
  "markdown",
  "sql",
  "xlsx",
];
const labels = {
  zh: {
    back: "基础查看",
    single: "清洗与转换",
    merge: "合并",
    split: "拆分",
    parse: "解析",
    input: "主数据",
    secondary: "第二数据源",
    source: "输入格式",
    export: "导出",
    file: "选择文件",
    table: "表格预览",
    column: "列",
    rename: "重命名",
    type: "类型",
    apply: "应用转换",
    remove: "删除列",
    left: "左移",
    right: "右移",
    dedupe: "按列去重",
    append: "追加",
    inner: "内连接",
    leftJoin: "左连接",
    full: "全连接",
    rows: "每份行数",
    group: "按列值",
    runSplit: "拆分",
    processing: "处理中…",
    cancel: "取消",
    copy: "复制",
    download: "下载",
    sheet: "工作表",
  },
  en: {
    back: "Basic viewer",
    single: "Clean & convert",
    merge: "Merge",
    split: "Split",
    parse: "Parse",
    input: "Primary data",
    secondary: "Second source",
    source: "Input format",
    export: "Export",
    file: "Choose file",
    table: "Table preview",
    column: "Column",
    rename: "Rename",
    type: "Type",
    apply: "Apply transform",
    remove: "Remove column",
    left: "Move left",
    right: "Move right",
    dedupe: "Deduplicate by column",
    append: "Append",
    inner: "Inner join",
    leftJoin: "Left join",
    full: "Full join",
    rows: "Rows per part",
    group: "Group by column",
    runSplit: "Split",
    processing: "Processing…",
    cancel: "Cancel",
    copy: "Copy",
    download: "Download",
    sheet: "Worksheet",
  },
} as const;

export function AdvancedTableWorkbench({
  initialFormat,
  locale,
  onBack,
  formatNames,
}: {
  initialFormat: "csv" | "tsv";
  locale: "zh" | "en";
  onBack: () => void;
  formatNames: Record<DataFormat, string>;
}) {
  const t = labels[locale];
  const [mode, setMode] = React.useState<"single" | "merge" | "split">(
    "single",
  );
  const [sourceFormat, setSourceFormat] =
    React.useState<TabularFormat>(initialFormat);
  const [secondaryFormat, setSecondaryFormat] =
    React.useState<TabularFormat>(initialFormat);
  const [text, setText] = React.useState("");
  const [secondaryText, setSecondaryText] = React.useState("");
  const [file, setFile] = React.useState<Uint8Array | null>(null);
  const [secondaryFile, setSecondaryFile] = React.useState<Uint8Array | null>(
    null,
  );
  const [dataset, setDataset] = React.useState<TabularDataset | null>(null);
  const [secondary, setSecondary] = React.useState<TabularDataset | null>(null);
  const [artifact, setArtifact] = React.useState<TabularArtifact | null>(null);
  const [target, setTarget] = React.useState<TabularFormat>("json");
  const [column, setColumn] = React.useState(0);
  const [secondaryColumn, setSecondaryColumn] = React.useState(0);
  const [columnType, setColumnType] = React.useState<TabularColumnType>("auto");
  const [rename, setRename] = React.useState("");
  const [rowCount, setRowCount] = React.useState(1000);
  const [error, setError] = React.useState<string | null>(null);
  const [warnings, setWarnings] = React.useState<string[]>([]);
  const [processing, setProcessing] = React.useState(false);
  const [phase, setPhase] = React.useState("");
  const [sheetNames, setSheetNames] = React.useState<string[]>([]);
  const [sheetName, setSheetName] = React.useState("");
  const controller = React.useRef<AbortController | null>(null);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  const sourceLanguage =
    sourceFormat === "csv" || sourceFormat === "tsv" || sourceFormat === "json"
      ? getDataFormatLanguage(sourceFormat)
      : [];

  React.useEffect(
    () =>
      registerRestore({
        kind: `tabular-advanced:${initialFormat}`,
        hasContent: () => Boolean(text || file || dataset || artifact),
        restore: (snapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== `tabular-advanced:${initialFormat}` ||
            !snapshot.state ||
            typeof snapshot.state !== "object"
          )
            return;
          const state = snapshot.state as Record<string, unknown>;
          controller.current?.abort();
          setMode(
            state.mode === "merge" || state.mode === "split"
              ? state.mode
              : "single",
          );
          if (typeof state.sourceFormat === "string")
            setSourceFormat(state.sourceFormat as TabularFormat);
          if (typeof state.secondaryFormat === "string")
            setSecondaryFormat(state.secondaryFormat as TabularFormat);
          setText(typeof state.text === "string" ? state.text : "");
          setSecondaryText(
            typeof state.secondaryText === "string" ? state.secondaryText : "",
          );
          setFile(null);
          setSecondaryFile(null);
          setDataset((state.dataset as TabularDataset | null) ?? null);
          setSecondary((state.secondary as TabularDataset | null) ?? null);
          setArtifact((state.artifact as TabularArtifact | null) ?? null);
          if (typeof state.target === "string")
            setTarget(state.target as TabularFormat);
          setColumn(typeof state.column === "number" ? state.column : 0);
          setSecondaryColumn(
            typeof state.secondaryColumn === "number"
              ? state.secondaryColumn
              : 0,
          );
          if (typeof state.columnType === "string")
            setColumnType(state.columnType as TabularColumnType);
          setRename(typeof state.rename === "string" ? state.rename : "");
          setRowCount(
            typeof state.rowCount === "number" ? state.rowCount : 1000,
          );
          setSheetName(
            typeof state.sheetName === "string" ? state.sheetName : "",
          );
          setSheetNames(
            Array.isArray(state.sheetNames)
              ? (state.sheetNames as string[])
              : [],
          );
          setError(null);
          setWarnings([]);
          setProcessing(false);
        },
      }),
    [artifact, dataset, file, initialFormat, registerRestore, text],
  );

  function recordAdvanced(
    action: string,
    startedAt: number,
    nextDataset: TabularDataset | null = dataset,
    nextArtifact: TabularArtifact | null = artifact,
  ) {
    const safeArtifact = nextArtifact?.text ? nextArtifact : null;
    void recordSuccess({
      action,
      startedAt,
      input: { sourceFormat, target, mode },
      output: { dataset: nextDataset, artifact: safeArtifact },
      detail: `${nextDataset?.rows.length.toLocaleString() ?? 0} rows`,
      snapshot: {
        version: 1,
        kind: `tabular-advanced:${initialFormat}`,
        state: {
          mode,
          sourceFormat,
          secondaryFormat,
          text: sourceFormat === "xlsx" ? "" : text,
          secondaryText: secondaryFormat === "xlsx" ? "" : secondaryText,
          dataset: nextDataset,
          secondary,
          artifact: safeArtifact,
          target,
          column,
          secondaryColumn,
          columnType,
          rename,
          rowCount,
          sheetName,
          sheetNames,
        },
      },
    });
  }
  async function readFile(
    event: React.ChangeEvent<HTMLInputElement>,
    secondaryInput = false,
  ) {
    const selected = event.target.files?.[0];
    if (!selected) return;
    if (selected.size > 50 * 1024 * 1024) {
      setError("Input exceeds the 50 MiB limit.");
      return;
    }
    const bytes = new Uint8Array(await selected.arrayBuffer());
    if (secondaryInput) setSecondaryFile(bytes);
    else setFile(bytes);
  }
  async function parseOne(second = false) {
    const format = second ? secondaryFormat : sourceFormat;
    const value =
      format === "xlsx"
        ? second
          ? secondaryFile
          : file
        : second
          ? secondaryText
          : text;
    if (value === null) throw new Error("Choose an XLSX file.");
    const parsed = await execute({
      kind: "parse",
      input: value,
      format,
      options: { sheetName: second ? undefined : sheetName || undefined },
    });
    if (parsed.kind !== "parsed") throw new Error("Invalid table result.");
    if (second) setSecondary(parsed.dataset);
    else {
      setDataset(parsed.dataset);
      setWarnings(parsed.warnings?.map((warning) => warning.message) ?? []);
      setSheetNames(parsed.sheetNames ?? []);
      if (!sheetName && parsed.sheetNames?.[0])
        setSheetName(parsed.sheetNames[0]);
    }
    return parsed.dataset;
  }
  async function run(action: () => Promise<unknown> | void) {
    controller.current?.abort();
    const nextController = new AbortController();
    controller.current = nextController;
    setProcessing(true);
    setPhase("");
    setError(null);
    setWarnings([]);
    setArtifact(null);
    try {
      await action();
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Table operation failed.",
      );
    } finally {
      if (controller.current === nextController) {
        controller.current = null;
        setProcessing(false);
        setPhase("");
      }
    }
  }
  async function execute(task: TabularTask): Promise<TabularTaskOutput> {
    const result = await advancedTableWorkerExecutor.execute(task, {
      signal: controller.current?.signal,
      onProgress: (progress) => setPhase(progress.phase),
    });
    if (!result.ok) throw new Error(result.error.message);
    return result.value;
  }
  async function replaceDataset(task: TabularTask, record = false) {
    const startedAt = Date.now();
    const result = await execute(task);
    if (result.kind !== "dataset") throw new Error("Invalid table result.");
    setDataset(result.dataset);
    if (record) recordAdvanced("transform", startedAt, result.dataset, null);
    return result.dataset;
  }
  async function exportData() {
    if (!dataset) throw new Error("Parse a table first.");
    const startedAt = Date.now();
    const result = await execute({
      kind: "export",
      dataset,
      format: target,
    });
    if (result.kind !== "artifact") throw new Error("Invalid table result.");
    setArtifact(result.artifact);
    recordAdvanced("export", startedAt, dataset, result.artifact);
  }
  async function transformColumn() {
    if (!dataset) throw new Error("Parse a table first.");
    await replaceDataset(
      {
        kind: "convert-column",
        dataset,
        columnIndex: column,
        columnType,
        name: rename,
      },
      true,
    );
  }
  async function merge(kind: "append" | JoinType) {
    const startedAt = Date.now();
    const left = dataset ?? (await parseOne(false));
    const right = secondary ?? (await parseOne(true));
    const merged = await replaceDataset(
      kind === "append"
        ? { kind, left, right }
        : {
            kind: "join",
            left,
            right,
            leftKey: column,
            rightKey: secondaryColumn,
            joinType: kind,
          },
    );
    setMode("single");
    recordAdvanced("merge", startedAt, merged, null);
  }
  async function split(grouped: boolean) {
    if (!dataset) throw new Error("Parse a table first.");
    const startedAt = Date.now();
    const result = await execute({
      kind: "split",
      dataset,
      options: grouped ? { columnIndex: column } : { rowCount },
      format: target,
    });
    if (result.kind !== "artifact") throw new Error("Invalid table result.");
    setArtifact(result.artifact);
    recordAdvanced("split", startedAt, dataset, result.artifact);
  }
  async function copyOutput() {
    if (!artifact?.text) return;
    await navigator.clipboard.writeText(artifact.text);
    toast.success(locale === "zh" ? "已复制" : "Copied");
  }
  function download() {
    if (!artifact) return;
    const blob = new Blob(
      artifact.bytes ? [artifact.bytes as BlobPart] : [artifact.text ?? ""],
      { type: artifact.mimeType },
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = artifact.fileName;
    a.click();
    URL.revokeObjectURL(url);
  }
  const formatLabel = (value: TabularFormat) =>
    value === "markdown"
      ? "Markdown"
      : value === "xlsx"
        ? "Excel (.xlsx)"
        : value === "sql"
          ? "SQL INSERT"
          : formatNames[value];
  const hasPrimarySource =
    sourceFormat === "xlsx" ? Boolean(file) : Boolean(text.trim());
  const hasSecondarySource =
    secondaryFormat === "xlsx"
      ? Boolean(secondaryFile)
      : Boolean(secondaryText.trim());
  const canMerge =
    Boolean(dataset || hasPrimarySource) &&
    Boolean(secondary || hasSecondarySource);
  const hasValidRowCount = Number.isInteger(rowCount) && rowCount > 0;
  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-card flex flex-wrap items-center gap-1 border-b p-2">
        <Button size="sm" variant="ghost" onClick={onBack}>
          <ArrowLeft />
          {t.back}
        </Button>
        {(["single", "merge", "split"] as const).map((item) => (
          <Button
            key={item}
            size="sm"
            variant={mode === item ? "default" : "outline"}
            onClick={() => setMode(item)}
          >
            {t[item]}
          </Button>
        ))}
        <label className="inline-flex items-center gap-1 text-xs">
          <span className="shrink-0">{t.export}</span>
          <Select
            value={target}
            onValueChange={(value) => setTarget(value as TabularFormat)}
          >
            <SelectTrigger aria-label={t.export} controlSize="sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {formats.map((item) => (
                <SelectItem key={item} value={item}>
                  {formatLabel(item)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>
        {mode === "single" ? (
          <Button
            size="sm"
            variant="secondary"
            disabled={processing || !dataset}
            onClick={() => void run(exportData)}
          >
            <Download />
            {t.export}
          </Button>
        ) : null}
        {processing ? (
          <>
            <LoaderCircle className="animate-spin" />
            <span className="text-muted-foreground text-xs">
              {phase || t.processing}
            </span>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => controller.current?.abort()}
            >
              <X />
              {t.cancel}
            </Button>
          </>
        ) : null}
      </div>
      <div className="grid flex-1 lg:grid-cols-2 lg:divide-x">
        <section className="flex min-h-[400px] flex-col">
          <div className="flex flex-wrap items-center gap-2 border-b p-2 text-xs">
            <label className="inline-flex items-center gap-1">
              <span className="shrink-0">{t.source}</span>
              <Select
                value={sourceFormat}
                onValueChange={(value) => {
                  setSourceFormat(value as TabularFormat);
                  setDataset(null);
                  setFile(null);
                }}
              >
                <SelectTrigger aria-label={t.source} controlSize="sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {formats.map((item) => (
                    <SelectItem key={item} value={item}>
                      {formatLabel(item)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </label>
            <label className="inline-flex h-10 cursor-pointer items-center rounded border px-2 sm:h-7">
              <FileUp className="mr-1 size-4" />
              {t.file}
              <input
                className="sr-only"
                type="file"
                accept=".csv,.tsv,.json,.md,.sql,.xlsx"
                onChange={(event) => void readFile(event)}
              />
            </label>
            {sheetNames.length ? (
              <label className="inline-flex items-center gap-1">
                <span className="shrink-0">{t.sheet}</span>
                <Select value={sheetName} onValueChange={setSheetName}>
                  <SelectTrigger aria-label={t.sheet} controlSize="sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {sheetNames.map((name) => (
                      <SelectItem key={name} value={name}>
                        {name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </label>
            ) : null}
            <Button
              size="sm"
              disabled={processing || !hasPrimarySource}
              onClick={() =>
                void run(async () => {
                  const startedAt = Date.now();
                  const parsed = await parseOne(false);
                  recordAdvanced("parse", startedAt, parsed, null);
                })
              }
            >
              <Play />
              {t.parse}
            </Button>
          </div>
          <span id="advanced-table-input" className="sr-only">
            {t.input}
          </span>
          {sourceFormat !== "xlsx" ? (
            <CodeEditor
              value={text}
              onChange={setText}
              language={sourceLanguage}
              languageName={sourceFormat}
              ariaLabelledBy="advanced-table-input"
              historyControls={getEditorHistoryControls(locale)}
              className="min-h-[320px] flex-1"
            />
          ) : (
            <div className="text-muted-foreground flex flex-1 items-center justify-center text-sm">
              {file ? `${file.byteLength.toLocaleString()} bytes` : t.file}
            </div>
          )}
          {mode === "merge" ? (
            <div className="border-t">
              <div className="flex flex-wrap items-center gap-2 border-b p-2 text-xs">
                <strong>{t.secondary}</strong>
                <Select
                  value={secondaryFormat}
                  onValueChange={(value) =>
                    setSecondaryFormat(value as TabularFormat)
                  }
                >
                  <SelectTrigger
                    aria-label={`${t.secondary} ${t.source}`}
                    controlSize="sm"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {formats.map((item) => (
                      <SelectItem key={item} value={item}>
                        {formatLabel(item)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <label className="inline-flex h-10 cursor-pointer items-center rounded border px-2 sm:h-7">
                  <FileUp className="mr-1 size-4" />
                  {t.file}
                  <input
                    className="sr-only"
                    type="file"
                    accept=".csv,.tsv,.json,.md,.sql,.xlsx"
                    onChange={(event) => void readFile(event, true)}
                  />
                </label>
              </div>
              {secondaryFormat !== "xlsx" ? (
                <Textarea
                  aria-label={t.secondary}
                  className="min-h-40 w-full resize-y rounded-none border-0 font-mono text-xs shadow-none"
                  value={secondaryText}
                  onChange={(event) => setSecondaryText(event.target.value)}
                />
              ) : null}
              <div className="flex flex-wrap gap-1 border-t p-2">
                <Button
                  size="sm"
                  disabled={processing || !canMerge}
                  onClick={() => void run(() => merge("append"))}
                >
                  {t.append}
                </Button>
                {dataset ? (
                  <Select
                    value={String(column)}
                    onValueChange={(value) => setColumn(Number(value))}
                  >
                    <SelectTrigger
                      aria-label={`${t.input} ${t.column}`}
                      controlSize="sm"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {dataset.columns.map((item, index) => (
                        <SelectItem key={item.id} value={String(index)}>
                          {item.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : null}
                {secondary ? (
                  <Select
                    value={String(secondaryColumn)}
                    onValueChange={(value) => setSecondaryColumn(Number(value))}
                  >
                    <SelectTrigger
                      aria-label={`${t.secondary} ${t.column}`}
                      controlSize="sm"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {secondary.columns.map((item, index) => (
                        <SelectItem key={item.id} value={String(index)}>
                          {item.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : null}
                <Button
                  size="sm"
                  variant="outline"
                  disabled={processing || !canMerge}
                  onClick={() => void run(() => merge("inner"))}
                >
                  {t.inner}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={processing || !canMerge}
                  onClick={() => void run(() => merge("left"))}
                >
                  {t.leftJoin}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={processing || !canMerge}
                  onClick={() => void run(() => merge("full"))}
                >
                  {t.full}
                </Button>
              </div>
            </div>
          ) : null}
        </section>
        <section className="flex min-h-[400px] flex-col">
          <div className="bg-muted/35 flex flex-wrap items-center gap-2 border-b p-2 text-xs">
            <strong>{t.table}</strong>
            {dataset ? (
              <>
                <Select
                  value={String(column)}
                  onValueChange={(value) => setColumn(Number(value))}
                >
                  <SelectTrigger aria-label={t.column} controlSize="sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {dataset.columns.map((item, index) => (
                      <SelectItem key={item.id} value={String(index)}>
                        {item.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input
                  aria-label={t.rename}
                  placeholder={t.rename}
                  value={rename}
                  onChange={(event) => setRename(event.target.value)}
                  className="w-28"
                  controlSize="sm"
                />
                <Select
                  value={columnType}
                  onValueChange={(value) =>
                    setColumnType(value as TabularColumnType)
                  }
                >
                  <SelectTrigger aria-label={t.type} controlSize="sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(
                      [
                        "auto",
                        "string",
                        "integer",
                        "number",
                        "boolean",
                        "date",
                      ] as const
                    ).map((item) => (
                      <SelectItem key={item} value={item}>
                        {item}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={processing || !dataset}
                  onClick={() => void run(transformColumn)}
                >
                  {t.apply}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={processing || !dataset}
                  onClick={() =>
                    void run(() =>
                      replaceDataset(
                        {
                          kind: "move-column",
                          dataset,
                          from: column,
                          to: Math.max(0, column - 1),
                        },
                        true,
                      ),
                    )
                  }
                >
                  {t.left}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={processing || !dataset}
                  onClick={() =>
                    void run(() =>
                      replaceDataset(
                        {
                          kind: "move-column",
                          dataset,
                          from: column,
                          to: Math.min(dataset.columns.length - 1, column + 1),
                        },
                        true,
                      ),
                    )
                  }
                >
                  {t.right}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={processing || !dataset}
                  onClick={() =>
                    void run(() =>
                      replaceDataset(
                        {
                          kind: "remove-column",
                          dataset,
                          columnIndex: column,
                        },
                        true,
                      ),
                    )
                  }
                >
                  <Trash2 />
                  {t.remove}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={processing || !dataset}
                  onClick={() =>
                    void run(() =>
                      replaceDataset(
                        {
                          kind: "deduplicate",
                          dataset,
                          columnIndexes: [column],
                        },
                        true,
                      ),
                    )
                  }
                >
                  {t.dedupe}
                </Button>
              </>
            ) : null}
          </div>
          {mode === "split" && dataset ? (
            <div className="flex flex-wrap items-center gap-2 border-b p-2 text-xs">
              <label className="inline-flex items-center gap-1">
                <span className="shrink-0">{t.rows}</span>
                <Input
                  className="w-24"
                  controlSize="sm"
                  type="number"
                  min={1}
                  value={rowCount}
                  onChange={(event) => setRowCount(Number(event.target.value))}
                />
              </label>
              <Button
                size="sm"
                disabled={processing || !dataset || !hasValidRowCount}
                onClick={() => void run(() => split(false))}
              >
                {t.runSplit}
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={processing || !dataset}
                onClick={() => void run(() => split(true))}
              >
                {t.group}
              </Button>
            </div>
          ) : null}
          {artifact ? (
            <>
              <div className="flex justify-end gap-1 border-b p-1">
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={!artifact.text}
                  onClick={() => void copyOutput()}
                >
                  <Clipboard />
                  {t.copy}
                </Button>
                <Button size="sm" variant="ghost" onClick={download}>
                  <Download />
                  {t.download}
                </Button>
              </div>
              <pre className="max-h-80 overflow-auto p-3 text-xs whitespace-pre-wrap">
                {artifact.text ??
                  `${artifact.fileName} · ${artifact.bytes?.byteLength.toLocaleString()} bytes`}
              </pre>
            </>
          ) : dataset ? (
            <div className="flex-1 overflow-auto">
              <table className="w-full min-w-max border-collapse text-xs">
                <thead className="bg-muted sticky top-0">
                  <tr>
                    {dataset.columns.map((item) => (
                      <th className="border p-2 text-left" key={item.id}>
                        {item.name}
                        <span className="text-muted-foreground ml-1 font-normal">
                          {item.type}
                        </span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {dataset.rows.slice(0, 100).map((row, rowIndex) => (
                    <tr key={rowIndex}>
                      {row.map((cell, cellIndex) => (
                        <td className="border p-2" key={cellIndex}>
                          {cell === null ? (
                            <span className="text-muted-foreground">null</span>
                          ) : (
                            String(cell)
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-muted-foreground flex flex-1 items-center justify-center text-sm">
              {t.parse}
            </div>
          )}
          {error ? (
            <div role="alert" className="text-destructive border-t p-3 text-sm">
              {error}
            </div>
          ) : null}
          {warnings.length ? (
            <div className="border-t border-amber-500/35 bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-200">
              {warnings.map((warning) => (
                <p key={warning}>{warning}</p>
              ))}
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}
