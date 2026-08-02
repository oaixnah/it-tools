"use client";

import {
  Download,
  FileOutput,
  FileUp,
  Play,
  ShieldCheck,
  Square,
  Trash2,
} from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Locale } from "@/lib/i18n/config";
import {
  maximumPdfFileBytes,
  maximumPdfWatermarkTextCharacters,
  pdfTextWatermarkFontSizes,
  pdfTextWatermarkOpacities,
  pdfTextWatermarkRotations,
  type PdfTextWatermarkFontSize,
  type PdfTextWatermarkOpacity,
  type PdfTextWatermarkResult,
  type PdfTextWatermarkRotation,
  type PdfTextWatermarkWorkerRequest,
} from "@/lib/tools/pdf-pages/types";
import type { ToolError, ToolExecutor } from "@/lib/tools/types";
import {
  useToolFileInput,
  useToolFileOutput,
} from "@/components/layout/tool-workspace-provider";
import { pdfTextWatermarkWorkerExecutor } from "../pdf-pages-worker-executor";
import { downloadPdfBlob } from "../pdf-workbench-shared";

const defaults = {
  text: "CONFIDENTIAL",
  fontSize: 48 as PdfTextWatermarkFontSize,
  opacity: 0.2 as PdfTextWatermarkOpacity,
  color: "#64748B",
  rotation: -45 as PdfTextWatermarkRotation,
};

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    choose: zh ? "选择 PDF" : "Choose PDF",
    replace: zh ? "更换 PDF" : "Replace PDF",
    apply: zh ? "添加文字水印" : "Add text watermark",
    cancel: zh ? "取消" : "Cancel",
    reset: zh ? "重置" : "Reset",
    download: zh ? "下载水印 PDF" : "Download watermarked PDF",
    downloaded: zh ? "已开始下载" : "Download started",
    inputTitle: zh ? "源 PDF 与水印" : "Source PDF and watermark",
    inputDescription: zh
      ? "使用 Helvetica 在每一页中央添加受控文字水印。"
      : "Add a controlled Helvetica text watermark to the center of every page.",
    text: zh ? "水印文字" : "Watermark text",
    textHelp: zh
      ? "1–120 个可打印 ASCII 字符；首版不支持中文或其他 Unicode 字体。"
      : "1–120 printable ASCII characters. Unicode fonts are not supported in this version.",
    size: zh ? "字号" : "Font size",
    opacity: zh ? "不透明度" : "Opacity",
    color: zh ? "颜色（六位 HEX）" : "Color (six-digit HEX)",
    rotation: zh ? "旋转角度" : "Rotation",
    empty: zh
      ? "选择一个 PDF 并设置水印。"
      : "Choose one PDF and configure the watermark.",
    privacy: zh
      ? "PDF、水印文字和结果只保留在当前应用内存中；结果可发送到兼容 PDF 工具，不上传、不记录、不持久化。"
      : "The PDF, watermark text, and result stay only in current app memory. The result can be sent to compatible PDF tools and is never uploaded, logged, or persisted.",
    limits: zh
      ? "25 MiB、2,000 页、100 MiB 输出和 60 秒；写入会使现有数字签名失效。"
      : "25 MiB, 2,000 pages, 100 MiB output, and 60 seconds. Writing invalidates existing digital signatures.",
    resultTitle: zh ? "水印结果" : "Watermark result",
    resultDescription: zh
      ? "全部页面使用同一居中水印，固定输出 watermarked.pdf。"
      : "Every page receives the same centered watermark. Produces watermarked.pdf.",
    noResult: zh
      ? "添加水印后可在这里下载。"
      : "Add the watermark to download the result here.",
    pages: zh ? "页" : "pages",
    fileTooLarge: zh
      ? "PDF 不能超过 25 MiB。"
      : "The PDF must not exceed 25 MiB.",
  };
}

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  if (error.path === "timeout") return "PDF 水印写入超过 60 秒安全时限。";
  if (error.path === "text") return "水印必须是 1–120 个可打印 ASCII 字符。";
  if (["fontSize", "opacity", "color", "rotation"].includes(error.path ?? ""))
    return "请选择受支持的字号、不透明度、六位 HEX 颜色和角度。";
  if (error.path === "output") return "水印结果超过 100 MiB 输出上限。";
  if (error.path === "file") return "请选择有效、未加密且在资源上限内的 PDF。";
  return "无法向所选 PDF 添加文字水印。";
}

