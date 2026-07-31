"use client";

import {
  ArrowDown,
  ArrowUp,
  Clipboard,
  Download,
  Eraser,
  Plus,
  Play,
  ShieldCheck,
  Trash2,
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
import { getCodeLanguage } from "@/features/tools/data-format/editor-language";
import type { Locale } from "@/lib/i18n/config";
import { databaseDialects } from "@/lib/tools/database/types";
import {
  defaultDecimalPrecision,
  defaultDecimalScale,
  generateDdl,
  maximumDdlColumns,
} from "@/lib/tools/database-ddl/transform";
import type {
  DdlColumnDefinition,
  DdlDialect,
  DdlLogicalType,
  GeneratedDdl,
} from "@/lib/tools/database-ddl/types";
import type { ToolError } from "@/lib/tools/types";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { copyText, downloadText } from "../text/text-tool-shared";

interface DdlColumnRow extends DdlColumnDefinition {
  id: string;
}

interface DdlHistoryState {
  dialect: DdlDialect;
  tableName: string;
  columns: DdlColumnRow[];
  result: GeneratedDdl;
}

const logicalTypes: DdlLogicalType[] = [
  "text",
  "integer",
  "decimal",
  "boolean",
  "date",
  "time",
  "timestamp",
  "uuid",
  "json",
  "binary",
];

let nextRowId = 0;

function createRow(overrides: Partial<DdlColumnDefinition> = {}): DdlColumnRow {
  nextRowId += 1;
  const type = overrides.type ?? "text";
  return {
    id: `ddl-column-${nextRowId}`,
    name: "",
    type,
    nullable: true,
    primaryKey: false,
    ...(type === "decimal"
      ? {
          precision: defaultDecimalPrecision,
          scale: defaultDecimalScale,
        }
      : {}),
    ...overrides,
  };
}

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    generate: zh ? "生成 DDL" : "Generate DDL",
    sample: zh ? "载入示例" : "Load sample",
    clear: zh ? "重置" : "Reset",
    dialect: zh ? "数据库方言" : "Database dialect",
    tableName: zh ? "表名" : "Table name",
    columns: zh ? "列定义" : "Column definitions",
    addColumn: zh ? "添加列" : "Add column",
    columnName: zh ? "列名" : "Column name",
    logicalType: zh ? "逻辑类型" : "Logical type",
    precision: zh ? "精度" : "Precision",
    scale: zh ? "小数位" : "Scale",
    nullable: zh ? "可空" : "Nullable",
    primaryKey: zh ? "主键" : "Primary key",
    moveUp: zh ? "上移列" : "Move column up",
    moveDown: zh ? "下移列" : "Move column down",
    removeColumn: zh ? "删除列" : "Remove column",
    output: zh ? "生成的 SQL DDL" : "Generated SQL DDL",
    copy: zh ? "复制 SQL" : "Copy SQL",
    download: zh ? "下载 SQL" : "Download SQL",
    empty: zh
      ? "配置表名和列后生成确定性的 CREATE TABLE 语句。"
      : "Configure a table and its columns to generate a deterministic CREATE TABLE statement.",
    privacy: zh
      ? "所有生成都在当前浏览器完成；工具不会执行 SQL、连接数据库或发送表结构。历史仅在你启用后保留于当前会话。"
      : "Generation stays in this browser. The tool never executes SQL, connects to a database, or sends your schema. History remains in this session only when enabled.",
    downloaded: zh ? "已开始下载" : "Download started",
    copyFailed: zh ? "复制失败" : "Copy failed",
    columnLimit: zh
      ? `每个表最多 ${maximumDdlColumns} 列。`
      : `A table can contain up to ${maximumDdlColumns} columns.`,
    genericError: zh
      ? "无法生成当前表结构。"
      : "Unable to generate this schema.",
    dialectNames: {
      postgresql: "PostgreSQL",
      mysql: "MySQL",
      mariadb: "MariaDB",
      sqlite: "SQLite",
      sqlserver: "SQL Server",
    } satisfies Record<DdlDialect, string>,
    typeNames: {
      text: zh ? "文本" : "Text",
      integer: zh ? "整数" : "Integer",
      decimal: zh ? "定点小数" : "Decimal",
      boolean: zh ? "布尔值" : "Boolean",
      date: zh ? "日期" : "Date",
      time: zh ? "时间" : "Time",
      timestamp: zh ? "时间戳" : "Timestamp",
      uuid: "UUID",
      json: "JSON",
      binary: zh ? "二进制" : "Binary",
    } satisfies Record<DdlLogicalType, string>,
  };
}

