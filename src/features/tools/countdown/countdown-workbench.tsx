"use client";

import {
  Check,
  ChevronsUpDown,
  Clipboard,
  Download,
  Eraser,
  Play,
  TriangleAlert,
} from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { useToolExecutionHistory } from "@/components/layout/tool-history-provider";
import {
  useToolPresetAdapter,
  useToolTextOutput,
} from "@/components/layout/tool-workspace-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { WorkspaceInput } from "@/features/tools/workspace-fields";
import type { Locale } from "@/lib/i18n/config";
import { calculateCountdown } from "@/lib/tools/countdown/transform";
import type {
  CountdownRequest,
  CountdownResult,
  ResolvedCountdownResult,
} from "@/lib/tools/countdown/types";
import {
  listSupportedTimeZones,
  timeZoneInputCharacterLimit,
} from "@/lib/tools/time-zone/transform";
import {
  timeZoneDisambiguations,
  type TimeZoneDisambiguation,
} from "@/lib/tools/time-zone/types";
import type { ToolError } from "@/lib/tools/types";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { cn } from "@/lib/utils";
import { copyText, downloadText } from "../text/text-tool-shared";

interface SafeSettings {
  targetTimeZone: string;
  disambiguation: TimeZoneDisambiguation;
}

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    targetTimeZone: zh ? "目标时区" : "Target time zone",
    searchTimeZones: zh ? "搜索 IANA 时区…" : "Search IANA time zones…",
    noTimeZone: zh ? "没有匹配的时区。" : "No matching time zone.",
    disambiguation: zh ? "重复时间策略" : "Repeated-time policy",
    reject: zh ? "拒绝并显示候选" : "Reject and show candidates",
    earlier: zh ? "使用较早时刻" : "Use earlier instant",
    later: zh ? "使用较晚时刻" : "Use later instant",
    targetLocalDateTime: zh ? "目标当地日期时间" : "Target local date and time",
    targetPlaceholder: "YYYY-MM-DDTHH:mm[:ss[.SSS]]",
    start: zh ? "开始" : "Start",
    clear: zh ? "清空" : "Clear",
    ruleNotice: zh
      ? "目标使用显式 IANA 时区；重复或不存在的当地时间不会被静默调整。一天固定为 24 小时。"
      : "The target uses an explicit IANA time zone. Repeated or nonexistent local times are never adjusted silently. A day is fixed at 24 hours.",
    result: zh ? "倒计时结果" : "Countdown result",
    emptyResult: zh
      ? "输入目标当地时间并开始后，将在这里显示实时倒计时。"
      : "Enter a target local time and start to see the live countdown.",
    future: zh ? "距离目标" : "Until target",
    past: zh ? "目标已过去" : "Since target",
    now: zh ? "目标时刻" : "Target time",
    days: zh ? "天" : "Days",
    hours: zh ? "小时" : "Hours",
    minutes: zh ? "分钟" : "Minutes",
    seconds: zh ? "秒" : "Seconds",
    milliseconds: zh ? "毫秒" : "Milliseconds",
    targetInstant: zh ? "目标绝对时刻" : "Target instant",
    targetZonedTime: zh ? "目标带 offset 时间" : "Target offset date-time",
    signedDifference: zh ? "有符号毫秒差" : "Signed difference milliseconds",
    absoluteDifference: zh ? "绝对毫秒差" : "Absolute difference milliseconds",
    copyValue: zh ? "复制" : "Copy",
    copyReport: zh ? "复制完整报告" : "Copy full report",
    downloadReport: zh ? "下载报告" : "Download report",
    downloaded: zh ? "已开始下载" : "Download started",
    copyFailed: zh ? "复制失败" : "Copy failed",
    ambiguousTitle: zh ? "目标当地时间重复" : "Repeated target local time",
    ambiguousDescription: zh
      ? "该当地时间对应两个绝对时刻。请选择较早或较晚候选。"
      : "This local time maps to two absolute instants. Choose the earlier or later candidate.",
    candidate: (index: number) => (zh ? `候选 ${index}` : `Candidate ${index}`),
    useEarlier: zh ? "使用较早候选" : "Use earlier candidate",
    useLater: zh ? "使用较晚候选" : "Use later candidate",
    nonexistentTitle: zh
      ? "目标当地时间不存在"
      : "Target local time does not exist",
    nonexistentDescription: zh
      ? "该时间处于时区规则跳跃区间，未进行自动偏移。请选择另一个当地时间。"
      : "This time falls inside a time-zone rule gap. It was not shifted automatically; choose another local time.",
    resolvedEarlier: zh
      ? "重复时间已显式解析为较早时刻。"
      : "The repeated time was explicitly resolved to the earlier instant.",
    resolvedLater: zh
      ? "重复时间已显式解析为较晚时刻。"
      : "The repeated time was explicitly resolved to the later instant.",
  };
}

