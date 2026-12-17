"use client";

import {
  Download,
  Eraser,
  ImageDown,
  Play,
  ShieldCheck,
  X,
} from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { useToolTextOutput } from "@/components/layout/tool-workspace-provider";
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
import { WorkspaceInput } from "@/features/tools/workspace-fields";
import type { Locale } from "@/lib/i18n/config";
import { formatLocalizedCopy } from "@/lib/i18n/copy";
import {
  type RetailBarcodeGeneratorCopy,
  retailBarcodeGeneratorCopyFor,
} from "@/lib/i18n/tool-copy/retail-barcode-generator";
import type {
  GeneratedRetailBarcode,
  RetailBarcodeRequest,
  RetailBarcodeSymbology,
} from "@/lib/tools/barcode/types";
import {
  defaultBarcodeAppearance,
  maximumBarcodePadding,
  maximumBarcodeScale,
  minimumBarcodePadding,
  minimumBarcodeScale,
} from "@/lib/tools/barcode/transform";
import type { ToolError, ToolExecutor } from "@/lib/tools/types";
import { retailBarcodeWorkerExecutor } from "../barcode-worker-executor";
import {
  downloadBarcodePng,
  downloadBarcodeSvg,
  useBarcodeSvgPreviewUrl,
} from "../barcode-shared";
import { ToolErrorAlert } from "../tool-feedback-shared";

type PngDownloader = (barcode: GeneratedRetailBarcode) => Promise<void>;

function initialState(): RetailBarcodeRequest {
  return {
    version: 1,
    symbology: "ean13",
    text: "",
    ...defaultBarcodeAppearance,
  };
}

function localizedError(error: ToolError, locale: Locale) {
  const copy = retailBarcodeGeneratorCopyFor(locale);
  if (error.code === "CANCELLED") return null;
  if (error.path === "text") return copy.invalidText;
  if (error.path === "scale")
    return formatLocalizedCopy(copy.invalidScale, {
      minimum: minimumBarcodeScale,
      maximum: maximumBarcodeScale,
    });
  if (error.path === "padding")
    return formatLocalizedCopy(copy.invalidPadding, {
      minimum: minimumBarcodePadding,
      maximum: maximumBarcodePadding,
    });
  if (error.path === "foreground") return copy.invalidForeground;
  if (error.path === "background") return copy.invalidBackground;
  return copy.failed;
}

function symbologyName(
  value: RetailBarcodeSymbology,
  copy: RetailBarcodeGeneratorCopy,
) {
  if (value === "ean13") return copy.ean13;
  if (value === "ean8") return copy.ean8;
  return copy.upca;
}

