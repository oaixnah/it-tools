"use client";

import {
  Clipboard,
  Download,
  Eraser,
  FileUp,
  Play,
  ShieldCheck,
} from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { useToolExecutionHistory } from "@/components/layout/tool-history-provider";
import {
  useToolPresetAdapter,
  useToolTextOutput,
} from "@/components/layout/tool-workspace-provider";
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
import { WorkspaceCodeEditor as CodeEditor } from "@/features/tools/workspace-fields";
import type { Locale } from "@/lib/i18n/config";
import { databaseDialects } from "@/lib/tools/database/types";
import {
  defaultRowsPerStatement,
  maximumDataToSqlInputBytes,
  maximumRowsPerStatement,
} from "@/lib/tools/data-to-sql/transform";
import type {
  DataToSqlInputFormat,
  DataToSqlRequest,
  DataToSqlTextMode,
  GeneratedDataSql,
} from "@/lib/tools/data-to-sql/types";
import type { DatabaseDialect } from "@/lib/tools/database/types";
import type { ToolError } from "@/lib/tools/types";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { advancedTableWorkerExecutor } from "../delimited-data/advanced-worker-executor";
import { getCodeLanguage } from "../data-format/editor-language";
import { copyText, downloadText } from "../text/text-tool-shared";

interface DataToSqlHistoryState {
  request: DataToSqlRequest;
  result: GeneratedDataSql;
}

const formats: DataToSqlInputFormat[] = ["csv", "tsv", "json"];
const textModes: DataToSqlTextMode[] = ["preserve", "strict"];

const samples: Record<DataToSqlInputFormat, string> = {
  csv: "name,active,score\nAda,true,98.5\nLin,false,91\n",
  tsv: "name\tactive\tscore\nAda\ttrue\t98.5\nLin\tfalse\t91\n",
  json: '[\n  { "name": "Ada", "active": true, "score": 98.5 },\n  { "name": "Lin", "active": false }\n]\n',
};

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    generate: zh ? "生成 SQL" : "Generate SQL",
    sample: zh ? "载入示例" : "Load sample",
    upload: zh ? "导入数据文件" : "Upload data file",
    reset: zh ? "重置" : "Reset",
    dialect: zh ? "数据库方言" : "Database dialect",
    format: zh ? "输入格式" : "Input format",
    tableName: zh ? "表名" : "Table name",
    hasHeader: zh ? "首行为列名" : "First row contains column names",
    textMode: zh ? "文本值模式" : "Text value mode",
    rowsPerStatement: zh ? "每条 INSERT 行数" : "Rows per INSERT",
    source: zh ? "CSV、TSV 或 JSON 数据" : "CSV, TSV, or JSON data",
    output: zh ? "生成的 SQL INSERT" : "Generated SQL INSERT",
    copy: zh ? "复制 SQL" : "Copy SQL",
    download: zh ? "下载 SQL" : "Download SQL",
    empty: zh
      ? "输入结构化数据以生成确定性的批量 INSERT 语句。"
      : "Enter structured data to generate deterministic batched INSERT statements.",
    privacy: zh
      ? "数据只在当前浏览器中处理；工具不会连接数据库、执行 SQL 或发送输入。启用的历史仅保留在当前会话。"
      : "Data stays in this browser. The tool never connects to a database, executes SQL, or sends input. Enabled history remains in this session only.",
    downloaded: zh ? "已开始下载" : "Download started",
    copyFailed: zh ? "复制失败" : "Copy failed",
    invalidFile: zh
      ? "文件必须是有效且不超过 1 MiB 的 UTF-8 文本。"
      : "The file must be valid UTF-8 text no larger than 1 MiB.",
    generating: zh ? "正在生成…" : "Generating…",
    formats: { csv: "CSV", tsv: "TSV", json: "JSON" } satisfies Record<
      DataToSqlInputFormat,
      string
    >,
    modes: {
      preserve: zh ? "全部保留为文本" : "Preserve all as text",
      strict: zh
        ? "严格识别 null、布尔和数字"
        : "Strict null, boolean, and number recognition",
    } satisfies Record<DataToSqlTextMode, string>,
    dialects: {
      postgresql: "PostgreSQL",
      mysql: "MySQL",
      mariadb: "MariaDB",
      sqlite: "SQLite",
      sqlserver: "SQL Server",
    } satisfies Record<DatabaseDialect, string>,
  };
}

