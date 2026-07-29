"use client";

import { Download, Eraser, ImageDown, Play, ShieldCheck } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { useToolTextOutput } from "@/components/layout/tool-workspace-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { WorkspaceTextarea } from "@/features/tools/workspace-fields";
import type { Locale } from "@/lib/i18n/config";
import {
  defaultQrCodeOptions,
  generateQrCode,
  maximumQrCodeMargin,
  minimumQrCodeMargin,
} from "@/lib/tools/qr-code/transform";
import type {
  QrCodeGenerationInput,
  QrCodeGenerationResult,
  QrErrorCorrectionLevel,
} from "@/lib/tools/qr-code/types";
import type { ToolError } from "@/lib/tools/types";
import { downloadText } from "../text/text-tool-shared";

const errorCorrectionLevels = ["L", "M", "Q", "H"] as const;

function initialState(): QrCodeGenerationInput {
  return {
    version: 1,
    text: "",
    ...defaultQrCodeOptions,
  };
}

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    generate: zh ? "生成二维码" : "Generate QR code",
    generating: zh ? "正在生成…" : "Generating…",
    sample: zh ? "载入示例" : "Load sample",
    clear: zh ? "清空" : "Clear",
    input: zh ? "UTF-8 文本" : "UTF-8 text",
    inputPlaceholder: zh
      ? "输入要编码到二维码中的文本"
      : "Enter text to encode in the QR code",
    errorCorrection: zh ? "纠错级别" : "Error correction level",
    margin: zh ? "边距（模块）" : "Margin (modules)",
    foreground: zh ? "前景色" : "Foreground color",
    background: zh ? "背景色" : "Background color",
    privacy: zh
      ? "文本和二维码只在当前浏览器内存中处理，不会上传、访问其中的 URL，也不会保存到草稿、预设或执行历史。"
      : "Text and QR codes are processed only in this browser's memory. Nothing is uploaded, embedded URLs are never visited, and drafts, presets, and execution history are disabled.",
    result: zh ? "二维码预览" : "QR code preview",
    empty: zh
      ? "输入文本并生成二维码，即可预览和导出 SVG 或 PNG。"
      : "Enter text and generate a QR code to preview and export SVG or PNG.",
    previewAlt: zh ? "生成的二维码预览" : "Generated QR code preview",
    downloadSvg: zh ? "下载 SVG" : "Download SVG",
    downloadPng: zh ? "下载 PNG" : "Download PNG",
    downloaded: zh ? "已开始下载" : "Download started",
    bytes: zh ? "UTF-8 字节" : "UTF-8 bytes",
    version: zh ? "QR 版本" : "QR version",
    modules: zh ? "模块" : "modules",
    emptyInput: zh ? "请输入要编码的文本。" : "Enter text to encode.",
    invalidLevel: zh
      ? "请选择 L、M、Q 或 H 纠错级别。"
      : "Choose error correction level L, M, Q, or H.",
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
      ? "当前文本超过所选纠错级别的 QR 版本 40 容量。"
      : "The text exceeds QR version 40 capacity for this error correction level.",
    renderFailed: zh
      ? "无法生成二维码输出。"
      : "Could not generate the QR code output.",
  };
}

function localizedError(error: ToolError, locale: Locale) {
  const copy = copyFor(locale);
  if (error.code === "LIMIT_EXCEEDED") return copy.tooLarge;
  if (error.path === "text") return copy.emptyInput;
  if (error.path === "errorCorrectionLevel") return copy.invalidLevel;
  if (error.path === "margin") return copy.invalidMargin;
  if (error.path === "foreground") return copy.invalidForeground;
  if (error.path === "background") return copy.invalidBackground;
  return copy.renderFailed;
}

function startDataUrlDownload(dataUrl: string, fileName: string) {
  const anchor = document.createElement("a");
  anchor.href = dataUrl;
  anchor.download = fileName;
  anchor.click();
}

export function QrCodeGenerator({ locale }: { locale: Locale }) {
  const copy = copyFor(locale);
  const [state, setState] = React.useState<QrCodeGenerationInput>(initialState);
  const [result, setResult] = React.useState<QrCodeGenerationResult | null>(
    null,
  );
  const [previewUrl, setPreviewUrl] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [generating, setGenerating] = React.useState(false);
  const generationId = React.useRef(0);
  useToolTextOutput(result?.svg ?? "");

  React.useEffect(() => {
    if (!result) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(
      new Blob([result.svg], { type: "image/svg+xml;charset=utf-8" }),
    );
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [result]);

  function update(next: QrCodeGenerationInput) {
    generationId.current += 1;
    setState(next);
    setResult(null);
    setError(null);
    setGenerating(false);
  }

  async function run() {
    const id = generationId.current + 1;
    generationId.current = id;
    setGenerating(true);
    setError(null);
    const next = await generateQrCode(state);
    if (generationId.current !== id) return;
    setGenerating(false);
    if (!next.ok) {
      setResult(null);
      setError(localizedError(next.error, locale));
      return;
    }
    setResult(next.value);
  }

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-muted/20 flex flex-wrap gap-2 border-b p-3">
        <Button
          type="button"
          size="sm"
          disabled={generating || !state.text.trim()}
          onClick={() => void run()}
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
              text: "https://example.com/tools?source=qr-code",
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
        <section className="flex min-h-96 min-w-0 flex-col gap-4 p-3">
          <label className="flex flex-1 flex-col gap-2">
            <span className="text-xs font-semibold">{copy.input}</span>
            <WorkspaceTextarea
              aria-label={copy.input}
              value={state.text}
              placeholder={copy.inputPlaceholder}
              spellCheck={false}
              className="min-h-64 flex-1 resize-y font-mono"
              onChange={(event) =>
                update({ ...state, text: event.target.value })
              }
              onKeyDown={(event) => {
                if (
                  (event.ctrlKey || event.metaKey) &&
                  event.key === "Enter" &&
                  state.text.trim()
                ) {
                  event.preventDefault();
                  void run();
                }
              }}
            />
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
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
          </div>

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
                      result.svg,
                      "qr-code.svg",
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
                    startDataUrlDownload(result.pngDataUrl, "qr-code.png");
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
                {result.byteLength} {copy.bytes} · {copy.version}{" "}
                {result.qrVersion} · {result.moduleCount} × {result.moduleCount}{" "}
                {copy.modules} · {result.input.errorCorrectionLevel}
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
