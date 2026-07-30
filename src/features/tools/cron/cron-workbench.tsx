"use client";

import {
  Clipboard,
  Download,
  Eraser,
  Play,
  RefreshCw,
  TriangleAlert,
} from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { useToolExecutionHistory } from "@/components/layout/tool-history-provider";
import {
  useToolPresetAdapter,
  useToolTextOutput,
} from "@/components/layout/tool-workspace-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TimeZonePicker } from "@/features/tools/time-zone-picker";
import { WorkspaceInput } from "@/features/tools/workspace-fields";
import type { Locale } from "@/lib/i18n/config";
import {
  buildCronExpression,
  maximumCronExpressionLength,
  maximumCronPreviewCount,
  minimumCronPreviewCount,
  previewCron,
} from "@/lib/tools/cron/transform";
import type {
  CronExpressionFields,
  CronPreviewResult,
} from "@/lib/tools/cron/types";
import { listSupportedTimeZones } from "@/lib/tools/time-zone/transform";
import type { ToolError } from "@/lib/tools/types";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { copyText, downloadText } from "../text/text-tool-shared";

type CronMode = "expression" | "builder";

interface CronSettings {
  mode: CronMode;
  timeZone: string;
  count: number;
}

interface CronInputs {
  expression: string;
  fields: CronExpressionFields;
  referenceInstant: string;
}

interface CronWorkbenchState {
  settings: CronSettings;
  inputs: CronInputs;
}

const modes: readonly CronMode[] = ["expression", "builder"];
const fieldNames = [
  "minute",
  "hour",
  "dayOfMonth",
  "month",
  "dayOfWeek",
] as const;

function emptyInputs(): CronInputs {
  return {
    expression: "",
    fields: {
      minute: "*",
      hour: "*",
      dayOfMonth: "*",
      month: "*",
      dayOfWeek: "*",
    },
    referenceInstant: new Date().toISOString(),
  };
}

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    mode: zh ? "输入模式" : "Input mode",
    modes: {
      expression: zh ? "完整表达式" : "Full expression",
      builder: zh ? "五字段生成器" : "Five-field builder",
    } satisfies Record<CronMode, string>,
    timeZone: zh ? "IANA 时区" : "IANA time zone",
    searchTimeZones: zh ? "搜索 IANA 时区…" : "Search IANA time zones…",
    noTimeZone: zh ? "没有匹配的时区。" : "No matching time zone.",
    count: zh ? "预览数量" : "Preview count",
    run: zh ? "解析并预览" : "Parse and preview",
    buildRun: zh ? "生成并预览" : "Generate and preview",
    clear: zh ? "清空" : "Clear",
    input: zh ? "Cron 输入" : "Cron input",
    result: zh ? "解析与执行预览" : "Parse and execution preview",
    expression: zh ? "Cron 表达式" : "Cron expression",
    expressionPlaceholder: "*/15 9-17 * * MON-FRI",
    referenceInstant: zh ? "参考绝对时刻" : "Reference instant",
    useNow: zh ? "使用当前时刻" : "Use current time",
    fields: {
      minute: zh ? "分钟" : "Minute",
      hour: zh ? "小时" : "Hour",
      dayOfMonth: zh ? "月中日期" : "Day of month",
      month: zh ? "月份" : "Month",
      dayOfWeek: zh ? "星期" : "Day of week",
    } satisfies Record<(typeof fieldNames)[number], string>,
    normalized: zh ? "规范表达式" : "Normalized expression",
    dayMatching: zh ? "日期匹配规则" : "Day matching rule",
    dayRules: {
      any: zh ? "每天" : "Every day",
      "day-of-month": zh ? "仅月中日期" : "Day of month only",
      "day-of-week": zh ? "仅星期" : "Day of week only",
      or: zh
        ? "月中日期或星期（Vixie OR）"
        : "Day of month or weekday (Vixie OR)",
    },
    parsedFields: zh ? "展开字段" : "Expanded fields",
    executions: zh ? "后续执行时刻" : "Next executions",
    execution: (index: number) =>
      zh ? `执行时刻 ${index}` : `Execution ${index}`,
    isoInstant: zh ? "ISO 绝对时刻" : "ISO instant",
    localTime: zh ? "当地时间" : "Local time",
    utcOffset: "UTC offset",
    noExecutions: zh
      ? "未来五年内没有匹配的执行时刻。"
      : "No matching execution was found within five years.",
    exhausted: zh
      ? "已达到五年搜索边界，返回的结果少于请求数量。"
      : "The five-year search boundary was reached with fewer results than requested.",
    emptyResult: zh
      ? "输入或生成五字段 Cron 表达式后，将在这里显示解析结果和指定时区的执行预览。"
      : "Enter or build a five-field Cron expression to see its parsed fields and zoned execution preview.",
    notice: zh
      ? "所有计算均在本地完成。仅支持五字段 Cron；不支持秒、年份、宏或 L/W/#/? 扩展。重复 DST 时刻会分别返回，不存在的当地时间会跳过。"
      : "All calculation stays local. Only five-field Cron is supported; seconds, years, macros, and L/W/#/? extensions are rejected. Repeated DST instants are returned separately and nonexistent local times are skipped.",
    copy: zh ? "复制" : "Copy",
    copyReport: zh ? "复制完整报告" : "Copy full report",
    downloadReport: zh ? "下载报告" : "Download report",
    downloaded: zh ? "已开始下载" : "Download started",
    copyFailed: zh ? "复制失败" : "Copy failed",
  };
}

