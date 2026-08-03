"use client";

import { Clipboard, Download, Eraser, Play, TriangleAlert } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { useToolExecutionHistory } from "@/components/layout/tool-history-provider";
import {
  useToolPresetAdapter,
  useToolTextOutput,
} from "@/components/layout/tool-workspace-provider";
import { Badge } from "@/components/ui/badge";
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
import {
  WorkspaceCodeEditor as CodeEditor,
  WorkspaceInput,
} from "@/features/tools/workspace-fields";
import type { Locale } from "@/lib/i18n/config";
import {
  businessDayHolidayLimit,
  countBusinessDays,
  shiftBusinessDays,
} from "@/lib/tools/business-day/transform";
import type {
  BusinessDayCountResult,
  BusinessDayShiftResult,
  IsoWeekday,
} from "@/lib/tools/business-day/types";
import type { ToolError } from "@/lib/tools/types";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { getCodeLanguage } from "../data-format/editor-language";
import { getEditorHistoryControls } from "../editor-history";
import { copyText, downloadText } from "../text/text-tool-shared";

type BusinessDayMode = "count" | "shift";

interface SafeSettings {
  mode: BusinessDayMode;
  weekendDays: IsoWeekday[];
}

interface HistoryState {
  settings: SafeSettings;
  firstDate: string;
  secondValue: string;
  holidays: string;
}

type BusinessDayResult =
  | { mode: "count"; value: BusinessDayCountResult }
  | { mode: "shift"; value: BusinessDayShiftResult };

const defaultWeekendDays: IsoWeekday[] = [6, 7];
const isoWeekdays: IsoWeekday[] = [1, 2, 3, 4, 5, 6, 7];

function localCalendarDate() {
  const now = new Date();
  return [
    String(now.getFullYear()).padStart(4, "0"),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");
}

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    mode: zh ? "计算类型" : "Calculation type",
    countMode: zh ? "区间统计" : "Range count",
    shiftMode: zh ? "日期推算" : "Date shift",
    calculate: zh ? "计算" : "Calculate",
    clear: zh ? "清空" : "Clear",
    startDate: zh ? "开始日期" : "Start date",
    endDate: zh ? "结束日期" : "End date",
    businessDaysToShift: zh ? "推算工作日数" : "Business days to shift",
    datePlaceholder: "YYYY-MM-DD",
    weekends: zh ? "周末" : "Weekend days",
    holidays: zh ? "节假日" : "Holidays",
    holidaysHint: zh
      ? "每行一个 YYYY-MM-DD；空行会忽略，重复日期会自动去重。"
      : "One YYYY-MM-DD per line. Empty lines are ignored and duplicates are removed.",
    holidaysPlaceholder: "2026-01-01\n2026-05-01",
    result: zh ? "计算结果" : "Calculation result",
    emptyCount: zh
      ? "输入开始和结束日期后，将显示闭区间内的工作日、周末和节假日数量。"
      : "Enter start and end dates to count business, weekend, and holiday days in the inclusive range.",
    emptyShift: zh
      ? "输入开始日期和有符号工作日数后，将显示推算日期和跳过的非工作日。"
      : "Enter a start date and signed business-day count to see the shifted date and skipped non-business days.",
    direction: zh ? "方向" : "Direction",
    forward: zh ? "正向" : "Forward",
    reverse: zh ? "反向" : "Reverse",
    same: zh ? "不移动" : "No movement",
    resultDate: zh ? "结果日期" : "Result date",
    businessDays: zh ? "工作日" : "Business days",
    calendarDays: zh ? "自然日（含两端）" : "Calendar days (inclusive)",
    calendarDaysTraversed: zh ? "经过的自然日" : "Calendar days traversed",
    weekendDays: zh ? "周末天数" : "Weekend days",
    holidayDays: zh ? "节假日天数" : "Holiday days",
    skippedWeekendDays: zh ? "跳过的周末" : "Skipped weekend days",
    skippedHolidayDays: zh ? "跳过的节假日" : "Skipped holiday days",
    requestedBusinessDays: zh ? "请求的工作日数" : "Requested business days",
    copyValue: zh ? "复制" : "Copy",
    copyReport: zh ? "复制完整报告" : "Copy full report",
    downloadReport: zh ? "下载报告" : "Download report",
    downloaded: zh ? "已开始下载" : "Download started",
    copyFailed: zh ? "复制失败" : "Copy failed",
    ruleNotice: zh
      ? "区间统计包含开始和结束日期；反向区间保留方向。日期推算不计起始日，正数向后、负数向前，零保持原日期。节假日与周末重合时只按周末统计。"
      : "Range counts include both endpoints and preserve reverse direction. Date shifts exclude the start date: positive moves forward, negative moves backward, and zero keeps the original date. Holidays that overlap weekends count only as weekends.",
    weekdays: zh
      ? ["周一", "周二", "周三", "周四", "周五", "周六", "周日"]
      : [
          "Monday",
          "Tuesday",
          "Wednesday",
          "Thursday",
          "Friday",
          "Saturday",
          "Sunday",
        ],
  };
}