function localizedError(
  locale: Locale,
  error: { code: string; message: string; path?: string },
) {
  if (locale === "en") return error.message;
  if (error.path === "tableName") {
    if (error.code === "EMPTY_INPUT") return "请输入表名。";
    if (error.code === "LIMIT_EXCEEDED") return "表名超过所选方言的长度上限。";
    return "表名不能包含控制字符。";
  }
  if (error.path === "columns") {
    return error.code === "EMPTY_INPUT"
      ? "请至少添加一列。"
      : `每个表最多 ${maximumDdlColumns} 列。`;
  }
  if (error.path?.endsWith(".name")) {
    if (error.code === "EMPTY_INPUT") return "请输入列名。";
    if (error.code === "LIMIT_EXCEEDED") return "列名超过所选方言的长度上限。";
    return "列名无效或与现有列重复。";
  }
  if (error.path?.endsWith(".nullable")) return "主键列不能设为可空。";
  if (error.path?.startsWith("columns.")) return "请检查该列的类型参数。";
  return "无法生成当前表结构。";
}

function isHistoryState(value: unknown): value is DdlHistoryState {
  if (!value || typeof value !== "object") return false;
  const state = value as Partial<DdlHistoryState>;
  return (
    databaseDialects.includes(state.dialect as DdlDialect) &&
    typeof state.tableName === "string" &&
    Array.isArray(state.columns) &&
    state.columns.every(
      (column) =>
        column &&
        typeof column.id === "string" &&
        typeof column.name === "string" &&
        logicalTypes.includes(column.type) &&
        typeof column.nullable === "boolean" &&
        typeof column.primaryKey === "boolean",
    ) &&
    state.result?.schemaVersion === 1 &&
    typeof state.result.sql === "string"
  );
}

