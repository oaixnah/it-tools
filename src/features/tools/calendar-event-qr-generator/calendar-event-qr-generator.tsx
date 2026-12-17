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
import { formatLocalizedCopy } from "@/lib/i18n/copy";
import { calendarEventQrGeneratorCopyFor } from "@/lib/i18n/tool-copy/calendar-event-qr-generator";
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
import { downloadHref } from "../download-shared";
import { downloadText } from "../text/text-tool-shared";
import { ToolErrorAlert } from "../tool-feedback-shared";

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

function localizedError(error: ToolError, locale: Locale) {
  const copy = calendarEventQrGeneratorCopyFor(locale);
  if (error.path === "title") return copy.emptyTitle;
  if (error.path === "timing.startLocalDateTime") return copy.invalidStart;
  if (error.path === "timing.endLocalDateTime") return copy.invalidEnd;
  if (error.path === "timing.startDate") return copy.invalidStartDate;
  if (error.path === "timing.endDate") return copy.invalidEndDate;
  if (error.path === "timing.timeZone") return copy.invalidTimeZone;
  if (error.path === "url") return copy.invalidUrl;
  if (error.path === "margin")
    return formatLocalizedCopy(copy.invalidMargin, {
      minimum: minimumQrCodeMargin,
      maximum: maximumQrCodeMargin,
    });
  if (error.path === "foreground") return copy.invalidForeground;
  if (error.path === "background") return copy.invalidBackground;
  if (error.path === "payload") return copy.tooLarge;
  return copy.renderFailed;
}

export function CalendarEventQrGenerator({ locale }: { locale: Locale }) {
  const copy = calendarEventQrGeneratorCopyFor(locale);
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
            <ToolErrorAlert variant="plain">{error}</ToolErrorAlert>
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
                    downloadHref(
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