function isInputs(value: unknown): value is CronInputs {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<CronInputs>;
  return (
    typeof candidate.expression === "string" &&
    typeof candidate.referenceInstant === "string" &&
    Boolean(candidate.fields) &&
    typeof candidate.fields === "object" &&
    fieldNames.every(
      (name) =>
        typeof (candidate.fields as Partial<CronExpressionFields>)[name] ===
        "string",
    )
  );
}

function isSettings(
  value: unknown,
  supportedTimeZones: ReadonlySet<string>,
): value is CronSettings {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<CronSettings>;
  return (
    modes.includes(candidate.mode as CronMode) &&
    typeof candidate.timeZone === "string" &&
    supportedTimeZones.has(candidate.timeZone) &&
    Number.isInteger(candidate.count) &&
    candidate.count! >= minimumCronPreviewCount &&
    candidate.count! <= maximumCronPreviewCount
  );
}

function formatReport(result: CronPreviewResult) {
  return [
    `Expression: ${result.expression.normalizedExpression}`,
    `Time zone: ${result.timeZone}`,
    `Reference instant: ${result.referenceInstant}`,
    `Day matching: ${result.expression.dayMatching}`,
    ...fieldNames.map(
      (name) => `${name}: ${result.expression.fields[name].values.join(",")}`,
    ),
    ...result.executions.flatMap((execution, index) => [
      `Execution ${index + 1} ISO 8601: ${execution.iso8601}`,
      `Execution ${index + 1} local: ${execution.offsetDateTime}`,
      `Execution ${index + 1} epoch milliseconds: ${execution.epochMilliseconds}`,
    ]),
    `Search limit reached: ${result.searchLimitReached ? "yes" : "no"}`,
  ].join("\n");
}

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  if (error.path === "expression") {
    if (error.code === "EMPTY_INPUT") return "请输入五字段 Cron 表达式。";
    if (error.code === "LIMIT_EXCEEDED")
      return `Cron 表达式最多 ${maximumCronExpressionLength} 个字符。`;
    if (error.code === "UNSUPPORTED_VALUE")
      return "不支持 Cron 宏或 L/W/#/? 扩展。";
    return "Cron 表达式无效；请严格输入分钟、小时、月中日期、月份和星期五个字段。";
  }
  if (fieldNames.includes(error.path as (typeof fieldNames)[number])) {
    return `${copyFor("zh").fields[error.path as (typeof fieldNames)[number]]}字段无效。`;
  }
  if (error.path === "referenceInstant")
    return "请输入带 Z 或显式 UTC offset 的 ISO 8601 参考时刻。";
  if (error.path === "timeZone") return "请选择当前浏览器支持的 IANA 时区。";
  if (error.path === "count")
    return `预览数量必须是 ${minimumCronPreviewCount}–${maximumCronPreviewCount} 的整数。`;
  return "无法计算 Cron 执行预览。";
}