function formatReport(result: CountdownResult) {
  if (result.status === "nonexistent") {
    return [
      "Status: nonexistent",
      `Target local date-time: ${result.targetLocalDateTime}`,
      `Target time zone: ${result.targetTimeZone}`,
    ].join("\n");
  }
  if (result.status === "ambiguous") {
    return [
      "Status: ambiguous",
      `Target local date-time: ${result.targetLocalDateTime}`,
      `Target time zone: ${result.targetTimeZone}`,
      ...result.candidates.flatMap((candidate, index) => [
        `Candidate ${index + 1} ISO 8601: ${candidate.instant.iso8601}`,
        `Candidate ${index + 1} epoch milliseconds: ${candidate.instant.epochMilliseconds}`,
        `Candidate ${index + 1} zoned time: ${candidate.source.offsetDateTime}`,
      ]),
    ].join("\n");
  }
  return [
    "Status: resolved",
    `Direction: ${result.direction}`,
    `Target local date-time: ${result.target.source.localDateTime}`,
    `Target time zone: ${result.target.source.timeZone}`,
    `Target ISO 8601 instant: ${result.target.instant.iso8601}`,
    `Target offset date-time: ${result.target.source.offsetDateTime}`,
    `Reference ISO 8601 instant: ${result.reference.iso8601}`,
    `Signed difference milliseconds: ${result.signedDifferenceMilliseconds}`,
    `Absolute difference milliseconds: ${result.absoluteDifferenceMilliseconds}`,
    `Duration: ${result.duration.days} days, ${result.duration.hours} hours, ${result.duration.minutes} minutes, ${result.duration.seconds} seconds, ${result.duration.milliseconds} milliseconds`,
    ...result.warnings.map((warning) => `Warning: ${warning}`),
  ].join("\n");
}

function isSettings(
  value: unknown,
  supportedTimeZones: ReadonlySet<string>,
): value is SafeSettings {
  if (!value || typeof value !== "object") return false;
  const next = value as Partial<SafeSettings>;
  return (
    typeof next.targetTimeZone === "string" &&
    supportedTimeZones.has(next.targetTimeZone) &&
    timeZoneDisambiguations.includes(
      next.disambiguation as TimeZoneDisambiguation,
    )
  );
}

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  if (error.path === "targetLocalDateTime") {
    if (error.code === "EMPTY_INPUT") return "请输入目标当地日期时间。";
    if (error.code === "LIMIT_EXCEEDED")
      return `目标当地日期时间不能超过 ${timeZoneInputCharacterLimit} 个字符。`;
    return "目标当地日期时间无效。请使用 YYYY-MM-DDTHH:mm[:ss[.SSS]]，年份范围为 1970–9999。";
  }
  if (error.path === "targetTimeZone") return "目标时区不受当前浏览器支持。";
  return "倒计时请求无效。";
}

