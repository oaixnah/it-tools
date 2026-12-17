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
import { WorkspaceInput } from "@/features/tools/workspace-fields";
import type { Locale } from "@/lib/i18n/config";
import { formatLocalizedCopy } from "@/lib/i18n/copy";
import { geoQrGeneratorCopyFor } from "@/lib/i18n/tool-copy/geo-qr-generator";
import { generateGeoQrCode } from "@/lib/tools/qr-code/geo-transform";
import type {
  GeoQrGenerationInput,
  GeoQrGenerationResult,
} from "@/lib/tools/qr-code/geo-types";
import {
  defaultQrCodeOptions,
  maximumQrCodeMargin,
  minimumQrCodeMargin,
} from "@/lib/tools/qr-code/transform";
import type { QrErrorCorrectionLevel } from "@/lib/tools/qr-code/types";
import type { ToolError } from "@/lib/tools/types";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import {
  downloadQrPng,
  downloadQrSvg,
  isStructuredQrAppearance,
  useQrSvgPreviewUrl,
} from "../structured-qr-shared";
import { ToolErrorAlert } from "../tool-feedback-shared";

const errorCorrectionLevels = ["L", "M", "Q", "H"] as const;

function initialState(): GeoQrGenerationInput {
  return {
    version: 1,
    latitude: "",
    longitude: "",
    label: "",
    ...defaultQrCodeOptions,
  };
}

function isGeoState(value: unknown): value is GeoQrGenerationInput {
  if (!value || typeof value !== "object") return false;
  const state = value as Partial<GeoQrGenerationInput>;
  return (
    state.version === 1 &&
    typeof state.latitude === "string" &&
    typeof state.longitude === "string" &&
    typeof state.label === "string" &&
    errorCorrectionLevels.includes(
      state.errorCorrectionLevel as QrErrorCorrectionLevel,
    ) &&
    typeof state.margin === "number" &&
    typeof state.foreground === "string" &&
    typeof state.background === "string"
  );
}

function localizedError(error: ToolError, locale: Locale) {
  const copy = geoQrGeneratorCopyFor(locale);
  if (error.path === "latitude") return copy.invalidLatitude;
  if (error.path === "longitude") return copy.invalidLongitude;
  if (error.path === "label") return copy.invalidLabel;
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

export function GeoQrGenerator({ locale }: { locale: Locale }) {
  const copy = geoQrGeneratorCopyFor(locale);
  const [state, setState] = React.useState<GeoQrGenerationInput>(initialState);
  const [result, setResult] = React.useState<GeoQrGenerationResult | null>(
    null,
  );
  const [error, setError] = React.useState<string | null>(null);
  const [generating, setGenerating] = React.useState(false);
  const generationId = React.useRef(0);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  useToolTextOutput(result?.payload ?? "");
  const previewUrl = useQrSvgPreviewUrl(result?.qrCode.svg);

  const update = React.useCallback((next: GeoQrGenerationInput) => {
    generationId.current += 1;
    setState(next);
    setResult(null);
    setError(null);
    setGenerating(false);
  }, []);

  const execute = React.useCallback(
    async (nextState: GeoQrGenerationInput, record: boolean) => {
      const id = generationId.current + 1;
      generationId.current = id;
      const startedAt = Date.now();
      setGenerating(true);
      setError(null);
      const next = await generateGeoQrCode(nextState);
      if (generationId.current !== id) return;
      setGenerating(false);
      if (!next.ok) {
        setResult(null);
        setError(localizedError(next.error, locale));
        return;
      }
      setResult(next.value);
      if (record)
        void recordSuccess({
          action: "generate",
          startedAt,
          input: next.value.input,
          output: {
            byteLength: next.value.qrCode.byteLength,
            qrVersion: next.value.qrCode.qrVersion,
          },
          detail: `${next.value.normalizedLatitude}, ${next.value.normalizedLongitude}${next.value.input.label ? ` · ${next.value.input.label}` : ""}`,
          snapshot: {
            version: 1,
            kind: "geo-qr-generator",
            state: next.value.input,
          },
        });
    },
    [locale, recordSuccess],
  );

  useToolPresetAdapter({
    kind: "geo-qr-appearance",
    version: 1,
    capture: () => ({
      errorCorrectionLevel: state.errorCorrectionLevel,
      margin: state.margin,
      foreground: state.foreground,
      background: state.background,
    }),
    apply: (value) => {
      if (!isStructuredQrAppearance(value)) return false;
      update({ ...state, ...value });
      return true;
    },
  });

  React.useEffect(
    () =>
      registerRestore({
        kind: "geo-qr-generator",
        hasContent: () => Boolean(state.latitude || state.longitude || result),
        restore: (snapshot: ToolHistorySnapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "geo-qr-generator" ||
            !isGeoState(snapshot.state)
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

  const canGenerate =
    state.latitude.trim().length > 0 && state.longitude.trim().length > 0;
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
              latitude: "31.2304",
              longitude: "121.4737",
              label: "People's Square 上海",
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
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-2">
              <span className="text-xs font-semibold">{copy.latitude}</span>
              <WorkspaceInput
                aria-label={copy.latitude}
                type="text"
                inputMode="decimal"
                value={state.latitude}
                placeholder={copy.latitudePlaceholder}
                onChange={(event) =>
                  update({ ...state, latitude: event.target.value })
                }
                onKeyDown={onShortcut}
              />
            </label>
            <label className="flex flex-col gap-2">
              <span className="text-xs font-semibold">{copy.longitude}</span>
              <Input
                aria-label={copy.longitude}
                type="text"
                inputMode="decimal"
                value={state.longitude}
                placeholder={copy.longitudePlaceholder}
                onChange={(event) =>
                  update({ ...state, longitude: event.target.value })
                }
                onKeyDown={onShortcut}
              />
            </label>
          </div>
          <p className="text-muted-foreground text-xs">{copy.hint}</p>
          <label className="flex flex-col gap-2">
            <span className="text-xs font-semibold">{copy.label}</span>
            <Input
              aria-label={copy.label}
              type="text"
              value={state.label}
              placeholder={copy.labelPlaceholder}
              onChange={(event) =>
                update({ ...state, label: event.target.value })
              }
              onKeyDown={onShortcut}
            />
          </label>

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
                    downloadQrSvg(result.qrCode.svg, "geo-qr-code.svg");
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
                    downloadQrPng(result.qrCode.pngDataUrl, "geo-qr-code.png");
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
            <div
              className="flex flex-1 flex-col items-center justify-center gap-4 rounded-md border bg-white p-4 text-slate-950"
              data-testid="geo-qr-result"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewUrl}
                alt={copy.previewAlt}
                className="size-full max-h-[28rem] max-w-[28rem] object-contain"
              />
              <dl className="grid w-full max-w-md grid-cols-2 gap-2 text-xs">
                <dt>{copy.normalized}</dt>
                <dd className="text-right font-mono">
                  {result.normalizedLatitude}, {result.normalizedLongitude}
                </dd>
                <dt>{copy.bytes}</dt>
                <dd className="text-right tabular-nums">
                  {result.qrCode.byteLength}
                </dd>
                <dt>{copy.version}</dt>
                <dd className="text-right tabular-nums">
                  {result.qrCode.qrVersion}
                </dd>
                <dt>{copy.modules}</dt>
                <dd className="text-right tabular-nums">
                  {result.qrCode.moduleCount} × {result.qrCode.moduleCount}
                </dd>
              </dl>
            </div>
          ) : (
            <div className="text-muted-foreground flex flex-1 items-center justify-center rounded-md border border-dashed p-6 text-center text-sm">
              {copy.empty}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
