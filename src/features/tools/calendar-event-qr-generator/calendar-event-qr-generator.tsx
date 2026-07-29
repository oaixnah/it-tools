"use client";

import { Download, Eraser, ImageDown, Play, ShieldCheck } from "lucide-react";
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
import { Textarea } from "@/components/ui/textarea";
import { TimeZonePicker } from "@/features/tools/time-zone-picker";
import { WorkspaceInput } from "@/features/tools/workspace-fields";
import type { Locale } from "@/lib/i18n/config";
import { generateCalendarEventQrCode } from "@/lib/tools/qr-code/calendar-event-transform";
import type {
  CalendarEventQrGenerationInput,
  CalendarEventQrGenerationResult,
  CalendarEventTiming,
} from "@/lib/tools/qr-code/calendar-event-types";
import {
  defaultQrCodeOptions,
  maximumQrCodeMargin,
  minimumQrCodeMargin,
} from "@/lib/tools/qr-code/transform";
import type { QrErrorCorrectionLevel } from "@/lib/tools/qr-code/types";
import { listSupportedTimeZones } from "@/lib/tools/time-zone/transform";
import type { ToolError } from "@/lib/tools/types";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { downloadText } from "../text/text-tool-shared";

const errorCorrectionLevels = ["L", "M", "Q", "H"] as const;
const colorPattern = /^#[0-9A-Fa-f]{6}$/u;

interface CalendarEventQrAppearance {
  errorCorrectionLevel: QrErrorCorrectionLevel;
  margin: number;
  foreground: string;
  background: string;
}

function initialState(): CalendarEventQrGenerationInput {
  return {
    version: 1,
    title: "",
    timing: {
      kind: "timed",
      startLocalDateTime: "",
      endLocalDateTime: "",
      timeZone: "UTC",
    },
    location: "",
    description: "",
    url: "",
    ...defaultQrCodeOptions,
  };
}

function isTiming(value: unknown): value is CalendarEventTiming {
  if (!value || typeof value !== "object") return false;
  const timing = value as Partial<{
    kind: CalendarEventTiming["kind"];
    startLocalDateTime: string;
    endLocalDateTime: string;
    timeZone: string;
    startDate: string;
    endDate: string;
  }>;
  if (timing.kind === "timed") {
    return (
      typeof timing.startLocalDateTime === "string" &&
      typeof timing.endLocalDateTime === "string" &&
      typeof timing.timeZone === "string"
    );
  }
  return (
    timing.kind === "all-day" &&
    typeof timing.startDate === "string" &&
    typeof timing.endDate === "string"
  );
}

function isCalendarEventState(
  value: unknown,
): value is CalendarEventQrGenerationInput {
  if (!value || typeof value !== "object") return false;
  const state = value as Partial<CalendarEventQrGenerationInput>;
  return (
    state.version === 1 &&
    typeof state.title === "string" &&
    isTiming(state.timing) &&
    typeof state.location === "string" &&
    typeof state.description === "string" &&
    typeof state.url === "string" &&
    errorCorrectionLevels.includes(
      state.errorCorrectionLevel as QrErrorCorrectionLevel,
    ) &&
    typeof state.margin === "number" &&
    typeof state.foreground === "string" &&
    typeof state.background === "string"
  );
}