function parseHolidayLines(value: string) {
  return value
    .split(/\r?\n/u)
    .map((line) => line.trim())
    .filter(Boolean);
}

function isSafeSettings(value: unknown): value is SafeSettings {
  if (!value || typeof value !== "object") return false;
  const next = value as Partial<SafeSettings>;
  if (next.mode !== "count" && next.mode !== "shift") return false;
  if (!Array.isArray(next.weekendDays) || next.weekendDays.length >= 7) {
    return false;
  }
  const unique = new Set(next.weekendDays);
  return (
    unique.size === next.weekendDays.length &&
    next.weekendDays.every(
      (day) => Number.isInteger(day) && day >= 1 && day <= 7,
    )
  );
}

function isHistoryState(value: unknown): value is HistoryState {
  if (!value || typeof value !== "object") return false;
  const next = value as Partial<HistoryState>;
  return (
    isSafeSettings(next.settings) &&
    typeof next.firstDate === "string" &&
    typeof next.secondValue === "string" &&
    typeof next.holidays === "string"
  );
}

function directionLabel(
  direction: BusinessDayCountResult["direction"],
  locale: Locale,
) {
  const copy = copyFor(locale);
  if (direction === "forward") return copy.forward;
  if (direction === "reverse") return copy.reverse;
  return copy.same;
}

function formatReport(result: BusinessDayResult) {
  if (result.mode === "count") {
    const value = result.value;
    return [
      "Calculation: business day range count",
      `Start date: ${value.startDate}`,
      `End date: ${value.endDate}`,
      `Direction: ${value.direction}`,
      "Boundary: inclusive",
      `Calendar days: ${value.calendarDays}`,
      `Business days: ${value.businessDays}`,
      `Weekend days: ${value.weekendDays}`,
      `Holiday days: ${value.holidayDays}`,
    ].join("\n");
  }

  const value = result.value;
  return [
    "Calculation: business day date shift",
    `Start date: ${value.startDate}`,
    `Requested business days: ${value.requestedBusinessDays}`,
    `Direction: ${value.direction}`,
    `Result date: ${value.resultDate}`,
    `Calendar days traversed: ${value.calendarDaysTraversed}`,
    `Skipped weekend days: ${value.skippedWeekendDays}`,
    `Skipped holiday days: ${value.skippedHolidayDays}`,
  ].join("\n");
}

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  if (error.path === "calendar.weekendDays") {
    return "不能把一周七天全部设为周末；请至少保留一个工作日。";
  }
  if (error.path?.startsWith("calendar.holidays")) {
    if (error.code === "LIMIT_EXCEEDED") {
      return `节假日不能超过 ${businessDayHolidayLimit} 行。`;
    }
    return "节假日无效。请每行输入一个 YYYY-MM-DD，年份范围为 0001–9999。";
  }
  if (error.path === "businessDays") {
    if (error.code === "LIMIT_EXCEEDED") return "推算工作日数超出支持范围。";
    if (error.message.includes("calendar range")) {
      return "推算结果超出 0001-01-01 至 9999-12-31 的支持范围。";
    }
    return "推算工作日数必须是安全整数。";
  }
  const label = error.path === "endDate" ? "结束日期" : "开始日期";
  if (error.code === "EMPTY_INPUT") return `请输入${label}。`;
  return `${label}无效。请使用 YYYY-MM-DD，年份范围为 0001–9999。`;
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