export function PdfTextWatermark({
  locale,
  executor = pdfTextWatermarkWorkerExecutor,
}: {
  locale: Locale;
  executor?: ToolExecutor<
    PdfTextWatermarkWorkerRequest,
    PdfTextWatermarkResult
  >;
}) {
  const c = copyFor(locale);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const controllerRef = React.useRef<AbortController | null>(null);
  const [file, setFile] = React.useState<File | null>(null);
  const [text, setText] = React.useState(defaults.text);
  const [fontSize, setFontSize] = React.useState(defaults.fontSize);
  const [opacity, setOpacity] = React.useState(defaults.opacity);
  const [color, setColor] = React.useState(defaults.color);
  const [rotation, setRotation] = React.useState(defaults.rotation);
  const [result, setResult] = React.useState<PdfTextWatermarkResult | null>(
    null,
  );
  const [error, setError] = React.useState<string | null>(null);
  const [running, setRunning] = React.useState(false);

  React.useEffect(() => () => controllerRef.current?.abort(), []);
  useToolFileInput(file, selectFile);
  useToolFileOutput(
    result
      ? {
          blob: result.blob,
          fileName: result.fileName,
          mediaType: "application/pdf",
        }
      : null,
  );

  function cancel() {
    controllerRef.current?.abort();
    controllerRef.current = null;
    setRunning(false);
  }

  function reset() {
    cancel();
    setFile(null);
    setText(defaults.text);
    setFontSize(defaults.fontSize);
    setOpacity(defaults.opacity);
    setColor(defaults.color);
    setRotation(defaults.rotation);
    setResult(null);
    setError(null);
  }

  function invalidate() {
    setResult(null);
    setError(null);
  }

  function selectFile(next: File) {
    cancel();
    if (next.size > maximumPdfFileBytes) {
      setFile(null);
      setResult(null);
      setError(c.fileTooLarge);
      return;
    }
    setFile(next);
    invalidate();
  }

  function chooseFile(event: React.ChangeEvent<HTMLInputElement>) {
    const next = event.target.files?.[0] ?? null;
    event.target.value = "";
    if (next) selectFile(next);
  }

  async function applyWatermark() {
    if (!file || !text) return;
    cancel();
    const controller = new AbortController();
    controllerRef.current = controller;
    setRunning(true);
    setError(null);
    const next = await executor.execute(
      {
        task: "watermark-text",
        file,
        text,
        fontSize,
        opacity,
        color,
        rotation,
      },
      { signal: controller.signal },
    );
    if (controller.signal.aborted) return;
    controllerRef.current = null;
    setRunning(false);
    if (!next.ok) {
      setResult(null);
      if (next.error.code !== "CANCELLED")
        setError(localizedError(next.error, locale));
      return;
    }
    setResult(next.value);
  }

  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-2">
      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>{c.inputTitle}</CardTitle>
          <CardDescription>{c.inputDescription}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <input
            ref={inputRef}
            className="sr-only"
            type="file"
            accept=".pdf,application/pdf"
            aria-label={c.choose}
            onChange={chooseFile}
          />
          <Button
            className="w-full"
            variant="outline"
            onClick={() => inputRef.current?.click()}
          >
            <FileUp />
            {file ? c.replace : c.choose}
          </Button>
          {file ? (
            <div className="bg-muted/35 rounded-md border p-3">
              <p className="font-mono text-sm break-all">{file.name}</p>
              <p className="text-muted-foreground mt-1 text-xs">
                {file.size.toLocaleString()} bytes
              </p>
            </div>
          ) : (
            <p className="text-muted-foreground text-sm">{c.empty}</p>
          )}
          <label className="block space-y-2 text-sm font-medium">
            <span>{c.text}</span>
            <Input
              value={text}
              maxLength={maximumPdfWatermarkTextCharacters}
              aria-label={c.text}
              onChange={(event) => {
                setText(event.target.value);
                invalidate();
              }}
            />
            <span className="text-muted-foreground block text-xs font-normal">
              {c.textHelp}
            </span>
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-2 text-sm font-medium">
              <span>{c.size}</span>
              <Select
                value={String(fontSize)}
                onValueChange={(value) => {
                  setFontSize(Number(value) as PdfTextWatermarkFontSize);
                  invalidate();
                }}
              >
                <SelectTrigger aria-label={c.size} controlSize="sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {pdfTextWatermarkFontSizes.map((value) => (
                    <SelectItem key={value} value={String(value)}>
                      {value} pt
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </label>
            <label className="block space-y-2 text-sm font-medium">
              <span>{c.opacity}</span>
              <Select
                value={String(opacity)}
                onValueChange={(value) => {
                  setOpacity(Number(value) as PdfTextWatermarkOpacity);
                  invalidate();
                }}
              >
                <SelectTrigger aria-label={c.opacity} controlSize="sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {pdfTextWatermarkOpacities.map((value) => (
                    <SelectItem key={value} value={String(value)}>
                      {value * 100}%
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </label>
            <label className="block space-y-2 text-sm font-medium">
              <span>{c.color}</span>
              <Input
                value={color}
                aria-label={c.color}
                spellCheck={false}
                onChange={(event) => {
                  setColor(event.target.value);
                  invalidate();
                }}
              />
            </label>
            <label className="block space-y-2 text-sm font-medium">
              <span>{c.rotation}</span>
              <Select
                value={String(rotation)}
                onValueChange={(value) => {
                  setRotation(Number(value) as PdfTextWatermarkRotation);
                  invalidate();
                }}
              >
                <SelectTrigger aria-label={c.rotation} controlSize="sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {pdfTextWatermarkRotations.map((value) => (
                    <SelectItem key={value} value={String(value)}>
                      {value}°
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </label>
          </div>
          <div className="flex flex-wrap gap-2">
            {running ? (
              <Button variant="destructive" onClick={cancel}>
                <Square />
                {c.cancel}
              </Button>
            ) : (
              <Button
                disabled={!file || !text}
                onClick={() => void applyWatermark()}
              >
                <Play />
                {c.apply}
              </Button>
            )}
            <Button variant="ghost" onClick={reset}>
              <Trash2 />
              {c.reset}
            </Button>
          </div>
          <p className="flex items-start gap-2 text-xs text-emerald-700 dark:text-emerald-300">
            <ShieldCheck className="mt-0.5 size-4 shrink-0" />
            {c.privacy}
          </p>
          <p className="text-muted-foreground text-xs">{c.limits}</p>
          {error ? (
            <p role="alert" className="text-destructive text-sm">
              {error}
            </p>
          ) : null}
        </CardContent>
      </Card>
      <Card className="min-w-0" aria-live="polite">
        <CardHeader>
          <CardTitle>{c.resultTitle}</CardTitle>
          <CardDescription>{c.resultDescription}</CardDescription>
        </CardHeader>
        <CardContent>
          {!result ? (
            <div className="text-muted-foreground flex min-h-64 flex-col items-center justify-center gap-2 text-center text-sm">
              <FileOutput className="size-8" />
              {c.noResult}
            </div>
          ) : (
            <div className="space-y-4" data-testid="pdf-text-watermark-result">
              <div className="flex flex-wrap gap-2">
                <Badge variant="local">
                  {result.pageCount} {c.pages}
                </Badge>
                <Badge variant="outline">
                  {result.outputBytes.toLocaleString()} bytes
                </Badge>
              </div>
              <code className="bg-muted/35 block rounded-md border p-3 text-sm">
                {result.fileName}
              </code>
              <Button
                variant="outline"
                onClick={() => {
                  downloadPdfBlob(result.blob, result.fileName);
                  toast.success(c.downloaded);
                }}
              >
                <Download />
                {c.download}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
