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
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { WorkspaceInput } from "@/features/tools/workspace-fields";
import type { Locale } from "@/lib/i18n/config";
import { formatLocalizedCopy } from "@/lib/i18n/copy";
import {
  dateDifferenceCopyFor,
  dateDifferenceErrorCopyFor,
} from "@/lib/i18n/tool-copy/date-difference";
import {
  calculateAge,
  calculateDateDifference,
  calendarDateInputCharacterLimit,
} from "@/lib/tools/date-difference/transform";
import type {
  AgeCalculationResult,
  CalendarSpan,
  DateDifferenceResult,
} from "@/lib/tools/date-difference/types";
import type { ToolError } from "@/lib/tools/types";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { copyText, downloadText } from "../text/text-tool-shared";
import { ToolErrorAlert } from "../tool-feedback-shared";

type CalculationMode = "difference" | "age";

interface SafeSettings {
  mode: CalculationMode;
}

type CalculationResult =
  | { mode: "difference"; value: DateDifferenceResult }
  | { mode: "age"; value: AgeCalculationResult };

function localCalendarDate() {
  const now = new Date();
  return [
    String(now.getFullYear()).padStart(4, "0"),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");
}

function formatSpan(span: CalendarSpan, locale: Locale) {
  const copy = dateDifferenceCopyFor(locale);
  return `${span.years} ${copy.years}, ${span.months} ${copy.months}, ${span.days} ${copy.days}`;
}

function formatReport(result: CalculationResult) {
  if (result.mode === "difference") {
    const value = result.value;
    return [
      "Calculation: date difference",
      `Start date: ${value.startDate}`,
      `End date: ${value.endDate}`,
      `Direction: ${value.direction}`,
      `Signed total days: ${value.signedTotalDays}`,
      `Absolute total days: ${value.absoluteTotalDays}`,
      `Calendar span: ${value.calendarSpan.years} years, ${value.calendarSpan.months} months, ${value.calendarSpan.days} days`,
    ].join("\n");
  }

  const value = result.value;
  return [
    "Calculation: age",
    `Birth date: ${value.birthDate}`,
    `As-of date: ${value.asOfDate}`,
    `Complete age: ${value.age.years} years, ${value.age.months} months, ${value.age.days} days`,
    `Total days: ${value.totalDays}`,
  ].join("\n");
}

function isSettings(value: unknown): value is SafeSettings {
  if (!value || typeof value !== "object") return false;
  const next = value as Partial<SafeSettings>;
  return next.mode === "difference" || next.mode === "age";
}

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  const errors = dateDifferenceErrorCopyFor(locale);
  const label =
    error.path === "startDate"
      ? errors.startDateLabel
      : error.path === "endDate"
        ? errors.endDateLabel
        : error.path === "birthDate"
          ? errors.birthDateLabel
          : error.path === "asOfDate"
            ? errors.asOfDateLabel
            : errors.dateLabel;
  if (
    error.path === "asOfDate" &&
    error.code === "INVALID_INPUT" &&
    error.message.includes("earlier")
  ) {
    return errors.asOfBeforeBirth;
  }
  if (error.code === "EMPTY_INPUT") {
    return formatLocalizedCopy(errors.emptyDate, { label });
  }
  if (error.code === "LIMIT_EXCEEDED") {
    return formatLocalizedCopy(errors.limitDate, {
      label,
      limit: calendarDateInputCharacterLimit,
    });
  }
  return formatLocalizedCopy(errors.invalidDate, { label });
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

export function DateDifferenceWorkbench({ locale }: { locale: Locale }) {
  const copy = dateDifferenceCopyFor(locale);
  const [mode, setMode] = React.useState<CalculationMode>("difference");
  const [startDate, setStartDate] = React.useState("");
  const [endDate, setEndDate] = React.useState("");
  const [birthDate, setBirthDate] = React.useState("");
  const [asOfDate, setAsOfDate] = React.useState(localCalendarDate);
  const [result, setResult] = React.useState<CalculationResult | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  const settings = React.useMemo(() => ({ mode }), [mode]);
  const report = result ? formatReport(result) : "";
  useToolTextOutput(report);

  const clearResult = React.useCallback(() => {
    setResult(null);
    setError(null);
  }, []);

  const applySettings = React.useCallback(
    (value: unknown) => {
      if (!isSettings(value)) return false;
      setMode(value.mode);
      clearResult();
      return true;
    },
    [clearResult],
  );

  useToolPresetAdapter({
    kind: "date-difference",
    version: 1,
    capture: () => settings,
    apply: applySettings,
  });

  React.useEffect(
    () =>
      registerRestore({
        kind: "date-difference",
        hasContent: () =>
          mode === "difference"
            ? Boolean(startDate || endDate || result)
            : Boolean(birthDate || result),
        restore: (snapshot: ToolHistorySnapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "date-difference" ||
            !snapshot.state ||
            typeof snapshot.state !== "object"
          ) {
            return;
          }
          const state = snapshot.state as Record<string, unknown>;
          if (
            !isSettings(state.settings) ||
            typeof state.firstDate !== "string" ||
            typeof state.secondDate !== "string"
          ) {
            return;
          }

          setMode(state.settings.mode);
          if (state.settings.mode === "difference") {
            const restored = calculateDateDifference({
              startDate: state.firstDate,
              endDate: state.secondDate,
            });
            setStartDate(state.firstDate);
            setEndDate(state.secondDate);
            setResult(
              restored.ok
                ? { mode: "difference", value: restored.value }
                : null,
            );
            setError(
              restored.ok ? null : localizedError(restored.error, locale),
            );
          } else {
            const restored = calculateAge({
              birthDate: state.firstDate,
              asOfDate: state.secondDate,
            });
            setBirthDate(state.firstDate);
            setAsOfDate(state.secondDate);
            setResult(
              restored.ok ? { mode: "age", value: restored.value } : null,
            );
            setError(
              restored.ok ? null : localizedError(restored.error, locale),
            );
          }
        },
      }),
    [
      asOfDate,
      birthDate,
      endDate,
      locale,
      mode,
      registerRestore,
      result,
      startDate,
    ],
  );

  function run() {
    const startedAt = Date.now();
    if (mode === "difference") {
      const request = { startDate, endDate };
      const next = calculateDateDifference(request);
      if (!next.ok) {
        setResult(null);
        setError(localizedError(next.error, locale));
        return;
      }
      const nextResult: CalculationResult = {
        mode: "difference",
        value: next.value,
      };
      setResult(nextResult);
      setError(null);
      void recordSuccess({
        action: "calculate",
        startedAt,
        input: request,
        output: next.value,
        detail: `${next.value.direction} · ${next.value.signedTotalDays} days`,
        snapshot: {
          version: 1,
          kind: "date-difference",
          state: {
            settings,
            firstDate: startDate,
            secondDate: endDate,
          },
        },
      });
      return;
    }

    const request = { birthDate, asOfDate };
    const next = calculateAge(request);
    if (!next.ok) {
      setResult(null);
      setError(localizedError(next.error, locale));
      return;
    }
    const nextResult: CalculationResult = { mode: "age", value: next.value };
    setResult(nextResult);
    setError(null);
    void recordSuccess({
      action: "calculate",
      startedAt,
      input: request,
      output: next.value,
      detail: `${next.value.age.years} years`,
      snapshot: {
        version: 1,
        kind: "date-difference",
        state: {
          settings,
          firstDate: birthDate,
          secondDate: asOfDate,
        },
      },
    });
  }

  async function copyValue(value: string) {
    await copyText(value, locale);
  }

  function clear() {
    if (mode === "difference") {
      setStartDate("");
      setEndDate("");
    } else {
      setBirthDate("");
      setAsOfDate("");
    }
    clearResult();
  }

  function downloadReport() {
    downloadText(report, "date-difference-report.txt");
    toast.success(copy.downloaded);
  }

  const ready =
    mode === "difference"
      ? Boolean(startDate.trim() && endDate.trim())
      : Boolean(birthDate.trim() && asOfDate.trim());

  const fields: [string, string][] =
    result?.mode === "difference"
      ? [
          [copy.signedDays, String(result.value.signedTotalDays)],
          [copy.absoluteDays, String(result.value.absoluteTotalDays)],
          [copy.calendarSpan, formatSpan(result.value.calendarSpan, locale)],
        ]
      : result?.mode === "age"
        ? [
            [copy.completeAge, formatSpan(result.value.age, locale)],
            [copy.totalDays, String(result.value.totalDays)],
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
              setMode(value as CalculationMode);
              clearResult();
            }}
          >
            <SelectTrigger aria-label={copy.mode} controlSize="sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="difference">{copy.differenceMode}</SelectItem>
              <SelectItem value="age">{copy.ageMode}</SelectItem>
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
      <div className="grid flex-1 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:divide-x">
        <section className="grid min-h-72 content-start gap-4 p-3 sm:grid-cols-2">
          {mode === "difference" ? (
            <>
              <DateInput
                id="date-difference-start"
                label={copy.startDate}
                value={startDate}
                placeholder={copy.datePlaceholder}
                onChange={(value) => {
                  setStartDate(value);
                  clearResult();
                }}
                onEnter={() => {
                  if (ready) run();
                }}
              />
              <DateInput
                id="date-difference-end"
                label={copy.endDate}
                value={endDate}
                placeholder={copy.datePlaceholder}
                onChange={(value) => {
                  setEndDate(value);
                  clearResult();
                }}
                onEnter={() => {
                  if (ready) run();
                }}
              />
            </>
          ) : (
            <>
              <DateInput
                id="date-difference-birth"
                label={copy.birthDate}
                value={birthDate}
                placeholder={copy.datePlaceholder}
                onChange={(value) => {
                  setBirthDate(value);
                  clearResult();
                }}
                onEnter={() => {
                  if (ready) run();
                }}
              />
              <DateInput
                id="date-difference-as-of"
                label={copy.asOfDate}
                value={asOfDate}
                placeholder={copy.datePlaceholder}
                onChange={(value) => {
                  setAsOfDate(value);
                  clearResult();
                }}
                onEnter={() => {
                  if (ready) run();
                }}
              />
            </>
          )}
          {error ? (
            <ToolErrorAlert variant="compact" className="sm:col-span-2">
              {error}
            </ToolErrorAlert>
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
              {result.mode === "difference" ? (
                <div className="mb-3 flex items-center gap-2 text-xs">
                  <span className="text-muted-foreground">
                    {copy.direction}:
                  </span>
                  <Badge variant="secondary">
                    {result.value.direction === "forward"
                      ? copy.forward
                      : result.value.direction === "reverse"
                        ? copy.reverse
                        : copy.same}
                  </Badge>
                </div>
              ) : null}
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
            <p className="text-muted-foreground m-auto max-w-md text-center text-sm">
              {mode === "difference" ? copy.emptyDifference : copy.emptyAge}
            </p>
          )}
        </section>
      </div>
    </div>
  );
}

function DateInput({
  id,
  label,
  value,
  placeholder,
  onChange,
  onEnter,
}: {
  id: string;
  label: string;
  value: string;
  placeholder: string;
  onChange: (value: string) => void;
  onEnter: () => void;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-xs font-semibold">
        {label}
      </label>
      <WorkspaceInput
        id={id}
        aria-label={label}
        value={value}
        maxLength={calendarDateInputCharacterLimit}
        placeholder={placeholder}
        inputMode="numeric"
        autoComplete="off"
        className="font-mono"
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") onEnter();
        }}
      />
    </div>
  );
}
