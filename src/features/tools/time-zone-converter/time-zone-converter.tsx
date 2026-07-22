"use client";

import {
  Check,
  ChevronsUpDown,
  Clipboard,
  Download,
  Eraser,
  Play,
  TriangleAlert,
  X,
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
import {
  convertTimeZone,
  listSupportedTimeZones,
  timeZoneInputCharacterLimit,
  timeZoneTargetLimit,
} from "@/lib/tools/time-zone/transform";
import {
  timeZoneDisambiguations,
  type ConvertedTimeZoneResult,
  type TimeZoneConversionRequest,
  type TimeZoneConversionResult,
  type TimeZoneDisambiguation,
  type TimeZoneValue,
} from "@/lib/tools/time-zone/types";
import type { ToolError } from "@/lib/tools/types";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { cn } from "@/lib/utils";
import { copyText, downloadText } from "../text/text-tool-shared";

interface SafeSettings {
  sourceTimeZone: string;
  targetTimeZones: string[];
  disambiguation: TimeZoneDisambiguation;
}

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    sourceTimeZone: zh ? "来源时区" : "Source time zone",
    targetTimeZones: zh ? "目标时区" : "Target time zones",
    targetCount: (count: number) =>
      zh
        ? `选择目标时区（${count}/${timeZoneTargetLimit}）`
        : `Select target time zones (${count}/${timeZoneTargetLimit})`,
    searchTimeZones: zh ? "搜索 IANA 时区…" : "Search IANA time zones…",
    noTimeZone: zh ? "没有匹配的时区。" : "No matching time zone.",
    removeTimeZone: (timeZone: string) =>
      zh ? `移除 ${timeZone}` : `Remove ${timeZone}`,
    disambiguation: zh ? "重复时间策略" : "Repeated-time policy",
    reject: zh ? "拒绝并显示候选" : "Reject and show candidates",
    earlier: zh ? "使用较早时刻" : "Use earlier instant",
    later: zh ? "使用较晚时刻" : "Use later instant",
    localDateTime: zh ? "当地日期时间" : "Local date and time",
    localDateTimePlaceholder: "YYYY-MM-DDTHH:mm[:ss[.SSS]]",
    convert: zh ? "转换" : "Convert",
    clear: zh ? "清空" : "Clear",
    explicitNotice: zh
      ? "来源与目标均为显式 IANA 时区；重复或不存在的当地时间不会被静默调整。"
      : "Source and targets are explicit IANA time zones. Repeated or nonexistent local times are never adjusted silently.",
    result: zh ? "转换结果" : "Conversion result",
    emptyResult: zh
      ? "输入当地日期时间并转换后，将在这里显示绝对时刻和各时区结果。"
      : "Enter a local date and time to see the absolute instant and zoned results.",
    absoluteInstant: zh ? "绝对时刻" : "Absolute instant",
    epochMilliseconds: zh ? "Epoch 毫秒" : "Epoch milliseconds",
    source: zh ? "来源" : "Source",
    targets: zh ? "目标" : "Targets",
    localTime: zh ? "当地时间" : "Local time",
    utcOffset: zh ? "UTC offset" : "UTC offset",
    offsetDateTime: zh ? "带 offset 时间" : "Offset date-time",
    copyValue: zh ? "复制" : "Copy",
    copyReport: zh ? "复制完整报告" : "Copy full report",
    downloadReport: zh ? "下载报告" : "Download report",
    downloaded: zh ? "已开始下载" : "Download started",
    copyFailed: zh ? "复制失败" : "Copy failed",
    ambiguousTitle: zh ? "当地时间重复" : "Repeated local time",
    ambiguousDescription: zh
      ? "该当地时间对应两个绝对时刻。请选择较早或较晚候选，或更改策略后再次转换。"
      : "This local time maps to two absolute instants. Choose the earlier or later candidate, or change the policy and convert again.",
    candidate: (index: number) => (zh ? `候选 ${index}` : `Candidate ${index}`),
    useEarlier: zh ? "使用较早候选" : "Use earlier candidate",
    useLater: zh ? "使用较晚候选" : "Use later candidate",
    nonexistentTitle: zh ? "当地时间不存在" : "Local time does not exist",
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

function formatReport(result: TimeZoneConversionResult) {
  if (result.status === "nonexistent") {
    return [
      "Status: nonexistent",
      `Source local date-time: ${result.sourceLocalDateTime}`,
      `Source time zone: ${result.sourceTimeZone}`,
    ].join("\n");
  }
  if (result.status === "ambiguous") {
    return [
      "Status: ambiguous",
      `Source local date-time: ${result.sourceLocalDateTime}`,
      `Source time zone: ${result.sourceTimeZone}`,
      ...result.candidates.flatMap((candidate, index) => [
        `Candidate ${index + 1} ISO 8601: ${candidate.instant.iso8601}`,
        `Candidate ${index + 1} epoch milliseconds: ${candidate.instant.epochMilliseconds}`,
        `Candidate ${index + 1} source: ${candidate.source.timeZone} | ${candidate.source.offsetDateTime}`,
      ]),
    ].join("\n");
  }
  return [
    "Status: converted",
    `ISO 8601 instant: ${result.instant.iso8601}`,
    `Epoch milliseconds: ${result.instant.epochMilliseconds}`,
    `Source: ${result.source.timeZone} | ${result.source.offsetDateTime}`,
    ...result.targets.map(
      (target) => `Target: ${target.timeZone} | ${target.offsetDateTime}`,
    ),
    ...result.warnings.map((warning) => `Warning: ${warning}`),
  ].join("\n");
}

function isSettings(
  value: unknown,
  supportedTimeZones: ReadonlySet<string>,
): value is SafeSettings {
  if (!value || typeof value !== "object") return false;
  const next = value as Partial<SafeSettings>;
  if (
    typeof next.sourceTimeZone !== "string" ||
    !supportedTimeZones.has(next.sourceTimeZone) ||
    !Array.isArray(next.targetTimeZones) ||
    next.targetTimeZones.length === 0 ||
    next.targetTimeZones.length > timeZoneTargetLimit ||
    !next.targetTimeZones.every(
      (timeZone) =>
        typeof timeZone === "string" && supportedTimeZones.has(timeZone),
    ) ||
    new Set(next.targetTimeZones).size !== next.targetTimeZones.length ||
    !timeZoneDisambiguations.includes(
      next.disambiguation as TimeZoneDisambiguation,
    )
  ) {
    return false;
  }
  return true;
}

function requestFor(
  settings: SafeSettings,
  localDateTime: string,
): TimeZoneConversionRequest {
  return { localDateTime, ...settings };
}

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  if (error.path === "localDateTime") {
    if (error.code === "EMPTY_INPUT") return "请输入当地日期时间。";
    if (error.code === "LIMIT_EXCEEDED")
      return `当地日期时间不能超过 ${timeZoneInputCharacterLimit} 个字符。`;
    return "当地日期时间无效。请使用 YYYY-MM-DDTHH:mm[:ss[.SSS]]，年份范围为 1970–9999。";
  }
  if (error.path === "targetTimeZones") return "请至少选择一个目标时区。";
  if (error.path === "sourceTimeZone") return "来源时区不受当前浏览器支持。";
  if (error.path?.startsWith("targetTimeZones"))
    return "一个或多个目标时区不受当前浏览器支持。";
  return "时区转换请求无效。";
}