function TimeZonePicker({
  label,
  value,
  options,
  copy,
  onChange,
}: {
  label: string;
  value: string;
  options: readonly string[];
  copy: ReturnType<typeof copyFor>;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = React.useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          size="sm"
          variant="outline"
          role="combobox"
          aria-label={label}
          aria-expanded={open}
          className="max-w-64 justify-between font-mono text-xs"
        >
          <span className="truncate">{value}</span>
          <ChevronsUpDown className="opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 p-0">
        <Command>
          <CommandInput placeholder={copy.searchTimeZones} />
          <CommandList>
            <CommandEmpty>{copy.noTimeZone}</CommandEmpty>
            {options.map((timeZone) => (
              <CommandItem
                key={timeZone}
                value={timeZone}
                onSelect={() => {
                  onChange(timeZone);
                  setOpen(false);
                }}
              >
                <Check
                  className={cn(
                    "size-4",
                    value === timeZone ? "opacity-100" : "opacity-0",
                  )}
                />
                <span className="font-mono text-xs">{timeZone}</span>
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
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
  onCopy: (value: string) => void;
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
          onClick={() => onCopy(value)}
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

function ResolvedResultView({
  result,
  copy,
  onCopy,
}: {
  result: ResolvedCountdownResult;
  copy: ReturnType<typeof copyFor>;
  onCopy: (value: string) => void;
}) {
  const direction =
    result.direction === "future"
      ? copy.future
      : result.direction === "past"
        ? copy.past
        : copy.now;
  const durationFields = [
    [copy.days, result.duration.days],
    [copy.hours, result.duration.hours],
    [copy.minutes, result.duration.minutes],
    [copy.seconds, result.duration.seconds],
    [copy.milliseconds, result.duration.milliseconds],
  ] as const;

  return (
    <div className="space-y-3">
      <Badge variant="secondary">{direction}</Badge>
      {result.warnings.map((warning) => (
        <p
          key={warning}
          role="status"
          className="flex items-start gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 p-2 text-xs text-amber-800 dark:text-amber-200"
        >
          <TriangleAlert className="mt-0.5 size-4 shrink-0" />
          {warning === "AMBIGUOUS_TIME_RESOLVED_EARLIER"
            ? copy.resolvedEarlier
            : copy.resolvedLater}
        </p>
      ))}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {durationFields.map(([label, value]) => (
          <div key={label} className="rounded-md border p-3 text-center">
            <div className="font-mono text-xl font-semibold">{value}</div>
            <div className="text-muted-foreground text-xs">{label}</div>
          </div>
        ))}
      </div>
      <div className="grid gap-3 xl:grid-cols-2">
        <ResultField
          label={copy.targetInstant}
          value={result.target.instant.iso8601}
          copyLabel={copy.copyValue}
          onCopy={onCopy}
        />
        <ResultField
          label={copy.targetZonedTime}
          value={result.target.source.offsetDateTime}
          copyLabel={copy.copyValue}
          onCopy={onCopy}
        />
        <ResultField
          label={copy.signedDifference}
          value={String(result.signedDifferenceMilliseconds)}
          copyLabel={copy.copyValue}
          onCopy={onCopy}
        />
        <ResultField
          label={copy.absoluteDifference}
          value={String(result.absoluteDifferenceMilliseconds)}
          copyLabel={copy.copyValue}
          onCopy={onCopy}
        />
      </div>
    </div>
  );
}

export function CountdownWorkbench({ locale }: { locale: Locale }) {
  const copy = copyFor(locale);
  const baseOptions = React.useMemo(() => listSupportedTimeZones(), []);
  const [targetTimeZone, setTargetTimeZone] = React.useState("UTC");
  const [disambiguation, setDisambiguation] =
    React.useState<TimeZoneDisambiguation>("reject");
  const [targetLocalDateTime, setTargetLocalDateTime] = React.useState("");
  const [result, setResult] = React.useState<CountdownResult | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [running, setRunning] = React.useState(false);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();

  React.useEffect(() => {
    const browserTimeZone = new Intl.DateTimeFormat().resolvedOptions()
      .timeZone;
    if (browserTimeZone) setTargetTimeZone(browserTimeZone);
  }, []);

  const options = React.useMemo(
    () =>
      [...new Set([...baseOptions, targetTimeZone])].sort((left, right) => {
        if (left === "UTC") return -1;
        if (right === "UTC") return 1;
        return left.localeCompare(right);
      }),
    [baseOptions, targetTimeZone],
  );
  const supportedTimeZones = React.useMemo(() => new Set(options), [options]);
  const settings = React.useMemo<SafeSettings>(
    () => ({ targetTimeZone, disambiguation }),
    [disambiguation, targetTimeZone],
  );
  const report = result ? formatReport(result) : "";
  useToolTextOutput(report);

  const stopAndClearResult = React.useCallback(() => {
    setRunning(false);
    setResult(null);
    setError(null);
  }, []);

  const applySettings = React.useCallback(
    (value: unknown) => {
      if (!isSettings(value, supportedTimeZones)) return false;
      setTargetTimeZone(value.targetTimeZone);
      setDisambiguation(value.disambiguation);
      stopAndClearResult();
      return true;
    },
    [stopAndClearResult, supportedTimeZones],
  );

  useToolPresetAdapter({
    kind: "countdown",
    version: 1,
    capture: () => settings,
    apply: applySettings,
  });

  const calculate = React.useCallback(
    (
      nextSettings: SafeSettings,
      nextTargetLocalDateTime: string,
      referenceEpochMilliseconds: number,
    ) =>
      calculateCountdown({
        targetLocalDateTime: nextTargetLocalDateTime,
        ...nextSettings,
        referenceEpochMilliseconds,
      }),
    [],
  );

  React.useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      const next = calculate(settings, targetLocalDateTime, Date.now());
      if (!next.ok || next.value.status !== "resolved") {
        setRunning(false);
        setResult(next.ok ? next.value : null);
        setError(next.ok ? null : localizedError(next.error, locale));
        return;
      }
      setResult(next.value);
      setError(null);
    }, 1_000);
    return () => window.clearInterval(timer);
  }, [calculate, locale, running, settings, targetLocalDateTime]);

  React.useEffect(
    () =>
      registerRestore({
        kind: "countdown",
        hasContent: () => Boolean(targetLocalDateTime || result),
        restore: (snapshot: ToolHistorySnapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "countdown" ||
            !snapshot.state ||
            typeof snapshot.state !== "object"
          ) {
            return;
          }
          const state = snapshot.state as Record<string, unknown>;
          if (
            !isSettings(state.settings, supportedTimeZones) ||
            typeof state.targetLocalDateTime !== "string"
          ) {
            return;
          }
          const restored = calculate(
            state.settings,
            state.targetLocalDateTime,
            Date.now(),
          );
          setTargetTimeZone(state.settings.targetTimeZone);
          setDisambiguation(state.settings.disambiguation);
          setTargetLocalDateTime(state.targetLocalDateTime);
          setResult(restored.ok ? restored.value : null);
          setError(restored.ok ? null : localizedError(restored.error, locale));
          setRunning(restored.ok && restored.value.status === "resolved");
        },
      }),
    [
      calculate,
      locale,
      registerRestore,
      result,
      supportedTimeZones,
      targetLocalDateTime,
    ],
  );

  function run(nextDisambiguation = disambiguation) {
    const nextSettings = { ...settings, disambiguation: nextDisambiguation };
    const request: CountdownRequest = {
      targetLocalDateTime,
      ...nextSettings,
      referenceEpochMilliseconds: Date.now(),
    };
    const startedAt = Date.now();
    const next = calculateCountdown(request);
    if (!next.ok) {
      setRunning(false);
      setResult(null);
      setError(localizedError(next.error, locale));
      return;
    }
    if (nextDisambiguation !== disambiguation)
      setDisambiguation(nextDisambiguation);
    setResult(next.value);
    setError(null);
    setRunning(next.value.status === "resolved");
    void recordSuccess({
      action: "start",
      startedAt,
      input: request,
      output: next.value,
      detail: next.value.status,
      snapshot: {
        version: 1,
        kind: "countdown",
        state: { settings: nextSettings, targetLocalDateTime },
      },
    });
  }

  async function copyValue(value: string) {
    try {
      await copyText(value, locale);
    } catch {
      toast.error(copy.copyFailed);
    }
  }

  function clear() {
    setTargetLocalDateTime("");
    stopAndClearResult();
  }

  function downloadReport() {
    downloadText(report, "countdown-report.txt");
    toast.success(copy.downloaded);
  }

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-muted/20 flex flex-wrap items-start gap-3 border-b p-3 text-sm">
        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium">{copy.targetTimeZone}</span>
          <TimeZonePicker
            label={copy.targetTimeZone}
            value={targetTimeZone}
            options={options}
            copy={copy}
            onChange={(value) => {
              setTargetTimeZone(value);
              stopAndClearResult();
            }}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium">{copy.disambiguation}</span>
          <Select
            value={disambiguation}
            onValueChange={(value) => {
              setDisambiguation(value as TimeZoneDisambiguation);
              stopAndClearResult();
            }}
          >
            <SelectTrigger
              aria-label={copy.disambiguation}
              controlSize="sm"
              className="w-52"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="reject">{copy.reject}</SelectItem>
              <SelectItem value="earlier">{copy.earlier}</SelectItem>
              <SelectItem value="later">{copy.later}</SelectItem>
            </SelectContent>
          </Select>
        </label>
        <div className="flex gap-2 pt-5">
          <Button
            type="button"
            size="sm"
            disabled={!targetLocalDateTime.trim()}
            onClick={() => run()}
          >
            <Play />
            {copy.start}
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={clear}>
            <Eraser />
            {copy.clear}
          </Button>
        </div>
      </div>
      <p className="flex items-start gap-2 border-b px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
        <TriangleAlert className="mt-0.5 size-4 shrink-0" />
        {copy.ruleNotice}
      </p>
      <div className="grid flex-1 lg:grid-cols-[minmax(0,0.7fr)_minmax(0,1.3fr)] lg:divide-x">
        <section className="flex min-h-72 flex-col p-3">
          <label
            htmlFor="countdown-target-local-date-time"
            className="mb-2 text-xs font-semibold"
          >
            {copy.targetLocalDateTime}
          </label>
          <WorkspaceInput
            id="countdown-target-local-date-time"
            aria-label={copy.targetLocalDateTime}
            value={targetLocalDateTime}
            maxLength={timeZoneInputCharacterLimit}
            placeholder={copy.targetPlaceholder}
            autoComplete="off"
            className="font-mono"
            onChange={(event) => {
              setTargetLocalDateTime(event.target.value);
              stopAndClearResult();
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" && targetLocalDateTime.trim()) run();
            }}
          />
          {error ? (
            <p
              role="alert"
              className="mt-3 text-xs text-red-600 dark:text-red-400"
            >
              {error}
            </p>
          ) : null}
        </section>
        <section className="flex min-h-96 flex-col p-3" aria-live="polite">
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
          {!result ? (
            <p className="text-muted-foreground m-auto max-w-md text-center text-sm">
              {copy.emptyResult}
            </p>
          ) : result.status === "resolved" ? (
            <ResolvedResultView
              result={result}
              copy={copy}
              onCopy={(value) => void copyValue(value)}
            />
          ) : result.status === "ambiguous" ? (
            <div className="space-y-3">
              <div className="rounded-md border border-amber-500/40 bg-amber-500/10 p-3">
                <h3 className="text-sm font-semibold">{copy.ambiguousTitle}</h3>
                <p className="mt-1 text-xs">{copy.ambiguousDescription}</p>
              </div>
              <div className="grid gap-3 xl:grid-cols-2">
                {result.candidates.map((candidate, index) => (
                  <article
                    key={candidate.instant.epochMilliseconds}
                    className="rounded-md border p-3"
                  >
                    <h3 className="text-xs font-semibold">
                      {copy.candidate(index + 1)}
                    </h3>
                    <p className="mt-2 font-mono text-xs">
                      {candidate.source.offsetDateTime}
                    </p>
                    <p className="text-muted-foreground mt-1 font-mono text-xs">
                      {candidate.instant.iso8601}
                    </p>
                    <Button
                      type="button"
                      size="sm"
                      className="mt-3"
                      onClick={() => run(index === 0 ? "earlier" : "later")}
                    >
                      {index === 0 ? copy.useEarlier : copy.useLater}
                    </Button>
                  </article>
                ))}
              </div>
            </div>
          ) : (
            <div className="m-auto max-w-md rounded-md border border-amber-500/40 bg-amber-500/10 p-4 text-center">
              <h3 className="text-sm font-semibold">{copy.nonexistentTitle}</h3>
              <p className="mt-1 text-xs">{copy.nonexistentDescription}</p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