function ResultField({
  label,
  value,
  copyLabel,
  onCopy,
}: {
  label: string;
  value: string;
  copyLabel: string;
  onCopy: () => void;
}) {
  const id = React.useId();
  return (
    <div className="rounded-md border p-3">
      <div className="mb-2 flex items-center gap-2">
        <label htmlFor={id} className="mr-auto text-xs font-semibold">
          {label}
        </label>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          aria-label={`${copyLabel} ${label}`}
          onClick={onCopy}
        >
          <Clipboard />
          {copyLabel}
        </Button>
      </div>
      <Input
        id={id}
        aria-label={label}
        readOnly
        value={value}
        className="font-mono text-xs"
      />
    </div>
  );
}

export function CronWorkbench({ locale }: { locale: Locale }) {
  const copy = copyFor(locale);
  const baseOptions = React.useMemo(() => listSupportedTimeZones(), []);
  const supportedTimeZones = React.useMemo(
    () => new Set(baseOptions),
    [baseOptions],
  );
  const [settings, setSettings] = React.useState<CronSettings>({
    mode: "expression",
    timeZone: "UTC",
    count: 5,
  });
  const [inputs, setInputs] = React.useState<CronInputs>(emptyInputs);
  const [result, setResult] = React.useState<CronPreviewResult | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  const report = result ? formatReport(result) : "";
  useToolTextOutput(report);

  React.useEffect(() => {
    const browserTimeZone = new Intl.DateTimeFormat().resolvedOptions()
      .timeZone;
    if (browserTimeZone && supportedTimeZones.has(browserTimeZone)) {
      setSettings((current) => ({ ...current, timeZone: browserTimeZone }));
    }
  }, [supportedTimeZones]);

  const clearResult = React.useCallback(() => {
    setResult(null);
    setError(null);
  }, []);

  const applySettings = React.useCallback(
    (value: unknown) => {
      if (!isSettings(value, supportedTimeZones)) return false;
      setSettings(value);
      setInputs(emptyInputs());
      clearResult();
      return true;
    },
    [clearResult, supportedTimeZones],
  );

  useToolPresetAdapter({
    kind: "cron",
    version: 1,
    capture: () => settings,
    apply: applySettings,
  });

  const execute = React.useCallback((state: CronWorkbenchState) => {
    let expression = state.inputs.expression;
    if (state.settings.mode === "builder") {
      const built = buildCronExpression(state.inputs.fields);
      if (!built.ok) return built;
      expression = built.value.normalizedExpression;
    }
    return previewCron({
      expression,
      timeZone: state.settings.timeZone,
      referenceInstant: state.inputs.referenceInstant,
      count: state.settings.count,
    });
  }, []);

  React.useEffect(
    () =>
      registerRestore({
        kind: "cron",
        hasContent: () =>
          Boolean(inputs.expression.trim()) ||
          fieldNames.some((name) => inputs.fields[name] !== "*") ||
          Boolean(result),
        restore: (snapshot: ToolHistorySnapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "cron" ||
            !snapshot.state ||
            typeof snapshot.state !== "object"
          ) {
            return;
          }
          const state = snapshot.state as Partial<CronWorkbenchState>;
          if (
            !isSettings(state.settings, supportedTimeZones) ||
            !isInputs(state.inputs)
          ) {
            return;
          }
          const restored = execute({
            settings: state.settings,
            inputs: state.inputs,
          });
          setSettings(state.settings);
          setInputs(state.inputs);
          setResult(restored.ok ? restored.value : null);
          setError(restored.ok ? null : localizedError(restored.error, locale));
        },
      }),
    [
      execute,
      inputs.expression,
      inputs.fields,
      locale,
      registerRestore,
      result,
      supportedTimeZones,
    ],
  );

  function updateInput<Key extends keyof CronInputs>(
    key: Key,
    value: CronInputs[Key],
  ) {
    setInputs((current) => ({ ...current, [key]: value }));
    clearResult();
  }

  function updateField(name: keyof CronExpressionFields, value: string) {
    setInputs((current) => ({
      ...current,
      fields: { ...current.fields, [name]: value },
    }));
    clearResult();
  }

  function run() {
    const state = { settings, inputs };
    const startedAt = Date.now();
    const next = execute(state);
    if (!next.ok) {
      setResult(null);
      setError(localizedError(next.error, locale));
      return;
    }
    setResult(next.value);
    setError(null);
    if (settings.mode === "builder") {
      setInputs((current) => ({
        ...current,
        expression: next.value.expression.normalizedExpression,
      }));
    }
    void recordSuccess({
      action: settings.mode,
      startedAt,
      input: {
        expression: next.value.expression.normalizedExpression,
        timeZone: settings.timeZone,
        referenceInstant: inputs.referenceInstant,
        count: settings.count,
      },
      output: next.value,
      detail: `${next.value.expression.normalizedExpression} · ${next.value.executions.length}`,
      snapshot: { version: 1, kind: "cron", state },
    });
  }

  function clear() {
    setInputs(emptyInputs());
    clearResult();
  }

  async function copyValue(value: string) {
    try {
      await copyText(value, locale);
    } catch {
      toast.error(copy.copyFailed);
    }
  }

  function downloadReport() {
    downloadText(report, "cron-report.txt");
    toast.success(copy.downloaded);
  }

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-muted/20 flex flex-wrap items-end gap-3 border-b p-3 text-sm">
        <label className="flex min-w-48 flex-1 flex-col gap-1">
          <span className="text-xs font-medium">{copy.mode}</span>
          <Select
            value={settings.mode}
            onValueChange={(mode) => {
              setSettings((current) => ({
                ...current,
                mode: mode as CronMode,
              }));
              clearResult();
            }}
          >
            <SelectTrigger aria-label={copy.mode} controlSize="sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {modes.map((mode) => (
                <SelectItem key={mode} value={mode}>
                  {copy.modes[mode]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>
        <div className="flex min-w-48 flex-1 flex-col gap-1">
          <span className="text-xs font-medium">{copy.timeZone}</span>
          <TimeZonePicker
            label={copy.timeZone}
            value={settings.timeZone}
            options={baseOptions}
            searchPlaceholder={copy.searchTimeZones}
            emptyText={copy.noTimeZone}
            onChange={(timeZone) => {
              setSettings((current) => ({ ...current, timeZone }));
              clearResult();
            }}
          />
        </div>
        <label className="flex w-28 flex-col gap-1">
          <span className="text-xs font-medium">{copy.count}</span>
          <Input
            type="number"
            controlSize="sm"
            aria-label={copy.count}
            min={minimumCronPreviewCount}
            max={maximumCronPreviewCount}
            value={settings.count}
            onChange={(event) => {
              setSettings((current) => ({
                ...current,
                count: Number(event.target.value),
              }));
              clearResult();
            }}
          />
        </label>
        <div className="flex gap-2">
          <Button type="button" size="sm" onClick={run}>
            <Play />
            {settings.mode === "builder" ? copy.buildRun : copy.run}
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={clear}>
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
        <section className="flex min-h-72 flex-col gap-4 p-3">
          <h2 className="text-xs font-semibold">{copy.input}</h2>
          {settings.mode === "expression" ? (
            <label className="flex flex-col gap-2">
              <span className="text-xs font-semibold">{copy.expression}</span>
              <WorkspaceInput
                aria-label={copy.expression}
                value={inputs.expression}
                maxLength={maximumCronExpressionLength}
                placeholder={copy.expressionPlaceholder}
                className="font-mono"
                onChange={(event) =>
                  updateInput("expression", event.target.value)
                }
              />
            </label>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {fieldNames.map((name) => (
                <label key={name} className="flex flex-col gap-2">
                  <span className="text-xs font-semibold">
                    {copy.fields[name]}
                  </span>
                  <WorkspaceInput
                    aria-label={copy.fields[name]}
                    value={inputs.fields[name]}
                    maxLength={maximumCronExpressionLength}
                    className="font-mono"
                    onChange={(event) => updateField(name, event.target.value)}
                  />
                </label>
              ))}
            </div>
          )}
          <label className="flex flex-col gap-2">
            <span className="text-xs font-semibold">
              {copy.referenceInstant}
            </span>
            <div className="flex flex-wrap gap-2">
              <WorkspaceInput
                aria-label={copy.referenceInstant}
                value={inputs.referenceInstant}
                className="min-w-64 flex-1 font-mono"
                onChange={(event) =>
                  updateInput("referenceInstant", event.target.value)
                }
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  updateInput("referenceInstant", new Date().toISOString())
                }
              >
                <RefreshCw />
                {copy.useNow}
              </Button>
            </div>
          </label>
          {error ? (
            <p
              role="alert"
              className="border-destructive/40 bg-destructive/5 text-destructive rounded-md border p-3 text-xs"
            >
              {error}
            </p>
          ) : null}
        </section>

        <section className="flex min-h-72 flex-col gap-4 p-3">
          <h2 className="text-xs font-semibold">{copy.result}</h2>
          {result ? (
            <>
              <div className="grid gap-3">
                <ResultField
                  label={copy.normalized}
                  value={result.expression.normalizedExpression}
                  copyLabel={copy.copy}
                  onCopy={() =>
                    void copyValue(result.expression.normalizedExpression)
                  }
                />
                <ResultField
                  label={copy.dayMatching}
                  value={copy.dayRules[result.expression.dayMatching]}
                  copyLabel={copy.copy}
                  onCopy={() => void copyValue(result.expression.dayMatching)}
                />
              </div>
              <div className="rounded-md border p-3">
                <h3 className="mb-2 text-xs font-semibold">
                  {copy.parsedFields}
                </h3>
                <dl className="grid gap-2 text-xs sm:grid-cols-2">
                  {fieldNames.map((name) => (
                    <div key={name}>
                      <dt className="text-muted-foreground">
                        {copy.fields[name]}
                      </dt>
                      <dd className="font-mono break-all">
                        {result.expression.fields[name].values.join(",")}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
              <div className="space-y-3">
                <h3 className="text-xs font-semibold">{copy.executions}</h3>
                {result.executions.length === 0 ? (
                  <p className="text-muted-foreground text-sm">
                    {copy.noExecutions}
                  </p>
                ) : (
                  result.executions.map((execution, index) => (
                    <div
                      key={execution.epochMilliseconds}
                      className="rounded-md border p-3 text-xs"
                    >
                      <div className="mb-2 flex items-center gap-2">
                        <h4 className="mr-auto font-semibold">
                          {copy.execution(index + 1)}
                        </h4>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          aria-label={`${copy.copy} ${copy.execution(index + 1)}`}
                          onClick={() => void copyValue(execution.iso8601)}
                        >
                          <Clipboard />
                          {copy.copy}
                        </Button>
                      </div>
                      <dl className="grid gap-2">
                        <div>
                          <dt className="text-muted-foreground">
                            {copy.isoInstant}
                          </dt>
                          <dd className="font-mono break-all">
                            {execution.iso8601}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-muted-foreground">
                            {copy.localTime}
                          </dt>
                          <dd className="font-mono break-all">
                            {execution.offsetDateTime}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-muted-foreground">
                            {copy.utcOffset}
                          </dt>
                          <dd className="font-mono">{execution.offset}</dd>
                        </div>
                      </dl>
                    </div>
                  ))
                )}
                {result.searchLimitReached ? (
                  <p className="text-muted-foreground text-xs">
                    {copy.exhausted}
                  </p>
                ) : null}
              </div>
              <div className="mt-auto flex flex-wrap gap-2 border-t pt-3">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void copyValue(report)}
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
            <p className="text-muted-foreground text-sm">{copy.emptyResult}</p>
          )}
        </section>
      </div>
    </div>
  );
}