function SingleTimeZonePicker({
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

function TargetTimeZonePicker({
  values,
  options,
  copy,
  onChange,
}: {
  values: readonly string[];
  options: readonly string[];
  copy: ReturnType<typeof copyFor>;
  onChange: (value: string[]) => void;
}) {
  const [open, setOpen] = React.useState(false);
  const selected = React.useMemo(() => new Set(values), [values]);
  return (
    <div className="space-y-2">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            size="sm"
            variant="outline"
            role="combobox"
            aria-label={copy.targetTimeZones}
            aria-expanded={open}
          >
            {copy.targetCount(values.length)}
            <ChevronsUpDown className="opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-80 p-0">
          <Command>
            <CommandInput placeholder={copy.searchTimeZones} />
            <CommandList>
              <CommandEmpty>{copy.noTimeZone}</CommandEmpty>
              {options.map((timeZone) => {
                const checked = selected.has(timeZone);
                const disabled =
                  !checked && values.length >= timeZoneTargetLimit;
                return (
                  <CommandItem
                    key={timeZone}
                    value={timeZone}
                    disabled={disabled}
                    aria-checked={checked}
                    onSelect={() =>
                      onChange(
                        checked
                          ? values.filter((value) => value !== timeZone)
                          : [...values, timeZone],
                      )
                    }
                  >
                    <Check
                      className={cn(
                        "size-4",
                        checked ? "opacity-100" : "opacity-0",
                      )}
                    />
                    <span className="font-mono text-xs">{timeZone}</span>
                  </CommandItem>
                );
              })}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      <div className="flex flex-wrap gap-1.5" aria-label={copy.targetTimeZones}>
        {values.map((timeZone) => (
          <Badge key={timeZone} variant="secondary" className="gap-1 font-mono">
            {timeZone}
            <button
              type="button"
              aria-label={copy.removeTimeZone(timeZone)}
              className="rounded-sm"
              onClick={() =>
                onChange(values.filter((value) => value !== timeZone))
              }
            >
              <X className="size-3" />
            </button>
          </Badge>
        ))}
      </div>
    </div>
  );
}

function ValueField({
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
    <div>
      <div className="mb-1 flex items-center gap-2">
        <label htmlFor={id} className="mr-auto text-[11px] font-medium">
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
      <Input id={id} readOnly value={value} className="font-mono text-xs" />
    </div>
  );
}

function TimeZoneValueCard({
  heading,
  value,
  copy,
  onCopy,
}: {
  heading: string;
  value: TimeZoneValue;
  copy: ReturnType<typeof copyFor>;
  onCopy: (value: string) => void;
}) {
  return (
    <article className="rounded-md border p-3">
      <h3 className="mb-2 font-mono text-xs font-semibold">
        {heading}: {value.timeZone}
      </h3>
      <div className="grid gap-2">
        <ValueField
          label={copy.localTime}
          value={value.localDateTime}
          copyLabel={copy.copyValue}
          onCopy={onCopy}
        />
        <ValueField
          label={copy.utcOffset}
          value={value.offset}
          copyLabel={copy.copyValue}
          onCopy={onCopy}
        />
        <ValueField
          label={copy.offsetDateTime}
          value={value.offsetDateTime}
          copyLabel={copy.copyValue}
          onCopy={onCopy}
        />
      </div>
    </article>
  );
}

function ConvertedResultView({
  result,
  copy,
  onCopy,
}: {
  result: ConvertedTimeZoneResult;
  copy: ReturnType<typeof copyFor>;
  onCopy: (value: string) => void;
}) {
  return (
    <div className="space-y-3">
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
      <div className="grid gap-3 xl:grid-cols-2">
        <ValueField
          label={`${copy.absoluteInstant} (ISO 8601)`}
          value={result.instant.iso8601}
          copyLabel={copy.copyValue}
          onCopy={onCopy}
        />
        <ValueField
          label={copy.epochMilliseconds}
          value={String(result.instant.epochMilliseconds)}
          copyLabel={copy.copyValue}
          onCopy={onCopy}
        />
      </div>
      <TimeZoneValueCard
        heading={copy.source}
        value={result.source}
        copy={copy}
        onCopy={onCopy}
      />
      <div className="grid gap-3 xl:grid-cols-2">
        {result.targets.map((target) => (
          <TimeZoneValueCard
            key={target.timeZone}
            heading={copy.targets}
            value={target}
            copy={copy}
            onCopy={onCopy}
          />
        ))}
      </div>
    </div>
  );
}

export function TimeZoneConverter({ locale }: { locale: Locale }) {
  const copy = copyFor(locale);
  const baseOptions = React.useMemo(() => listSupportedTimeZones(), []);
  const [sourceTimeZone, setSourceTimeZone] = React.useState("UTC");
  const [targetTimeZones, setTargetTimeZones] = React.useState<string[]>([
    "UTC",
  ]);
  const [disambiguation, setDisambiguation] =
    React.useState<TimeZoneDisambiguation>("reject");
  const [localDateTime, setLocalDateTime] = React.useState("");
  const [result, setResult] = React.useState<TimeZoneConversionResult | null>(
    null,
  );
  const [error, setError] = React.useState<string | null>(null);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();

  React.useEffect(() => {
    const browserTimeZone = new Intl.DateTimeFormat().resolvedOptions()
      .timeZone;
    if (browserTimeZone) setSourceTimeZone(browserTimeZone);
  }, []);

  const options = React.useMemo(
    () =>
      [...new Set([...baseOptions, sourceTimeZone, ...targetTimeZones])].sort(
        (left, right) => {
          if (left === "UTC") return -1;
          if (right === "UTC") return 1;
          return left.localeCompare(right);
        },
      ),
    [baseOptions, sourceTimeZone, targetTimeZones],
  );
  const supportedTimeZones = React.useMemo(() => new Set(options), [options]);
  const settings = React.useMemo<SafeSettings>(
    () => ({ sourceTimeZone, targetTimeZones, disambiguation }),
    [disambiguation, sourceTimeZone, targetTimeZones],
  );
  const report = result ? formatReport(result) : "";
  useToolTextOutput(report);

  const clearResult = React.useCallback(() => {
    setResult(null);
    setError(null);
  }, []);

  const applySettings = React.useCallback(
    (value: unknown) => {
      if (!isSettings(value, supportedTimeZones)) return false;
      setSourceTimeZone(value.sourceTimeZone);
      setTargetTimeZones([...value.targetTimeZones]);
      setDisambiguation(value.disambiguation);
      clearResult();
      return true;
    },
    [clearResult, supportedTimeZones],
  );

  useToolPresetAdapter({
    kind: "time-zone-converter",
    version: 1,
    capture: () => settings,
    apply: applySettings,
  });

  React.useEffect(
    () =>
      registerRestore({
        kind: "time-zone-converter",
        hasContent: () => Boolean(localDateTime || result),
        restore: (snapshot: ToolHistorySnapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "time-zone-converter" ||
            !snapshot.state ||
            typeof snapshot.state !== "object"
          ) {
            return;
          }
          const state = snapshot.state as Record<string, unknown>;
          if (
            !isSettings(state.settings, supportedTimeZones) ||
            typeof state.localDateTime !== "string"
          ) {
            return;
          }
          const restored = convertTimeZone(
            requestFor(state.settings, state.localDateTime),
          );
          setSourceTimeZone(state.settings.sourceTimeZone);
          setTargetTimeZones([...state.settings.targetTimeZones]);
          setDisambiguation(state.settings.disambiguation);
          setLocalDateTime(state.localDateTime);
          setResult(restored.ok ? restored.value : null);
          setError(restored.ok ? null : localizedError(restored.error, locale));
        },
      }),
    [localDateTime, locale, registerRestore, result, supportedTimeZones],
  );

  function run(nextDisambiguation = disambiguation) {
    const nextSettings = { ...settings, disambiguation: nextDisambiguation };
    const request = requestFor(nextSettings, localDateTime);
    const startedAt = Date.now();
    const next = convertTimeZone(request);
    if (!next.ok) {
      setResult(null);
      setError(localizedError(next.error, locale));
      return;
    }
    if (nextDisambiguation !== disambiguation)
      setDisambiguation(nextDisambiguation);
    setResult(next.value);
    setError(null);
    void recordSuccess({
      action: "convert",
      startedAt,
      input: request,
      output: next.value,
      detail: next.value.status,
      snapshot: {
        version: 1,
        kind: "time-zone-converter",
        state: { settings: nextSettings, localDateTime },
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

  function downloadReport() {
    downloadText(report, "time-zone-conversion-report.txt");
    toast.success(copy.downloaded);
  }

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-muted/20 flex flex-wrap items-start gap-3 border-b p-3 text-sm">
        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium">{copy.sourceTimeZone}</span>
          <SingleTimeZonePicker
            label={copy.sourceTimeZone}
            value={sourceTimeZone}
            options={options}
            copy={copy}
            onChange={(value) => {
              setSourceTimeZone(value);
              clearResult();
            }}
          />
        </label>
        <div className="flex min-w-64 flex-col gap-1">
          <span className="text-xs font-medium">{copy.targetTimeZones}</span>
          <TargetTimeZonePicker
            values={targetTimeZones}
            options={options}
            copy={copy}
            onChange={(values) => {
              setTargetTimeZones(values);
              clearResult();
            }}
          />
        </div>
        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium">{copy.disambiguation}</span>
          <Select
            value={disambiguation}
            onValueChange={(value) => {
              setDisambiguation(value as TimeZoneDisambiguation);
              clearResult();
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
            disabled={!localDateTime.trim() || targetTimeZones.length === 0}
            onClick={() => run()}
          >
            <Play />
            {copy.convert}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => {
              setLocalDateTime("");
              clearResult();
            }}
          >
            <Eraser />
            {copy.clear}
          </Button>
        </div>
      </div>
      <p className="border-b px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
        {copy.explicitNotice}
      </p>
      <div className="grid flex-1 lg:grid-cols-[minmax(0,0.75fr)_minmax(0,1.25fr)] lg:divide-x">
        <section className="flex min-h-72 flex-col p-3">
          <label
            htmlFor="time-zone-local-date-time"
            className="mb-2 text-xs font-semibold"
          >
            {copy.localDateTime}
          </label>
          <WorkspaceInput
            id="time-zone-local-date-time"
            aria-label={copy.localDateTime}
            value={localDateTime}
            maxLength={timeZoneInputCharacterLimit}
            placeholder={copy.localDateTimePlaceholder}
            className="font-mono"
            onChange={(event) => {
              setLocalDateTime(event.target.value);
              clearResult();
            }}
            onKeyDown={(event) => {
              if (
                event.key === "Enter" &&
                localDateTime.trim() &&
                targetTimeZones.length > 0
              ) {
                run();
              }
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
          ) : result.status === "converted" ? (
            <ConvertedResultView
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
              {result.candidates.map((candidate, index) => (
                <article
                  key={candidate.instant.iso8601}
                  className="rounded-md border p-3"
                >
                  <h3 className="mb-2 text-xs font-semibold">
                    {copy.candidate(index + 1)} · {candidate.source.offset}
                  </h3>
                  <ValueField
                    label={`${copy.absoluteInstant} (ISO 8601)`}
                    value={candidate.instant.iso8601}
                    copyLabel={copy.copyValue}
                    onCopy={(value) => void copyValue(value)}
                  />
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
          ) : (
            <div
              role="status"
              className="rounded-md border border-amber-500/40 bg-amber-500/10 p-3"
            >
              <h3 className="text-sm font-semibold">{copy.nonexistentTitle}</h3>
              <p className="mt-1 text-xs">{copy.nonexistentDescription}</p>
              <p className="mt-2 font-mono text-xs">
                {result.sourceLocalDateTime} · {result.sourceTimeZone}
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