export function SqlDdlGenerator({ locale }: { locale: Locale }) {
  const copy = copyFor(locale);
  const [dialect, setDialect] = React.useState<DdlDialect>("postgresql");
  const [tableName, setTableName] = React.useState("");
  const [columns, setColumns] = React.useState<DdlColumnRow[]>([createRow()]);
  const [result, setResult] = React.useState<GeneratedDdl | null>(null);
  const [error, setError] = React.useState<ToolError | null>(null);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  useToolTextOutput(result?.sql ?? "");
  const errorMessage = error ? localizedError(locale, error) : null;

  const invalidate = React.useCallback(() => {
    setResult(null);
    setError(null);
  }, []);

  useToolPresetAdapter({
    kind: "sql-ddl-generator",
    version: 1,
    capture: () => ({ dialect }),
    apply: (value) => {
      if (!value || typeof value !== "object") return false;
      const next = (value as { dialect?: unknown }).dialect;
      if (!databaseDialects.includes(next as DdlDialect)) return false;
      setDialect(next as DdlDialect);
      invalidate();
      return true;
    },
  });

  React.useEffect(
    () =>
      registerRestore({
        kind: "sql-ddl-generator",
        hasContent: () => Boolean(tableName || result),
        restore: (snapshot: ToolHistorySnapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "sql-ddl-generator" ||
            !isHistoryState(snapshot.state)
          )
            return;
          setDialect(snapshot.state.dialect);
          setTableName(snapshot.state.tableName);
          setColumns(snapshot.state.columns.map((column) => ({ ...column })));
          setResult(snapshot.state.result);
          setError(null);
        },
      }),
    [registerRestore, result, tableName],
  );

  function updateColumn(
    id: string,
    change: (current: DdlColumnRow) => DdlColumnRow,
  ) {
    setColumns((current) =>
      current.map((column) => (column.id === id ? change(column) : column)),
    );
    invalidate();
  }

  function selectType(id: string, type: DdlLogicalType) {
    updateColumn(id, (column) => ({
      id: column.id,
      name: column.name,
      type,
      nullable: column.nullable,
      primaryKey: column.primaryKey,
      ...(type === "decimal"
        ? {
            precision: defaultDecimalPrecision,
            scale: defaultDecimalScale,
          }
        : {}),
    }));
  }

  function moveColumn(index: number, offset: -1 | 1) {
    const target = index + offset;
    if (target < 0 || target >= columns.length) return;
    setColumns((current) => {
      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
    invalidate();
  }

  function removeColumn(id: string) {
    setColumns((current) => current.filter((column) => column.id !== id));
    invalidate();
  }

  function loadSample() {
    setTableName("orders");
    setColumns([
      createRow({
        name: "tenant_id",
        type: "uuid",
        nullable: false,
        primaryKey: true,
      }),
      createRow({
        name: "order_id",
        type: "integer",
        nullable: false,
        primaryKey: true,
      }),
      createRow({
        name: "total",
        type: "decimal",
        nullable: false,
        precision: defaultDecimalPrecision,
        scale: defaultDecimalScale,
      }),
      createRow({
        name: "created_at",
        type: "timestamp",
        nullable: false,
      }),
    ]);
    invalidate();
  }

  function reset() {
    setTableName("");
    setColumns([createRow()]);
    invalidate();
  }

  function run() {
    const startedAt = Date.now();
    const execution = generateDdl({
      dialect,
      tableName,
      columns: columns.map(({ id: _id, ...column }) => column),
    });
    if (!execution.ok) {
      setResult(null);
      setError(execution.error);
      return;
    }
    setResult(execution.value);
    setError(null);
    void recordSuccess({
      action: "generate",
      startedAt,
      input: { dialect, columnCount: columns.length },
      output: {
        columnCount: execution.value.columnCount,
        primaryKeyColumnCount: execution.value.primaryKeyColumnCount,
      },
      detail: `${copy.dialectNames[dialect]} · ${columns.length} columns`,
      snapshot: {
        version: 1,
        kind: "sql-ddl-generator",
        state: {
          dialect,
          tableName,
          columns,
          result: execution.value,
        } satisfies DdlHistoryState,
      },
    });
  }

  async function copySql() {
    if (!result) return;
    try {
      await copyText(result.sql, locale);
    } catch {
      toast.error(copy.copyFailed);
    }
  }

  function downloadSql() {
    if (!result) return;
    downloadText(
      result.sql,
      "database-table-ddl.sql",
      "application/sql;charset=utf-8",
    );
    toast.success(copy.downloaded);
  }

  return (
    <div className="flex min-h-[calc(100svh-6rem)] min-w-0 flex-col border-b">
      <div className="bg-muted/20 flex flex-wrap gap-2 border-b p-3">
        <Button type="button" size="sm" onClick={run}>
          <Play />
          {copy.generate}
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={loadSample}>
          {copy.sample}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={reset}>
          <Eraser />
          {copy.clear}
        </Button>
      </div>

      <p className="flex items-start gap-2 border-b px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" />
        {copy.privacy}
      </p>

      <div className="grid min-w-0 flex-1 lg:grid-cols-[minmax(31rem,1.12fr)_minmax(22rem,0.88fr)] lg:divide-x">
        <section className="min-w-0 p-3">
          <div className="grid gap-3 sm:grid-cols-[12rem_minmax(0,1fr)]">
            <label className="grid gap-1 text-xs font-semibold">
              {copy.dialect}
              <Select
                value={dialect}
                onValueChange={(value) => {
                  setDialect(value as DdlDialect);
                  invalidate();
                }}
              >
                <SelectTrigger controlSize="sm" aria-label={copy.dialect}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {databaseDialects.map((item) => (
                    <SelectItem key={item} value={item}>
                      {copy.dialectNames[item]}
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
                onChange={(event) => {
                  setTableName(event.target.value);
                  invalidate();
                }}
              />
              {error?.path === "tableName" ? (
                <span className="text-destructive font-normal">
                  {errorMessage}
                </span>
              ) : null}
            </label>
          </div>

          <div className="mt-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold">{copy.columns}</h2>
              <p className="text-muted-foreground text-xs">
                {copy.columnLimit}
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={columns.length >= maximumDdlColumns}
              onClick={() => {
                setColumns((current) => [...current, createRow()]);
                invalidate();
              }}
            >
              <Plus />
              {copy.addColumn}
            </Button>
          </div>

          <ol className="mt-3 space-y-3">
            {columns.map((column, index) => {
              const basePath = `columns.${index}`;
              const fieldError = error?.path?.startsWith(basePath)
                ? errorMessage
                : null;
              return (
                <li key={column.id} className="bg-card rounded-md border p-3">
                  <div className="grid min-w-0 gap-2 sm:grid-cols-[minmax(8rem,1fr)_10rem_auto]">
                    <label className="grid min-w-0 gap-1 text-xs font-medium">
                      {copy.columnName}
                      <Input
                        controlSize="sm"
                        value={column.name}
                        aria-label={`${copy.columnName} ${index + 1}`}
                        aria-invalid={
                          error?.path === `${basePath}.name` || undefined
                        }
                        onChange={(event) =>
                          updateColumn(column.id, (current) => ({
                            ...current,
                            name: event.target.value,
                          }))
                        }
                      />
                      {error?.path === `${basePath}.name` ? (
                        <span className="text-destructive font-normal">
                          {fieldError}
                        </span>
                      ) : null}
                    </label>
                    <label className="grid gap-1 text-xs font-medium">
                      {copy.logicalType}
                      <Select
                        value={column.type}
                        onValueChange={(value) =>
                          selectType(column.id, value as DdlLogicalType)
                        }
                      >
                        <SelectTrigger
                          controlSize="sm"
                          aria-label={`${copy.logicalType} ${index + 1}`}
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {logicalTypes.map((type) => (
                            <SelectItem key={type} value={type}>
                              {copy.typeNames[type]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </label>
                    <div className="flex items-end justify-end gap-1">
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="size-8"
                        aria-label={`${copy.moveUp} ${index + 1}`}
                        disabled={index === 0}
                        onClick={() => moveColumn(index, -1)}
                      >
                        <ArrowUp />
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="size-8"
                        aria-label={`${copy.moveDown} ${index + 1}`}
                        disabled={index === columns.length - 1}
                        onClick={() => moveColumn(index, 1)}
                      >
                        <ArrowDown />
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="size-8"
                        aria-label={`${copy.removeColumn} ${index + 1}`}
                        onClick={() => removeColumn(column.id)}
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-end gap-4">
                    {column.type === "decimal" ? (
                      <>
                        <label className="grid w-24 gap-1 text-xs font-medium">
                          {copy.precision}
                          <Input
                            controlSize="sm"
                            type="number"
                            min={1}
                            max={38}
                            value={column.precision ?? ""}
                            aria-label={`${copy.precision} ${index + 1}`}
                            onChange={(event) =>
                              updateColumn(column.id, (current) => ({
                                ...current,
                                precision: Number(event.target.value),
                              }))
                            }
                          />
                        </label>
                        <label className="grid w-24 gap-1 text-xs font-medium">
                          {copy.scale}
                          <Input
                            controlSize="sm"
                            type="number"
                            min={0}
                            max={column.precision ?? 38}
                            value={column.scale ?? ""}
                            aria-label={`${copy.scale} ${index + 1}`}
                            onChange={(event) =>
                              updateColumn(column.id, (current) => ({
                                ...current,
                                scale: Number(event.target.value),
                              }))
                            }
                          />
                        </label>
                      </>
                    ) : null}
                    <label className={compactCheckboxLabelClasses}>
                      <Checkbox
                        checked={column.nullable}
                        disabled={column.primaryKey}
                        aria-label={`${copy.nullable} ${index + 1}`}
                        onCheckedChange={(checked) =>
                          updateColumn(column.id, (current) => ({
                            ...current,
                            nullable: checked === true,
                          }))
                        }
                      />
                      {copy.nullable}
                    </label>
                    <label className={compactCheckboxLabelClasses}>
                      <Checkbox
                        checked={column.primaryKey}
                        aria-label={`${copy.primaryKey} ${index + 1}`}
                        onCheckedChange={(checked) =>
                          updateColumn(column.id, (current) => ({
                            ...current,
                            primaryKey: checked === true,
                            nullable:
                              checked === true ? false : current.nullable,
                          }))
                        }
                      />
                      {copy.primaryKey}
                    </label>
                  </div>
                  {fieldError && error?.path !== `${basePath}.name` ? (
                    <p className="text-destructive mt-2 text-xs">
                      {fieldError}
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ol>

          {error &&
          !error.path?.startsWith("columns.") &&
          error.path !== "tableName" ? (
            <p role="alert" className="text-destructive mt-3 text-sm">
              {errorMessage}
            </p>
          ) : null}
          {error?.path?.startsWith("columns.") ? (
            <p role="alert" className="text-destructive mt-3 text-sm">
              {errorMessage}
            </p>
          ) : null}
        </section>

        <section className="flex min-h-96 min-w-0 flex-col">
          <div className="bg-muted/35 flex flex-wrap items-center justify-between gap-2 border-b px-3 py-1.5 text-xs font-semibold">
            <span id="ddl-output-label">{copy.output}</span>
            <span className="flex gap-1">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={!result}
                onClick={() => void copySql()}
              >
                <Clipboard />
                {copy.copy}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={!result}
                onClick={downloadSql}
              >
                <Download />
                {copy.download}
              </Button>
            </span>
          </div>
          <CodeEditor
            value={result?.sql ?? ""}
            readOnly
            language={getCodeLanguage("sql")}
            languageName="SQL"
            ariaLabelledBy="ddl-output-label"
            className="min-h-[24rem] flex-1"
          />
          {!result ? (
            <p className="text-muted-foreground border-t px-3 py-2 text-xs">
              {copy.empty}
            </p>
          ) : null}
        </section>
      </div>
    </div>
  );
}