export function BusinessDayWorkbench({ locale }: { locale: Locale }) {
  const copy = copyFor(locale);
  const [mode, setMode] = React.useState<BusinessDayMode>("count");
  const [countStartDate, setCountStartDate] = React.useState("");
  const [countEndDate, setCountEndDate] = React.useState("");
  const [shiftStartDate, setShiftStartDate] = React.useState(localCalendarDate);
  const [shiftAmount, setShiftAmount] = React.useState("");
  const [weekendDays, setWeekendDays] =
    React.useState<IsoWeekday[]>(defaultWeekendDays);
  const [holidays, setHolidays] = React.useState("");
  const [result, setResult] = React.useState<BusinessDayResult | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  const settings = React.useMemo(
    () => ({ mode, weekendDays: [...weekendDays] }),
    [mode, weekendDays],
  );
  const report = result ? formatReport(result) : "";
  useToolTextOutput(report);

  const clearResult = React.useCallback(() => {
    setResult(null);
    setError(null);
  }, []);

  const applySettings = React.useCallback(
    (value: unknown) => {
      if (!isSafeSettings(value)) return false;
      setMode(value.mode);
      setWeekendDays(
        [...value.weekendDays].sort((left, right) => left - right),
      );
      clearResult();
      return true;
    },
    [clearResult],
  );

  useToolPresetAdapter({
    kind: "business-day",
    version: 1,
    capture: () => settings,
    apply: applySettings,
  });

  React.useEffect(
    () =>
      registerRestore({
        kind: "business-day",
        hasContent: () =>
          mode === "count"
            ? Boolean(countStartDate || countEndDate || holidays || result)
            : Boolean(shiftAmount || holidays || result),
        restore: (snapshot: ToolHistorySnapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "business-day" ||
            !isHistoryState(snapshot.state)
          ) {
            return;
          }
          const state = snapshot.state;
          setMode(state.settings.mode);
          setWeekendDays([...state.settings.weekendDays]);
          setHolidays(state.holidays);
          const calendar = {
            weekendDays: state.settings.weekendDays,
            holidays: parseHolidayLines(state.holidays),
          };

          if (state.settings.mode === "count") {
            setCountStartDate(state.firstDate);
            setCountEndDate(state.secondValue);
            const restored = countBusinessDays({
              startDate: state.firstDate,
              endDate: state.secondValue,
              calendar,
            });
            setResult(
              restored.ok ? { mode: "count", value: restored.value } : null,
            );
            setError(
              restored.ok ? null : localizedError(restored.error, locale),
            );
            return;
          }

          setShiftStartDate(state.firstDate);
          setShiftAmount(state.secondValue);
          const restored = shiftBusinessDays({
            startDate: state.firstDate,
            businessDays: Number(state.secondValue),
            calendar,
          });
          setResult(
            restored.ok ? { mode: "shift", value: restored.value } : null,
          );
          setError(restored.ok ? null : localizedError(restored.error, locale));
        },
      }),
    [
      countEndDate,
      countStartDate,
      holidays,
      locale,
      mode,
      registerRestore,
      result,
      shiftAmount,
      shiftStartDate,
    ],
  );

  function run() {
    const startedAt = Date.now();
    const calendar = {
      weekendDays,
      holidays: parseHolidayLines(holidays),
    };
    if (mode === "count") {
      const request = {
        startDate: countStartDate,
        endDate: countEndDate,
        calendar,
      };
      const next = countBusinessDays(request);
      if (!next.ok) {
        setResult(null);
        setError(localizedError(next.error, locale));
        return;
      }
      setResult({ mode: "count", value: next.value });
      setError(null);
      void recordSuccess({
        action: "count",
        startedAt,
        input: request,
        output: next.value,
        detail: `${next.value.direction} · ${next.value.businessDays} business days`,
        snapshot: {
          version: 1,
          kind: "business-day",
          state: {
            settings,
            firstDate: countStartDate,
            secondValue: countEndDate,
            holidays,
          } satisfies HistoryState,
        },
      });
      return;
    }

    const request = {
      startDate: shiftStartDate,
      businessDays: Number(shiftAmount),
      calendar,
    };
    const next = shiftBusinessDays(request);
    if (!next.ok) {
      setResult(null);
      setError(localizedError(next.error, locale));
      return;
    }
    setResult({ mode: "shift", value: next.value });
    setError(null);
    void recordSuccess({
      action: "shift",
      startedAt,
      input: request,
      output: next.value,
      detail: `${next.value.requestedBusinessDays} business days · ${next.value.resultDate}`,
      snapshot: {
        version: 1,
        kind: "business-day",
        state: {
          settings,
          firstDate: shiftStartDate,
          secondValue: shiftAmount,
          holidays,
        } satisfies HistoryState,
      },
    });
  }

  function clear() {
    if (mode === "count") {
      setCountStartDate("");
      setCountEndDate("");
    } else {
      setShiftStartDate("");
      setShiftAmount("");
    }
    setHolidays("");
    clearResult();
  }

  function toggleWeekend(day: IsoWeekday, checked: boolean) {
    setWeekendDays((current) =>
      checked
        ? [...current, day].sort((left, right) => left - right)
        : current.filter((value) => value !== day),
    );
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
    downloadText(report, "business-day-report.txt");
    toast.success(copy.downloaded);
  }

  const ready =
    mode === "count"
      ? Boolean(countStartDate.trim() && countEndDate.trim())
      : Boolean(shiftStartDate.trim() && shiftAmount.trim());

  const fields: [string, string][] =
    result?.mode === "count"
      ? [
          [copy.businessDays, String(result.value.businessDays)],
          [copy.calendarDays, String(result.value.calendarDays)],
          [copy.weekendDays, String(result.value.weekendDays)],
          [copy.holidayDays, String(result.value.holidayDays)],
        ]
      : result?.mode === "shift"
        ? [
            [copy.resultDate, result.value.resultDate],
            [
              copy.requestedBusinessDays,
              String(result.value.requestedBusinessDays),
            ],
            [
              copy.calendarDaysTraversed,
              String(result.value.calendarDaysTraversed),
            ],
            [copy.skippedWeekendDays, String(result.value.skippedWeekendDays)],
            [copy.skippedHolidayDays, String(result.value.skippedHolidayDays)],
          ]
        : [];

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-muted/20 flex flex-wrap items-center gap-3 border-b p-3 text-sm">
        <label className="inline-flex items-center gap-2">
          <span>{copy.mode}</span>
          <Select
            value={mode}
            onValueChange={(value) => {
              setMode(value as BusinessDayMode);
              clearResult();
            }}
          >
            <SelectTrigger aria-label={copy.mode} controlSize="sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="count">{copy.countMode}</SelectItem>
              <SelectItem value="shift">{copy.shiftMode}</SelectItem>
            </SelectContent>
          </Select>
        </label>
        <Button type="button" size="sm" disabled={!ready} onClick={run}>
          <Play />
          {copy.calculate}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={clear}>
          <Eraser />
          {copy.clear}
        </Button>
      </div>
      <p className="flex items-start gap-2 border-b px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
        <TriangleAlert className="mt-0.5 size-4 shrink-0" />
        {copy.ruleNotice}
      </p>
      <div className="grid flex-1 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:divide-x">
        <section className="grid min-h-72 content-start gap-4 p-3">
          <div className="grid gap-4 sm:grid-cols-2">
            {mode === "count" ? (
              <>
                <label className="grid gap-2 text-xs font-semibold">
                  <span>{copy.startDate}</span>
                  <WorkspaceInput
                    aria-label={copy.startDate}
                    value={countStartDate}
                    placeholder={copy.datePlaceholder}
                    onChange={(event) => {
                      setCountStartDate(event.target.value);
                      clearResult();
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && ready) run();
                    }}
                  />
                </label>
                <label className="grid gap-2 text-xs font-semibold">
                  <span>{copy.endDate}</span>
                  <Input
                    aria-label={copy.endDate}
                    value={countEndDate}
                    placeholder={copy.datePlaceholder}
                    onChange={(event) => {
                      setCountEndDate(event.target.value);
                      clearResult();
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && ready) run();
                    }}
                  />
                </label>
              </>
            ) : (
              <>
                <label className="grid gap-2 text-xs font-semibold">
                  <span>{copy.startDate}</span>
                  <WorkspaceInput
                    aria-label={copy.startDate}
                    value={shiftStartDate}
                    placeholder={copy.datePlaceholder}
                    onChange={(event) => {
                      setShiftStartDate(event.target.value);
                      clearResult();
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && ready) run();
                    }}
                  />
                </label>
                <label className="grid gap-2 text-xs font-semibold">
                  <span>{copy.businessDaysToShift}</span>
                  <Input
                    aria-label={copy.businessDaysToShift}
                    inputMode="numeric"
                    value={shiftAmount}
                    placeholder="10"
                    onChange={(event) => {
                      setShiftAmount(event.target.value);
                      clearResult();
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && ready) run();
                    }}
                  />
                </label>
              </>
            )}
          </div>

          <fieldset className="grid gap-2">
            <legend className="text-xs font-semibold">{copy.weekends}</legend>
            <div className="flex flex-wrap gap-x-4 gap-y-2">
              {isoWeekdays.map((day) => (
                <label key={day} className={compactCheckboxLabelClasses}>
                  <Checkbox
                    checked={weekendDays.includes(day)}
                    aria-label={copy.weekdays[day - 1]}
                    onCheckedChange={(checked) =>
                      toggleWeekend(day, checked === true)
                    }
                  />
                  <span>{copy.weekdays[day - 1]}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="grid gap-2 text-xs font-semibold">
            <span id="business-day-holidays-label">{copy.holidays}</span>
            <CodeEditor
              ariaLabelledBy="business-day-holidays-label"
              value={holidays}
              placeholder={copy.holidaysPlaceholder}
              className="min-h-28 font-mono text-xs"
              language={getCodeLanguage("plain-text")}
              languageName="plain-text"
              historyControls={getEditorHistoryControls(locale)}
              onChange={(value) => {
                setHolidays(value);
                clearResult();
              }}
            />
            <span className="text-muted-foreground font-normal">
              {copy.holidaysHint}
            </span>
          </div>

          {error ? (
            <p role="alert" className="text-xs text-red-600 dark:text-red-400">
              {error}
            </p>
          ) : null}
        </section>

        <section className="flex min-h-96 flex-col p-3">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <h2 className="mr-auto text-xs font-semibold">{copy.result}</h2>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={!result}
              onClick={() => void copyValue(report)}
            >
              <Clipboard />
              {copy.copyReport}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={!result}
              onClick={downloadReport}
            >
              <Download />
              {copy.downloadReport}
            </Button>
          </div>
          {result ? (
            <>
              <div className="mb-3 flex items-center gap-2 text-xs">
                <span className="text-muted-foreground">{copy.direction}:</span>
                <Badge variant="secondary">
                  {directionLabel(result.value.direction, locale)}
                </Badge>
              </div>
              <div className="grid gap-3 xl:grid-cols-2">
                {fields.map(([label, value]) => (
                  <ResultField
                    key={label}
                    label={label}
                    value={value}
                    copyLabel={copy.copyValue}
                    onCopy={() => void copyValue(value)}
                  />
                ))}
              </div>
            </>
          ) : (
            <div className="text-muted-foreground grid flex-1 place-items-center rounded-md border border-dashed p-6 text-center text-sm">
              {mode === "count" ? copy.emptyCount : copy.emptyShift}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