function isAppearance(value: unknown): value is CalendarEventQrAppearance {
  if (!value || typeof value !== "object") return false;
  const appearance = value as Partial<CalendarEventQrAppearance>;
  return (
    errorCorrectionLevels.includes(
      appearance.errorCorrectionLevel as QrErrorCorrectionLevel,
    ) &&
    Number.isInteger(appearance.margin) &&
    Number(appearance.margin) >= minimumQrCodeMargin &&
    Number(appearance.margin) <= maximumQrCodeMargin &&
    typeof appearance.foreground === "string" &&
    colorPattern.test(appearance.foreground) &&
    typeof appearance.background === "string" &&
    colorPattern.test(appearance.background) &&
    appearance.foreground.toLowerCase() !== appearance.background.toLowerCase()
  );
}

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    generate: zh ? "生成日历事件二维码" : "Generate calendar event QR code",
    generating: zh ? "正在生成…" : "Generating…",
    sample: zh ? "载入示例" : "Load sample",
    clear: zh ? "清空" : "Clear",
    event: zh ? "事件" : "Event",
    title: zh ? "事件标题" : "Event title",
    titlePlaceholder: zh ? "例如 架构评审" : "For example, Architecture review",
    timing: zh ? "时间" : "Timing",
    timingMode: zh ? "事件类型" : "Event type",
    timed: zh ? "定时事件" : "Timed event",
    allDay: zh ? "全天事件" : "All-day event",
    startDateTime: zh ? "开始日期时间" : "Start date and time",
    endDateTime: zh ? "结束日期时间" : "End date and time",
    startDate: zh ? "开始日期" : "Start date",
    inclusiveEndDate: zh ? "结束日期（包含）" : "End date (inclusive)",
    timeZone: zh ? "IANA 时区" : "IANA time zone",
    searchTimeZones: zh ? "搜索 IANA 时区…" : "Search IANA time zones…",
    noTimeZone: zh ? "没有匹配的时区。" : "No matching time zone.",
    details: zh ? "可选详情" : "Optional details",
    location: zh ? "地点" : "Location",
    description: zh ? "描述" : "Description",
    url: zh ? "事件 URL" : "Event URL",
    appearance: zh ? "二维码外观" : "QR code appearance",
    errorCorrection: zh ? "纠错级别" : "Error correction level",
    margin: zh ? "边距（模块）" : "Margin (modules)",
    foreground: zh ? "前景色" : "Foreground color",
    background: zh ? "背景色" : "Background color",
    privacy: zh
      ? "事件详情和二维码只在当前浏览器中处理，不会上传。执行历史和草稿默认关闭，只有你明确开启后才保存在此浏览器。"
      : "Event details and the QR code are processed only in this browser and never uploaded. History and drafts are off by default and are stored in this browser only after you explicitly enable them.",
    dstNotice: zh
      ? "定时事件使用显式 IANA 时区；不存在或重复的当地时间不会被静默调整。全天结束日期按包含式输入。"
      : "Timed events use an explicit IANA time zone. Nonexistent or repeated local times are never adjusted silently. All-day end dates are inclusive.",
    result: zh ? "日历事件二维码预览" : "Calendar event QR code preview",
    empty: zh
      ? "填写事件标题和时间并生成二维码，即可预览和导出 SVG 或 PNG。"
      : "Enter an event title and timing, then generate a QR code to preview and export SVG or PNG.",
    previewAlt: zh
      ? "生成的日历事件二维码预览"
      : "Generated calendar event QR code preview",
    downloadSvg: zh ? "下载 SVG" : "Download SVG",
    downloadPng: zh ? "下载 PNG" : "Download PNG",
    downloaded: zh ? "已开始下载" : "Download started",
    bytes: zh ? "iCalendar UTF-8 字节" : "iCalendar UTF-8 bytes",
    version: zh ? "QR 版本" : "QR version",
    modules: zh ? "模块" : "modules",
    emptyTitle: zh ? "请输入事件标题。" : "Enter an event title.",
    invalidStart: zh
      ? "请输入有效且在所选时区中唯一存在的开始日期时间。"
      : "Enter a valid start date-time that occurs exactly once in the selected time zone.",
    invalidEnd: zh
      ? "结束时间必须有效、在所选时区中唯一存在，并晚于开始时间。"
      : "The end date-time must be valid, occur exactly once in the selected time zone, and be later than the start.",
    invalidStartDate: zh
      ? "请输入有效的开始日期。"
      : "Enter a valid start date.",
    invalidEndDate: zh
      ? "结束日期必须有效且不早于开始日期。"
      : "The inclusive end date must be valid and not earlier than the start date.",
    invalidTimeZone: zh
      ? "请选择当前浏览器支持的 IANA 时区。"
      : "Choose an IANA time zone supported by this browser.",
    invalidUrl: zh
      ? "请输入绝对 HTTP(S) URL。"
      : "Enter an absolute HTTP(S) URL.",
    invalidMargin: zh
      ? `边距必须是 ${minimumQrCodeMargin} 到 ${maximumQrCodeMargin} 之间的整数。`
      : `Margin must be an integer from ${minimumQrCodeMargin} to ${maximumQrCodeMargin}.`,
    invalidForeground: zh
      ? "前景色必须是六位十六进制颜色。"
      : "Foreground must be a six-digit hexadecimal color.",
    invalidBackground: zh
      ? "背景色必须是六位十六进制颜色，并且不能与前景色相同。"
      : "Background must be a six-digit hexadecimal color and differ from the foreground.",
    tooLarge: zh
      ? "当前 iCalendar 超过所选纠错级别的 QR 版本 40 容量。"
      : "The iCalendar payload exceeds QR version 40 capacity for this error correction level.",
    renderFailed: zh
      ? "无法生成日历事件二维码输出。"
      : "Could not generate the calendar event QR code output.",
  };
}

