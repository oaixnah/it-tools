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

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    generate: zh ? "生成零售条码" : "Generate retail barcode",
    generating: zh ? "正在生成…" : "Generating…",
    cancel: zh ? "取消" : "Cancel",
    sample: zh ? "载入示例" : "Load sample",
    reset: zh ? "重置" : "Reset",
    value: zh ? "商品数字" : "Retail digits",
    placeholder: zh ? "输入纯 ASCII 数字" : "Enter ASCII digits only",
    hint: zh
      ? "可输入不含校验位的 EAN-13 12 位、EAN-8 7 位或 UPC-A 11 位数字；也可输入含正确校验位的完整数字。输入不会被修剪或改写。"
      : "Enter 12 EAN-13, 7 EAN-8, or 11 UPC-A digits to calculate the check digit, or enter a complete value with a valid check digit. Input is never trimmed or rewritten.",
    symbology: zh ? "条码制式" : "Barcode standard",
    ean13: "EAN-13",
    ean8: "EAN-8",
    upca: "UPC-A",
    appearance: zh ? "条码外观" : "Barcode appearance",
    scale: zh ? "缩放" : "Scale",
    padding: zh ? "边距（像素）" : "Padding (pixels)",
    foreground: zh ? "前景色" : "Foreground color",
    background: zh ? "背景色" : "Background color",
    includeText: zh ? "显示人类可读数字" : "Show human-readable digits",
    privacy: zh
      ? "商品数字和条码只在当前浏览器内存中处理，不会上传，也不会写入历史、草稿或预设。"
      : "Retail digits and barcodes are processed only in browser memory, never uploaded, and never written to history, drafts, or presets.",
    result: zh ? "零售条码预览" : "Retail barcode preview",
    empty: zh
      ? "输入商品数字并生成条码，即可预览和导出 SVG 或 PNG。"
      : "Enter retail digits, then preview and export the barcode as SVG or PNG.",
    previewAlt: zh ? "生成的零售条码预览" : "Generated retail barcode preview",
    downloadSvg: zh ? "下载 SVG" : "Download SVG",
    downloadPng: zh ? "下载 PNG" : "Download PNG",
    downloaded: zh ? "已开始下载" : "Download started",
    pngFailed: zh ? "无法生成 PNG 文件。" : "Could not create the PNG file.",
    normalized: zh ? "完整数字" : "Complete digits",
    checkDigit: zh ? "校验位" : "Check digit",
    calculated: zh ? "已计算" : "Calculated",
    validated: zh ? "已验证" : "Validated",
    dimensions: zh ? "尺寸" : "Dimensions",
    invalidText: zh
      ? "请输入所选制式要求的纯 ASCII 数字，并确保显式校验位正确。"
      : "Enter the required ASCII digits for the selected standard and ensure any supplied check digit is valid.",
    invalidScale: zh
      ? `缩放必须是 ${minimumBarcodeScale} 到 ${maximumBarcodeScale} 之间的整数。`
      : `Scale must be an integer from ${minimumBarcodeScale} to ${maximumBarcodeScale}.`,
    invalidPadding: zh
      ? `边距必须是 ${minimumBarcodePadding} 到 ${maximumBarcodePadding} 之间的整数。`
      : `Padding must be an integer from ${minimumBarcodePadding} to ${maximumBarcodePadding}.`,
    invalidForeground: zh
      ? "请输入有效的前景色。"
      : "Enter a valid foreground color.",
    invalidBackground: zh
      ? "背景色必须有效且不同于前景色。"
      : "Background must be valid and differ from the foreground.",
    failed: zh
      ? "无法安全生成零售条码。"
      : "Could not safely generate the retail barcode.",
  };
}

function localizedError(error: ToolError, locale: Locale) {
  const copy = copyFor(locale);
  if (error.code === "CANCELLED") return null;
  if (error.path === "text") return copy.invalidText;
  if (error.path === "scale") return copy.invalidScale;
  if (error.path === "padding") return copy.invalidPadding;
  if (error.path === "foreground") return copy.invalidForeground;
  if (error.path === "background") return copy.invalidBackground;
  return copy.failed;
}

function symbologyName(
  value: RetailBarcodeSymbology,
  copy: ReturnType<typeof copyFor>,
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
  const copy = copyFor(locale);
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
