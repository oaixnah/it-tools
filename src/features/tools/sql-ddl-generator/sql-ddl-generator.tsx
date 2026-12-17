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
import { formatLocalizedCopy } from "@/lib/i18n/copy";
import {
  type SqlDdlGeneratorCopy,
  sqlDdlGeneratorCopyFor,
  sqlDdlGeneratorErrorCopyFor,
} from "@/lib/i18n/tool-copy/sql-ddl-generator";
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
import { ToolErrorAlert } from "../tool-feedback-shared";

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

function localizedError(
  locale: Locale,
  error: { code: string; message: string; path?: string },
  copy: SqlDdlGeneratorCopy,
) {
  if (locale === "en") return error.message;
  const errorCopy = sqlDdlGeneratorErrorCopyFor(locale);
  if (error.path === "tableName") {
    if (error.code === "EMPTY_INPUT") return errorCopy.tableNameRequired;
    if (error.code === "LIMIT_EXCEEDED") return errorCopy.tableNameTooLong;
    return errorCopy.tableNameInvalid;
  }
  if (error.path === "columns") {
    return error.code === "EMPTY_INPUT"
      ? errorCopy.columnsRequired
      : formatLocalizedCopy(copy.columnLimit, { maximum: maximumDdlColumns });
  }
  if (error.path?.endsWith(".name")) {
    if (error.code === "EMPTY_INPUT") return errorCopy.columnNameRequired;
    if (error.code === "LIMIT_EXCEEDED") return errorCopy.columnNameTooLong;
    return errorCopy.columnNameInvalid;
  }
  if (error.path?.endsWith(".nullable")) return errorCopy.nullablePrimaryKey;
  if (error.path?.startsWith("columns.")) return errorCopy.columnParameters;
  return errorCopy.fallback;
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
  const copy = sqlDdlGeneratorCopyFor(locale);
  const [dialect, setDialect] = React.useState<DdlDialect>("postgresql");
  const [tableName, setTableName] = React.useState("");
  const [columns, setColumns] = React.useState<DdlColumnRow[]>([createRow()]);
  const [result, setResult] = React.useState<GeneratedDdl | null>(null);
  const [error, setError] = React.useState<ToolError | null>(null);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  useToolTextOutput(result?.sql ?? "");
  const errorMessage = error ? localizedError(locale, error, copy) : null;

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
    await copyText(result.sql, locale);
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
                {formatLocalizedCopy(copy.columnLimit, {
                  maximum: maximumDdlColumns,
                })}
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
            <ToolErrorAlert variant="plain" className="mt-3">
              {errorMessage}
            </ToolErrorAlert>
          ) : null}
          {error?.path?.startsWith("columns.") ? (
            <ToolErrorAlert variant="plain" className="mt-3">
              {errorMessage}
            </ToolErrorAlert>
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
