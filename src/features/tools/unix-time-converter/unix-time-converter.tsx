"use client";

import { Clipboard, Download, Eraser, Play, TriangleAlert } from "lucide-react";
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
import { WorkspaceInput } from "@/features/tools/workspace-fields";
import type { Locale } from "@/lib/i18n/config";
import {
  convertUnixTime,
  unixTimeInputCharacterLimit,
} from "@/lib/tools/unix-time/transform";
import type {
  UnixTimeRequest,
  UnixTimeResult,
  UnixTimeUnit,
} from "@/lib/tools/unix-time/types";
import type { ToolError } from "@/lib/tools/types";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { copyText, downloadText } from "../text/text-tool-shared";

type InputMode = UnixTimeRequest["mode"];

interface SafeSettings {
  mode: InputMode;
  unit: UnixTimeUnit;
}

const sourceFormatLabels = {
  "unix-seconds": { zh: "Unix 秒", en: "Unix seconds" },
  "unix-milliseconds": { zh: "Unix 毫秒", en: "Unix milliseconds" },
  rfc3339: { zh: "RFC 3339", en: "RFC 3339" },
  "http-date": { zh: "HTTP-date", en: "HTTP-date" },
} as const;

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    inputFormat: zh ? "输入格式" : "Input format",
    unixMode: zh ? "Unix 时间戳" : "Unix timestamp",
    dateTimeMode: zh ? "日期时间" : "Date and time",
    unit: zh ? "Unix 单位" : "Unix unit",
    seconds: zh ? "秒" : "Seconds",
    milliseconds: zh ? "毫秒" : "Milliseconds",
    input: zh ? "时间值" : "Time value",
    unixPlaceholder: zh
      ? "例如 1704067200 或 -0.001"
      : "For example, 1704067200 or -0.001",
    dateTimePlaceholder: zh
      ? "例如 2024-01-01T08:00:00+08:00"
      : "For example, 2024-01-01T08:00:00+08:00",
    convert: zh ? "转换" : "Convert",
    clear: zh ? "清空" : "Clear",
    result: zh ? "规范化结果" : "Normalized result",
    emptyResult: zh
      ? "输入时间值并点击转换后，将在这里显示 UTC 规范化结果。"
      : "Enter a time value and choose Convert to see normalized UTC results.",
    unixSeconds: zh ? "Unix 秒" : "Unix seconds",
    unixMilliseconds: zh ? "Unix 毫秒" : "Unix milliseconds",
    iso8601: "ISO 8601 (UTC)",
    httpDate: "HTTP-date",
    source: zh ? "识别格式" : "Detected format",
    precision: zh ? "源精度" : "Source precision",
    precisionSeconds: zh ? "秒" : "Seconds",
    precisionMilliseconds: zh ? "毫秒" : "Milliseconds",
    copyValue: zh ? "复制" : "Copy",
    copyReport: zh ? "复制完整报告" : "Copy full report",
    downloadReport: zh ? "下载报告" : "Download report",
    downloaded: zh ? "已开始下载" : "Download started",
    copyFailed: zh ? "复制失败" : "Copy failed",
    precisionWarning: zh
      ? "HTTP-date 只能表示整秒；该输出已舍弃毫秒精度。"
      : "HTTP-date represents whole seconds only; milliseconds are omitted from that output.",
    explicitNotice: zh
      ? "只接受显式单位和时区；不会猜测 Unix 单位，也不会使用浏览器本地时区。"
      : "Units and time zones must be explicit. This tool never guesses Unix units or uses the browser's local time zone.",
  };
}

function formatReport(result: UnixTimeResult) {
  return [
    `Unix seconds: ${result.unix.seconds}`,
    `Unix milliseconds: ${result.unix.milliseconds}`,
    `ISO 8601 (UTC): ${result.utc.iso8601}`,
    `HTTP-date: ${result.utc.httpDate}`,
  ].join("\n");
}

function isSettings(value: unknown): value is SafeSettings {
  if (!value || typeof value !== "object") return false;
  const next = value as Partial<SafeSettings>;
  return (
    (next.mode === "unix" || next.mode === "date-time") &&
    (next.unit === "seconds" || next.unit === "milliseconds")
  );
}

function requestFor(settings: SafeSettings, input: string): UnixTimeRequest {
  return settings.mode === "unix"
    ? { mode: "unix", input, unit: settings.unit }
    : { mode: "date-time", input };
}

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  if (error.code === "EMPTY_INPUT") return "请输入要转换的时间值。";
  if (error.code === "LIMIT_EXCEEDED")
    return `时间值不能超过 ${unixTimeInputCharacterLimit} 个字符，且必须位于 JavaScript Date 范围内。`;
  return "时间值格式无效。请检查所选 Unix 单位，或输入带明确 offset 的 RFC 3339 / HTTP-date。";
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