export function RetailBarcodeGenerator({
  locale,
  executor = retailBarcodeWorkerExecutor,
  pngDownloader = downloadBarcodePng,
}: {
  locale: Locale;
  executor?: ToolExecutor<RetailBarcodeRequest, GeneratedRetailBarcode>;
  pngDownloader?: PngDownloader;
}) {
  const copy = retailBarcodeGeneratorCopyFor(locale);
  const [state, setState] = React.useState<RetailBarcodeRequest>(initialState);
  const [result, setResult] = React.useState<GeneratedRetailBarcode | null>(
    null,
  );
  const [error, setError] = React.useState<string | null>(null);
  const [running, setRunning] = React.useState(false);
  const controllerRef = React.useRef<AbortController | null>(null);
  const previewUrl = useBarcodeSvgPreviewUrl(result?.svg);
  useToolTextOutput(result?.svg ?? "");

  React.useEffect(() => () => controllerRef.current?.abort(), []);

  const update = (next: RetailBarcodeRequest) => {
    controllerRef.current?.abort();
    controllerRef.current = null;
    setRunning(false);
    setState(next);
    setResult(null);
    setError(null);
  };

  async function generate() {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setRunning(true);
    setResult(null);
    setError(null);
    const next = await executor.execute(state, { signal: controller.signal });
    if (controllerRef.current !== controller) return;
    controllerRef.current = null;
    setRunning(false);
    if (!next.ok) {
      setError(localizedError(next.error, locale));
      return;
    }
    setResult(next.value);
  }

  const canGenerate = state.text.length > 0;
  const onShortcut = (event: React.KeyboardEvent) => {
    if (
      (event.ctrlKey || event.metaKey) &&
      event.key === "Enter" &&
      canGenerate
    ) {
      event.preventDefault();
      void generate();
    }
  };

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-muted/20 flex flex-wrap gap-2 border-b p-3">
        <Button
          type="button"
          size="sm"
          disabled={running || !canGenerate}
          onClick={() => void generate()}
        >
          <Play />
          {running ? copy.generating : copy.generate}
        </Button>
        {running ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => controllerRef.current?.abort()}
          >
            <X />
            {copy.cancel}
          </Button>
        ) : null}
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => update({ ...initialState(), text: "400638133393" })}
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
          {copy.reset}
        </Button>
      </div>
      <p className="flex items-start gap-2 border-b px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" />
        {copy.privacy}
      </p>
      <div className="grid flex-1 lg:grid-cols-2 lg:divide-x">
        <section className="flex min-h-96 min-w-0 flex-col gap-5 p-3">
          <label className="flex flex-col gap-2">
            <span className="text-xs font-semibold">{copy.value}</span>
            <WorkspaceInput
              aria-label={copy.value}
              inputMode="numeric"
              value={state.text}
              placeholder={copy.placeholder}
              onChange={(event) =>
                update({ ...state, text: event.target.value })
              }
              onKeyDown={onShortcut}
            />
          </label>
          <p className="text-muted-foreground text-xs">{copy.hint}</p>
          <fieldset className="grid gap-3 sm:grid-cols-2">
            <legend className="mb-3 text-xs font-semibold">
              {copy.appearance}
            </legend>
            <label className="flex flex-col gap-2">
              <span className="text-xs font-semibold">{copy.symbology}</span>
              <Select
                value={state.symbology}
                onValueChange={(symbology: RetailBarcodeSymbology) =>
                  update({ ...state, symbology, text: "" })
                }
              >
                <SelectTrigger aria-label={copy.symbology}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ean13">{copy.ean13}</SelectItem>
                  <SelectItem value="ean8">{copy.ean8}</SelectItem>
                  <SelectItem value="upca">{copy.upca}</SelectItem>
                </SelectContent>
              </Select>
            </label>
            <label className="flex flex-col gap-2">
              <span className="text-xs font-semibold">{copy.scale}</span>
              <Input
                aria-label={copy.scale}
                type="number"
                controlSize="sm"
                min={minimumBarcodeScale}
                max={maximumBarcodeScale}
                step={1}
                value={state.scale}
                onChange={(event) =>
                  update({ ...state, scale: Number(event.target.value) })
                }
              />
            </label>
            <label className="flex flex-col gap-2">
              <span className="text-xs font-semibold">{copy.padding}</span>
              <Input
                aria-label={copy.padding}
                type="number"
                controlSize="sm"
                min={minimumBarcodePadding}
                max={maximumBarcodePadding}
                step={1}
                value={state.padding}
                onChange={(event) =>
                  update({ ...state, padding: Number(event.target.value) })
                }
              />
            </label>
            <label className="flex flex-col gap-2">
              <span className="text-xs font-semibold">{copy.foreground}</span>
              <Input
                aria-label={copy.foreground}
                type="color"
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
                value={state.background}
                className="cursor-pointer p-1"
                onChange={(event) =>
                  update({ ...state, background: event.target.value })
                }
              />
            </label>
            <label className={`${compactCheckboxLabelClasses} sm:col-span-2`}>
              <Checkbox
                aria-label={copy.includeText}
                checked={state.includeText}
                onCheckedChange={(checked) =>
                  update({ ...state, includeText: checked === true })
                }
              />
              {copy.includeText}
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
                    downloadBarcodeSvg(result);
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
                  onClick={() =>
                    void pngDownloader(result)
                      .then(() => toast.success(copy.downloaded))
                      .catch(() => toast.error(copy.pngFailed))
                  }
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
              data-testid="retail-barcode-result"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewUrl}
                alt={copy.previewAlt}
                className="max-h-[28rem] max-w-full object-contain"
              />
              <dl className="grid w-full max-w-md grid-cols-2 gap-2 text-xs">
                <dt>{copy.symbology}</dt>
                <dd className="text-right">
                  {symbologyName(result.symbology, copy)}
                </dd>
                <dt>{copy.normalized}</dt>
                <dd className="text-right font-mono">
                  {result.normalizedText}
                </dd>
                <dt>{copy.checkDigit}</dt>
                <dd className="text-right">
                  {result.checkDigitSource === "calculated"
                    ? copy.calculated
                    : copy.validated}
                </dd>
                <dt>{copy.dimensions}</dt>
                <dd className="text-right tabular-nums">
                  {result.width} × {result.height}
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