function localizedError(locale: Locale, error: ToolError) {
  if (locale === "en") return error.message;
  if (error.path === "tableName") return "请输入有效的表名。";
  if (error.path === "rowsPerStatement")
    return `每条 INSERT 的行数必须为 1–${maximumRowsPerStatement} 的整数。`;
  if (error.path?.startsWith("columns.")) return "列名无效或存在重复。";
  if (error.code === "EMPTY_INPUT") return "请输入至少一行结构化数据。";
  if (error.code === "LIMIT_EXCEEDED") return "输入或输出超过资源上限。";
  return "无法解析或生成当前数据。";
}

function isHistoryState(value: unknown): value is DataToSqlHistoryState {
  if (!value || typeof value !== "object") return false;
  const state = value as Partial<DataToSqlHistoryState>;
  return (
    state.result?.schemaVersion === 1 &&
    typeof state.result.sql === "string" &&
    Boolean(state.request) &&
    databaseDialects.includes(state.request!.dialect) &&
    formats.includes(state.request!.inputFormat) &&
    typeof state.request!.source === "string" &&
    typeof state.request!.tableName === "string" &&
    typeof state.request!.hasHeader === "boolean" &&
    textModes.includes(state.request!.textMode) &&
    Number.isInteger(state.request!.rowsPerStatement)
  );
}