export function UnixTimeConverter({ locale }: { locale: Locale }) {
  const copy = copyFor(locale);
  const [mode, setMode] = React.useState<InputMode>("unix");
  const [unit, setUnit] = React.useState<UnixTimeUnit>("seconds");
  const [input, setInput] = React.useState("");
  const [result, setResult] = React.useState<UnixTimeResult | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  const settings = React.useMemo(() => ({ mode, unit }), [mode, unit]);
  const report = result ? formatReport(result) : "";
  useToolTextOutput(report);

  const applySettings = React.useCallback((value: unknown) => {
    if (!isSettings(value)) return false;
    setMode(value.mode);
    setUnit(value.unit);
    setResult(null);
    setError(null);
    return true;
  }, []);

  useToolPresetAdapter({
    kind: "unix-time-converter",
    version: 1,
    capture: () => settings,
    apply: applySettings,
  });

  React.useEffect(
    () =>
      registerRestore({
        kind: "unix-time-converter",
        hasContent: () => Boolean(input || result),
        restore: (snapshot: ToolHistorySnapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "unix-time-converter" ||
            !snapshot.state ||
            typeof snapshot.state !== "object"
          ) {
            return;
          }
          const state = snapshot.state as Record<string, unknown>;
          if (!isSettings(state.settings) || typeof state.input !== "string")
            return;
          const restored = convertUnixTime(
            requestFor(state.settings, state.input),
          );
          setMode(state.settings.mode);
          setUnit(state.settings.unit);
          setInput(state.input);
          setResult(restored.ok ? restored.value : null);
          setError(restored.ok ? null : localizedError(restored.error, locale));
        },
      }),
    [input, locale, registerRestore, result],
  );

  function clearResult() {
    setResult(null);
    setError(null);
  }

  function run() {
    const request = requestFor(settings, input);
    const startedAt = Date.now();
    const next = convertUnixTime(request);
    if (!next.ok) {
      setResult(null);
      setError(localizedError(next.error, locale));
      return;
    }
    setResult(next.value);
    setError(null);
    void recordSuccess({
      action: "convert",
      startedAt,
      input: request,
      output: next.value,
      detail: `${sourceFormatLabels[next.value.sourceFormat][locale]} · ${
        next.value.sourcePrecision === "seconds"
          ? copy.precisionSeconds
          : copy.precisionMilliseconds
      }`,
      snapshot: {
        version: 1,
        kind: "unix-time-converter",
        state: { settings, input },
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
    downloadText(report, "unix-time-report.txt");
    toast.success(copy.downloaded);
  }

  const fields = result
    ? [
        [copy.unixSeconds, result.unix.seconds],
        [copy.unixMilliseconds, result.unix.milliseconds],
        [copy.iso8601, result.utc.iso8601],
        [copy.httpDate, result.utc.httpDate],
      ]
    : [];

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-muted/20 flex flex-wrap items-center gap-3 border-b p-3 text-sm">
        <label className="inline-flex items-center gap-2">
          <span>{copy.inputFormat}</span>
          <Select
            value={mode}
            onValueChange={(value) => {
              setMode(value as InputMode);
              clearResult();
            }}
          >
            <SelectTrigger aria-label={copy.inputFormat} controlSize="sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="unix">{copy.unixMode}</SelectItem>
              <SelectItem value="date-time">{copy.dateTimeMode}</SelectItem>
            </SelectContent>
          </Select>
        </label>
        {mode === "unix" ? (
          <label className="inline-flex items-center gap-2">
            <span>{copy.unit}</span>
            <Select
              value={unit}
              onValueChange={(value) => {
                setUnit(value as UnixTimeUnit);
                clearResult();
              }}
            >
              <SelectTrigger aria-label={copy.unit} controlSize="sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="seconds">{copy.seconds}</SelectItem>
                <SelectItem value="milliseconds">
                  {copy.milliseconds}
                </SelectItem>
              </SelectContent>
            </Select>
          </label>
        ) : null}
        <Button type="button" size="sm" disabled={!input.trim()} onClick={run}>
          <Play />
          {copy.convert}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => {
            setInput("");
            clearResult();
          }}
        >
          <Eraser />
          {copy.clear}
        </Button>
      </div>
      <p className="border-b px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
        {copy.explicitNotice}
      </p>
      <div className="grid flex-1 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:divide-x">
        <section className="flex min-h-72 flex-col p-3">
          <label
            htmlFor="unix-time-input"
            className="mb-2 text-xs font-semibold"
          >
            {copy.input}
          </label>
          <WorkspaceInput
            id="unix-time-input"
            aria-label={copy.input}
            value={input}
            maxLength={unixTimeInputCharacterLimit}
            placeholder={
              mode === "unix" ? copy.unixPlaceholder : copy.dateTimePlaceholder
            }
            className="font-mono"
            onChange={(event) => {
              setInput(event.target.value);
              clearResult();
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" && input.trim()) run();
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
              <dl className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-xs">
                <div className="flex gap-1">
                  <dt className="text-muted-foreground">{copy.source}:</dt>
                  <dd>{sourceFormatLabels[result.sourceFormat][locale]}</dd>
                </div>
                <div className="flex gap-1">
                  <dt className="text-muted-foreground">{copy.precision}:</dt>
                  <dd>
                    {result.sourcePrecision === "seconds"
                      ? copy.precisionSeconds
                      : copy.precisionMilliseconds}
                  </dd>
                </div>
              </dl>
              {result.warnings.includes("HTTP_DATE_PRECISION_LOSS") ? (
                <p
                  role="status"
                  className="mb-3 flex items-start gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 p-2 text-xs text-amber-800 dark:text-amber-200"
                >
                  <TriangleAlert className="mt-0.5 size-4 shrink-0" />
                  {copy.precisionWarning}
                </p>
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
              {copy.emptyResult}
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