function localizedError(error: ToolError, locale: Locale) {
  const copy = copyFor(locale);
  if (error.path === "title") return copy.emptyTitle;
  if (error.path === "timing.startLocalDateTime") return copy.invalidStart;
  if (error.path === "timing.endLocalDateTime") return copy.invalidEnd;
  if (error.path === "timing.startDate") return copy.invalidStartDate;
  if (error.path === "timing.endDate") return copy.invalidEndDate;
  if (error.path === "timing.timeZone") return copy.invalidTimeZone;
  if (error.path === "url") return copy.invalidUrl;
  if (error.path === "margin") return copy.invalidMargin;
  if (error.path === "foreground") return copy.invalidForeground;
  if (error.path === "background") return copy.invalidBackground;
  if (error.path === "payload") return copy.tooLarge;
  return copy.renderFailed;
}

function startDataUrlDownload(dataUrl: string, fileName: string) {
  const anchor = document.createElement("a");
  anchor.href = dataUrl;
  anchor.download = fileName;
  anchor.click();
}

export function CalendarEventQrGenerator({ locale }: { locale: Locale }) {
  const copy = copyFor(locale);
  const baseTimeZones = React.useMemo(() => listSupportedTimeZones(), []);
  const [state, setState] =
    React.useState<CalendarEventQrGenerationInput>(initialState);
  const [result, setResult] =
    React.useState<CalendarEventQrGenerationResult | null>(null);
  const [previewUrl, setPreviewUrl] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [generating, setGenerating] = React.useState(false);
  const generationId = React.useRef(0);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  useToolTextOutput(result?.payload ?? "");

  React.useEffect(() => {
    const browserTimeZone = new Intl.DateTimeFormat().resolvedOptions()
      .timeZone;
    if (!browserTimeZone) return;
    setState((current) =>
      current.timing.kind === "timed" &&
      current.timing.timeZone === "UTC" &&
      current.timing.startLocalDateTime === "" &&
      current.timing.endLocalDateTime === ""
        ? {
            ...current,
            timing: { ...current.timing, timeZone: browserTimeZone },
          }
        : current,
    );
  }, []);

  React.useEffect(() => {
    if (!result) {
      setPreviewUrl(null);
      return;
    }
    const nextUrl = URL.createObjectURL(
      new Blob([result.qrCode.svg], {
        type: "image/svg+xml;charset=utf-8",
      }),
    );
    setPreviewUrl(nextUrl);
    return () => URL.revokeObjectURL(nextUrl);
  }, [result]);

  const update = React.useCallback((next: CalendarEventQrGenerationInput) => {
    generationId.current += 1;
    setState(next);
    setResult(null);
    setError(null);
    setGenerating(false);
  }, []);

  const execute = React.useCallback(
    async (nextState: CalendarEventQrGenerationInput, record: boolean) => {
      const id = generationId.current + 1;
      generationId.current = id;
      const startedAt = Date.now();
      setGenerating(true);
      setError(null);
      const next = await generateCalendarEventQrCode(nextState);
      if (generationId.current !== id) return;
      setGenerating(false);
      if (!next.ok) {
        setResult(null);
        setError(localizedError(next.error, locale));
        return;
      }
      setResult(next.value);
      if (record) {
        void recordSuccess({
          action: "generate",
          startedAt,
          input: nextState,
          output: {
            byteLength: next.value.qrCode.byteLength,
            qrVersion: next.value.qrCode.qrVersion,
          },
          detail: nextState.title.trim(),
          snapshot: {
            version: 1,
            kind: "calendar-event-qr-generator",
            state: nextState,
          },
        });
      }
    },
    [locale, recordSuccess],
  );

  useToolPresetAdapter({
    kind: "calendar-event-qr-appearance",
    version: 1,
    capture: () => ({
      errorCorrectionLevel: state.errorCorrectionLevel,
      margin: state.margin,
      foreground: state.foreground,
      background: state.background,
    }),
    apply: (value) => {
      if (!isAppearance(value)) return false;
      update({ ...state, ...value });
      return true;
    },
  });

  React.useEffect(
    () =>
      registerRestore({
        kind: "calendar-event-qr-generator",
        hasContent: () => Boolean(state.title || result),
        restore: (snapshot: ToolHistorySnapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "calendar-event-qr-generator" ||
            !isCalendarEventState(snapshot.state)
          )
            return;
          setState(snapshot.state);
          setResult(null);
          setError(null);
          void execute(snapshot.state, false);
        },
      }),
    [execute, registerRestore, result, state],
  );

  const timeZones = React.useMemo(() => {
    const selected =
      state.timing.kind === "timed" ? state.timing.timeZone : "UTC";
    return [...new Set([...baseTimeZones, selected])].sort((left, right) => {
      if (left === "UTC") return -1;
      if (right === "UTC") return 1;
      return left.localeCompare(right);
    });
  }, [baseTimeZones, state.timing]);
  const canGenerate =
    state.title.trim().length > 0 &&
    (state.timing.kind === "timed"
      ? Boolean(
          state.timing.startLocalDateTime &&
          state.timing.endLocalDateTime &&
          state.timing.timeZone,
        )
      : Boolean(state.timing.startDate && state.timing.endDate));
  const onShortcut = (event: React.KeyboardEvent) => {
    if (
      (event.ctrlKey || event.metaKey) &&
      event.key === "Enter" &&
      canGenerate
    ) {
      event.preventDefault();
      void execute(state, true);
    }
  };

  function switchTiming(kind: CalendarEventTiming["kind"]) {
    if (kind === state.timing.kind) return;
    update({
      ...state,
      timing:
        kind === "timed"
          ? {
              kind,
              startLocalDateTime: "",
              endLocalDateTime: "",
              timeZone:
                new Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
            }
          : { kind, startDate: "", endDate: "" },
    });
  }

  function updateTimedTiming(
    values: Partial<Extract<CalendarEventTiming, { kind: "timed" }>>,
  ) {
    if (state.timing.kind !== "timed") return;
    update({ ...state, timing: { ...state.timing, ...values } });
  }

  function updateAllDayTiming(
    values: Partial<Extract<CalendarEventTiming, { kind: "all-day" }>>,
  ) {
    if (state.timing.kind !== "all-day") return;
    update({ ...state, timing: { ...state.timing, ...values } });
  }

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-muted/20 flex flex-wrap gap-2 border-b p-3">
        <Button
          type="button"
          size="sm"
          disabled={generating || !canGenerate}
          onClick={() => void execute(state, true)}
        >
          <Play />
          {generating ? copy.generating : copy.generate}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() =>
            update({
              ...initialState(),
              title: "Architecture review",
              timing: {
                kind: "timed",
                startLocalDateTime: "2026-07-29T09:30",
                endLocalDateTime: "2026-07-29T10:45",
                timeZone: "Asia/Shanghai",
              },
              location: "Room 2",
              description: "Review the next release.",
              url: "https://example.com/events/review",
            })
          }
        >
          {copy.sample}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => update(initialState())}
        >
          <Eraser />
          {copy.clear}
        </Button>
      </div>

      <p className="flex items-start gap-2 border-b px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" />
        {copy.privacy}
      </p>

      <div className="grid flex-1 lg:grid-cols-2 lg:divide-x">
        <section className="flex min-h-96 min-w-0 flex-col gap-5 p-3">
          <fieldset className="grid gap-3">
            <legend className="mb-3 text-xs font-semibold">{copy.event}</legend>
            <label className="flex flex-col gap-2">
              <span className="text-xs font-semibold">{copy.title}</span>
              <WorkspaceInput
                aria-label={copy.title}
                value={state.title}
                placeholder={copy.titlePlaceholder}
                onChange={(event) =>
                  update({ ...state, title: event.target.value })
                }
                onKeyDown={onShortcut}
              />
            </label>
          </fieldset>

          <fieldset className="grid gap-3 sm:grid-cols-2">
            <legend className="mb-3 text-xs font-semibold">
              {copy.timing}
            </legend>
            <label className="flex flex-col gap-2 sm:col-span-2">
              <span className="text-xs font-semibold">{copy.timingMode}</span>
              <Select
                value={state.timing.kind}
                onValueChange={(value: CalendarEventTiming["kind"]) =>
                  switchTiming(value)
                }
              >
                <SelectTrigger aria-label={copy.timingMode}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="timed">{copy.timed}</SelectItem>
                  <SelectItem value="all-day">{copy.allDay}</SelectItem>
                </SelectContent>
              </Select>
            </label>
            {state.timing.kind === "timed" ? (
              <>
                <label className="flex flex-col gap-2">
                  <span className="text-xs font-semibold">
                    {copy.startDateTime}
                  </span>
                  <Input
                    aria-label={copy.startDateTime}
                    type="datetime-local"
                    step={1}
                    value={state.timing.startLocalDateTime}
                    onChange={(event) =>
                      updateTimedTiming({
                        startLocalDateTime: event.target.value,
                      })
                    }
                    onKeyDown={onShortcut}
                  />
                </label>
                <label className="flex flex-col gap-2">
                  <span className="text-xs font-semibold">
                    {copy.endDateTime}
                  </span>
                  <Input
                    aria-label={copy.endDateTime}
                    type="datetime-local"
                    step={1}
                    value={state.timing.endLocalDateTime}
                    onChange={(event) =>
                      updateTimedTiming({
                        endLocalDateTime: event.target.value,
                      })
                    }
                    onKeyDown={onShortcut}
                  />
                </label>
                <div className="flex flex-col gap-2 sm:col-span-2">
                  <span className="text-xs font-semibold">{copy.timeZone}</span>
                  <TimeZonePicker
                    label={copy.timeZone}
                    value={state.timing.timeZone}
                    options={timeZones}
                    searchPlaceholder={copy.searchTimeZones}
                    emptyText={copy.noTimeZone}
                    onChange={(timeZone) => updateTimedTiming({ timeZone })}
                  />
                </div>
              </>
            ) : (
              <>
                <label className="flex flex-col gap-2">
                  <span className="text-xs font-semibold">
                    {copy.startDate}
                  </span>
                  <Input
                    aria-label={copy.startDate}
                    type="date"
                    value={state.timing.startDate}
                    onChange={(event) =>
                      updateAllDayTiming({ startDate: event.target.value })
                    }
                    onKeyDown={onShortcut}
                  />
                </label>
                <label className="flex flex-col gap-2">
                  <span className="text-xs font-semibold">
                    {copy.inclusiveEndDate}
                  </span>
                  <Input
                    aria-label={copy.inclusiveEndDate}
                    type="date"
                    value={state.timing.endDate}
                    onChange={(event) =>
                      updateAllDayTiming({ endDate: event.target.value })
                    }
                    onKeyDown={onShortcut}
                  />
                </label>
              </>
            )}
          </fieldset>

          <p className="text-muted-foreground text-xs">{copy.dstNotice}</p>

          <fieldset className="grid gap-3 sm:grid-cols-2">
            <legend className="mb-3 text-xs font-semibold">
              {copy.details}
            </legend>
            <label className="flex flex-col gap-2">
              <span className="text-xs font-semibold">{copy.location}</span>
              <Input
                aria-label={copy.location}
                value={state.location}
                onChange={(event) =>
                  update({ ...state, location: event.target.value })
                }
                onKeyDown={onShortcut}
              />
            </label>
            <label className="flex flex-col gap-2">
              <span className="text-xs font-semibold">{copy.url}</span>
              <Input
                aria-label={copy.url}
                type="url"
                value={state.url}
                onChange={(event) =>
                  update({ ...state, url: event.target.value })
                }
                onKeyDown={onShortcut}
              />
            </label>
            <label className="flex flex-col gap-2 sm:col-span-2">
              <span className="text-xs font-semibold">{copy.description}</span>
              <Textarea
                aria-label={copy.description}
                value={state.description}
                onChange={(event) =>
                  update({ ...state, description: event.target.value })
                }
                onKeyDown={onShortcut}
              />
            </label>
          </fieldset>

          <fieldset className="grid gap-3 sm:grid-cols-2">
            <legend className="mb-3 text-xs font-semibold">
              {copy.appearance}
            </legend>
            <label className="flex flex-col gap-2">
              <span className="text-xs font-semibold">
                {copy.errorCorrection}
              </span>
              <Select
                value={state.errorCorrectionLevel}
                onValueChange={(value: QrErrorCorrectionLevel) =>
                  update({ ...state, errorCorrectionLevel: value })
                }
              >
                <SelectTrigger aria-label={copy.errorCorrection}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {errorCorrectionLevels.map((level) => (
                    <SelectItem key={level} value={level}>
                      {level}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </label>
            <label className="flex flex-col gap-2">
              <span className="text-xs font-semibold">{copy.margin}</span>
              <Input
                aria-label={copy.margin}
                type="number"
                controlSize="sm"
                min={minimumQrCodeMargin}
                max={maximumQrCodeMargin}
                step={1}
                value={state.margin}
                onChange={(event) =>
                  update({ ...state, margin: Number(event.target.value) })
                }
              />
            </label>
            <label className="flex flex-col gap-2">
              <span className="text-xs font-semibold">{copy.foreground}</span>
              <Input
                aria-label={copy.foreground}
                type="color"
                controlSize="sm"
                value={state.foreground}
                className="cursor-pointer p-1"
                onChange={(event) =>
                  update({ ...state, foreground: event.target.value })
                }
              />
            </label>
            <label className="flex flex-col gap-2">
              <span className="text-xs font-semibold">{copy.background}</span>
              <Input
                aria-label={copy.background}
                type="color"
                controlSize="sm"
                value={state.background}
                className="cursor-pointer p-1"
                onChange={(event) =>
                  update({ ...state, background: event.target.value })
                }
              />
            </label>
          </fieldset>

          {error ? (
            <p role="alert" className="text-sm text-red-600 dark:text-red-400">
              {error}
            </p>
          ) : null}
        </section>

        <section className="flex min-h-96 min-w-0 flex-col gap-3 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-semibold">{copy.result}</h2>
            {result ? (
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    downloadText(
                      result.qrCode.svg,
                      "calendar-event-qr-code.svg",
                      "image/svg+xml;charset=utf-8",
                    );
                    toast.success(copy.downloaded);
                  }}
                >
                  <Download />
                  {copy.downloadSvg}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    startDataUrlDownload(
                      result.qrCode.pngDataUrl,
                      "calendar-event-qr-code.png",
                    );
                    toast.success(copy.downloaded);
                  }}
                >
                  <ImageDown />
                  {copy.downloadPng}
                </Button>
              </div>
            ) : null}
          </div>

          {result && previewUrl ? (
            <>
              <div className="bg-checkerboard flex min-h-80 flex-1 items-center justify-center overflow-auto rounded-md border p-6">
                {/* Blob-backed image avoids injecting generated SVG markup. */}
                <img
                  src={previewUrl}
                  alt={copy.previewAlt}
                  className="max-h-[32rem] max-w-full rounded-sm"
                />
              </div>
              <p className="text-muted-foreground text-xs">
                {result.qrCode.byteLength} {copy.bytes} · {copy.version}{" "}
                {result.qrCode.qrVersion} · {result.qrCode.moduleCount} ×{" "}
                {result.qrCode.moduleCount} {copy.modules} ·{" "}
                {result.qrCode.input.errorCorrectionLevel}
              </p>
            </>
          ) : (
            <p className="text-muted-foreground text-sm">{copy.empty}</p>
          )}
        </section>
      </div>
    </div>
  );
}