export function DataToSql({ locale }: { locale: Locale }) {
  const copy = copyFor(locale);
  const [dialect, setDialect] = React.useState<DatabaseDialect>("postgresql");
  const [inputFormat, setInputFormat] =
    React.useState<DataToSqlInputFormat>("csv");
  const [source, setSource] = React.useState("");
  const [tableName, setTableName] = React.useState("");
  const [hasHeader, setHasHeader] = React.useState(true);
  const [textMode, setTextMode] = React.useState<DataToSqlTextMode>("preserve");
  const [rowsPerStatement, setRowsPerStatement] = React.useState(
    String(defaultRowsPerStatement),
  );
  const [result, setResult] = React.useState<GeneratedDataSql | null>(null);
  const [error, setError] = React.useState<ToolError | null>(null);
  const [running, setRunning] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  useToolTextOutput(result?.sql ?? "");

  const invalidate = React.useCallback(() => {
    setResult(null);
    setError(null);
  }, []);

  useToolPresetAdapter({
    kind: "data-to-sql",
    version: 1,
    capture: () => ({
      dialect,
      inputFormat,
      hasHeader,
      textMode,
      rowsPerStatement: Number(rowsPerStatement),
    }),
    apply: (value) => {
      if (!value || typeof value !== "object") return false;
      const preset = value as Record<string, unknown>;
      if (
        !databaseDialects.includes(preset.dialect as DatabaseDialect) ||
        !formats.includes(preset.inputFormat as DataToSqlInputFormat) ||
        typeof preset.hasHeader !== "boolean" ||
        !textModes.includes(preset.textMode as DataToSqlTextMode) ||
        !Number.isInteger(preset.rowsPerStatement)
      )
        return false;
      setDialect(preset.dialect as DatabaseDialect);
      setInputFormat(preset.inputFormat as DataToSqlInputFormat);
      setHasHeader(preset.hasHeader);
      setTextMode(preset.textMode as DataToSqlTextMode);
      setRowsPerStatement(String(preset.rowsPerStatement));
      invalidate();
      return true;
    },
  });

  React.useEffect(
    () =>
      registerRestore({
        kind: "data-to-sql",
        hasContent: () => Boolean(source || result),
        restore: (snapshot: ToolHistorySnapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "data-to-sql" ||
            !isHistoryState(snapshot.state)
          )
            return;
          const state = snapshot.state;
          setDialect(state.request.dialect);
          setInputFormat(state.request.inputFormat);
          setSource(state.request.source);
          setTableName(state.request.tableName);
          setHasHeader(state.request.hasHeader);
          setTextMode(state.request.textMode);
          setRowsPerStatement(String(state.request.rowsPerStatement));
          setResult(state.result);
          setError(null);
        },
      }),
    [registerRestore, result, source],
  );

  function update(change: () => void) {
    change();
    invalidate();
  }

  async function run() {
    const startedAt = Date.now();
    const request: DataToSqlRequest = {
      dialect,
      inputFormat,
      source,
      tableName,
      hasHeader,
      textMode,
      rowsPerStatement: Number(rowsPerStatement),
    };
    setRunning(true);
    const execution = await advancedTableWorkerExecutor.execute({
      kind: "data-to-sql",
      request,
    });
    setRunning(false);
    if (!execution.ok || execution.value.kind !== "generated-sql") {
      setResult(null);
      setError(
        execution.ok
          ? { code: "INTERNAL_ERROR", message: "Unexpected worker result." }
          : execution.error,
      );
      return;
    }
    setResult(execution.value.result);
    setError(null);
    void recordSuccess({
      action: "generate",
      startedAt,
      input: {
        dialect,
        inputFormat,
        inputBytes: new TextEncoder().encode(source).byteLength,
      },
      output: {
        rowCount: execution.value.result.rowCount,
        columnCount: execution.value.result.columnCount,
        statementCount: execution.value.result.statementCount,
      },
      detail: `${copy.dialects[dialect]} · ${execution.value.result.rowCount} rows`,
      snapshot: {
        version: 1,
        kind: "data-to-sql",
        state: {
          request,
          result: execution.value.result,
        } satisfies DataToSqlHistoryState,
      },
    });
  }

  async function upload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      if (file.size > maximumDataToSqlInputBytes) throw new Error();
      const text = new TextDecoder("utf-8", { fatal: true }).decode(
        await file.arrayBuffer(),
      );
      update(() => setSource(text));
    } catch {
      setError({
        code: "INVALID_INPUT",
        message: copy.invalidFile,
        path: "source",
      });
    }
  }

  function loadSample() {
    update(() => {
      setSource(samples[inputFormat]);
      setTableName("people");
      if (inputFormat !== "json") setTextMode("strict");
    });
  }

  function reset() {
    setSource("");
    setTableName("");
    setResult(null);
    setError(null);
  }

  return (
    <div className="flex min-h-[calc(100svh-6rem)] min-w-0 flex-col border-b">
      <div className="bg-muted/20 flex flex-wrap gap-2 border-b p-3">
        <Button
          type="button"
          size="sm"
          disabled={running}
          onClick={() => void run()}
        >
          <Play />
          {running ? copy.generating : copy.generate}
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={loadSample}>
          {copy.sample}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => fileInputRef.current?.click()}
        >
          <FileUp />
          {copy.upload}
        </Button>
        <input
          ref={fileInputRef}
          className="sr-only"
          type="file"
          accept=".csv,.tsv,.json,text/csv,text/tab-separated-values,application/json,text/plain"
          aria-label={copy.upload}
          onChange={(event) => void upload(event)}
        />
        <Button type="button" size="sm" variant="ghost" onClick={reset}>
          <Eraser />
          {copy.reset}
        </Button>
      </div>

      <p className="flex items-start gap-2 border-b px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" />
        {copy.privacy}
      </p>

      <div className="grid min-w-0 flex-1 lg:grid-cols-2 lg:divide-x">
        <section className="flex min-h-96 min-w-0 flex-col gap-3 p-3">
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="grid gap-1 text-xs font-semibold">
              {copy.dialect}
              <Select
                value={dialect}
                onValueChange={(value) =>
                  update(() => setDialect(value as DatabaseDialect))
                }
              >
                <SelectTrigger controlSize="sm" aria-label={copy.dialect}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {databaseDialects.map((item) => (
                    <SelectItem key={item} value={item}>
                      {copy.dialects[item]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </label>
            <label className="grid gap-1 text-xs font-semibold">
              {copy.format}
              <Select
                value={inputFormat}
                onValueChange={(value) =>
                  update(() => setInputFormat(value as DataToSqlInputFormat))
                }
              >
                <SelectTrigger controlSize="sm" aria-label={copy.format}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {formats.map((item) => (
                    <SelectItem key={item} value={item}>
                      {copy.formats[item]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </label>
            <label className="grid gap-1 text-xs font-semibold">
              {copy.tableName}
              <Input
                controlSize="sm"
                value={tableName}
                aria-invalid={error?.path === "tableName" || undefined}
                onChange={(event) =>
                  update(() => setTableName(event.target.value))
                }
              />
            </label>
            <label className="grid gap-1 text-xs font-semibold">
              {copy.rowsPerStatement}
              <Input
                controlSize="sm"
                type="number"
                min={1}
                max={maximumRowsPerStatement}
                value={rowsPerStatement}
                aria-invalid={error?.path === "rowsPerStatement" || undefined}
                onChange={(event) =>
                  update(() => setRowsPerStatement(event.target.value))
                }
              />
            </label>
            <label className="grid gap-1 text-xs font-semibold sm:col-span-2">
              {copy.textMode}
              <Select
                value={textMode}
                disabled={inputFormat === "json"}
                onValueChange={(value) =>
                  update(() => setTextMode(value as DataToSqlTextMode))
                }
              >
                <SelectTrigger controlSize="sm" aria-label={copy.textMode}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {textModes.map((item) => (
                    <SelectItem key={item} value={item}>
                      {copy.modes[item]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </label>
          </div>
          {inputFormat !== "json" ? (
            <label className={compactCheckboxLabelClasses}>
              <Checkbox
                checked={hasHeader}
                aria-label={copy.hasHeader}
                onCheckedChange={(checked) =>
                  update(() => setHasHeader(checked === true))
                }
              />
              {copy.hasHeader}
            </label>
          ) : null}
          <h2 id="data-to-sql-source" className="text-xs font-semibold">
            {copy.source}
          </h2>
          <CodeEditor
            value={source}
            language={getCodeLanguage(inputFormat === "json" ? "json" : "text")}
            languageName={inputFormat}
            ariaLabelledBy="data-to-sql-source"
            className="min-h-72 flex-1"
            onChange={(value) => update(() => setSource(value))}
          />
          {error ? (
            <p
              role="alert"
              className="border-destructive/40 bg-destructive/5 text-destructive rounded-md border p-3 text-xs"
            >
              {localizedError(locale, error)}
            </p>
          ) : null}
        </section>

        <section className="flex min-h-96 min-w-0 flex-col gap-3 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="data-to-sql-output" className="text-xs font-semibold">
              {copy.output}
            </h2>
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!result}
                onClick={() =>
                  result &&
                  void copyText(result.sql, locale).catch(() =>
                    toast.error(copy.copyFailed),
                  )
                }
              >
                <Clipboard />
                {copy.copy}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!result}
                onClick={() => {
                  if (!result) return;
                  downloadText(
                    result.sql,
                    "data-inserts.sql",
                    "application/sql;charset=utf-8",
                  );
                  toast.success(copy.downloaded);
                }}
              >
                <Download />
                {copy.download}
              </Button>
            </div>
          </div>
          {result ? (
            <div className="text-muted-foreground flex gap-4 text-xs">
              <span>{result.rowCount} rows</span>
              <span>{result.columnCount} columns</span>
              <span>{result.statementCount} INSERT</span>
            </div>
          ) : null}
          <CodeEditor
            value={result?.sql ?? ""}
            language={getCodeLanguage("sql")}
            languageName="sql"
            ariaLabelledBy="data-to-sql-output"
            placeholder={copy.empty}
            readOnly
            className="min-h-80 flex-1"
          />
        </section>
      </div>
    </div>
  );
}
