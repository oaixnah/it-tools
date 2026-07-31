"use client";

import {
  Download,
  FileImage,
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
  imageConversionFormats,
  maximumRasterImageInputBytes,
  type ImageConversionFormat,
  type ImageConversionResult,
  type ImageConversionWorkerRequest,
} from "@/lib/tools/image-transformation/types";
import type { ToolError, ToolExecutor } from "@/lib/tools/types";
import { imageConversionWorkerExecutor } from "../image-transformation-worker-executor";

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    choose: zh ? "选择图片" : "Choose image",
    replace: zh ? "更换图片" : "Replace image",
    convert: zh ? "转换图片" : "Convert image",
    cancel: zh ? "取消" : "Cancel",
    clear: zh ? "清空" : "Clear",
    download: zh ? "下载转换图片" : "Download converted image",
    downloaded: zh ? "已开始下载" : "Download started",
    inputTitle: zh ? "原始图片" : "Source image",
    inputDescription: zh
      ? "支持 PNG、JPEG 和 WebP；转换保留像素尺寸，单文件不超过 25 MiB。"
      : "Supports PNG, JPEG, and WebP up to 25 MiB while preserving pixel dimensions.",
    outputTitle: zh ? "转换结果" : "Converted result",
    outputDescription: zh
      ? "输出使用固定文件名，不保留源文件名或元数据；透明内容转 JPEG 时使用白底。"
      : "Output uses a fixed name and preserves no source name or metadata. Transparency is composited over white for JPEG.",
    format: zh ? "输出格式" : "Output format",
    quality: zh ? "JPEG / WebP 质量" : "JPEG / WebP quality",
    qualityHint: zh ? "1–100；PNG 会忽略此设置。" : "1–100; ignored for PNG.",
    empty: zh
      ? "选择图片后配置转换。"
      : "Choose an image to configure conversion.",
    noResult: zh
      ? "运行转换后在此预览结果。"
      : "Run conversion to preview the result here.",
    privacy: zh
      ? "图片仅在此浏览器的可取消 Worker 中处理，不上传、不记录，也不写入草稿、预设或历史。"
      : "The image is processed only in a cancellable browser Worker. It is never uploaded, logged, or written to drafts, presets, or history.",
    fileTooLarge: zh
      ? "图片不能超过 25 MiB。"
      : "The image must not exceed 25 MiB.",
    formats: { png: "PNG", jpeg: "JPEG", webp: "WebP" } satisfies Record<
      ImageConversionFormat,
      string
    >,
  };
}

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  if (error.path === "timeout") return "图片转换超过 30 秒安全时限。";
  if (error.path === "quality") return "质量必须为 1–100 的整数。";
  if (error.path === "outputFormat")
    return "请选择与检测到的源格式不同、且浏览器支持的输出格式。";
  if (error.path === "output") return "转换结果超过 25 MiB。";
  if (error.path === "file")
    return "请选择有效且在资源上限内的 PNG、JPEG 或 WebP 图片。";
  return "当前浏览器无法完成图片转换。";
}

function useObjectUrl(value: Blob | null) {
  const [url, setUrl] = React.useState<string | null>(null);
  React.useEffect(() => {
    if (!value) {
      setUrl(null);
      return;
    }
    const next = URL.createObjectURL(value);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [value]);
  return url;
}

function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function ImageFormatConverter({
  locale,
  executor = imageConversionWorkerExecutor,
}: {
  locale: Locale;
  executor?: ToolExecutor<ImageConversionWorkerRequest, ImageConversionResult>;
}) {
  const copy = copyFor(locale);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const controllerRef = React.useRef<AbortController | null>(null);
  const [file, setFile] = React.useState<File | null>(null);
  const [outputFormat, setOutputFormat] =
    React.useState<ImageConversionFormat>("webp");
  const [quality, setQuality] = React.useState("85");
  const [result, setResult] = React.useState<ImageConversionResult | null>(
    null,
  );
  const [error, setError] = React.useState<string | null>(null);
  const [running, setRunning] = React.useState(false);
  const sourceUrl = useObjectUrl(file);
  const resultUrl = useObjectUrl(result?.blob ?? null);
  const number = new Intl.NumberFormat(locale === "zh" ? "zh-CN" : "en");

  React.useEffect(() => () => controllerRef.current?.abort(), []);

  function invalidate(change: () => void) {
    change();
    setResult(null);
    setError(null);
  }

  function chooseFile(event: React.ChangeEvent<HTMLInputElement>) {
    const next = event.target.files?.[0] ?? null;
    event.target.value = "";
    controllerRef.current?.abort();
    setRunning(false);
    if (next && next.size > maximumRasterImageInputBytes) {
      setFile(null);
      setResult(null);
      setError(copy.fileTooLarge);
      return;
    }
    setFile(next);
    setResult(null);
    setError(null);
  }

  async function convert() {
    if (!file) return;
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setRunning(true);
    setError(null);
    const next = await executor.execute(
      {
        task: "convert",
        file,
        options: { outputFormat, quality: Number(quality) },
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

  function cancel() {
    controllerRef.current?.abort();
    controllerRef.current = null;
    setRunning(false);
  }

  function clear() {
    cancel();
    setFile(null);
    setResult(null);
    setError(null);
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>{copy.inputTitle}</CardTitle>
          <CardDescription>{copy.inputDescription}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <input
            ref={fileInputRef}
            className="sr-only"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            aria-label={copy.choose}
            onChange={chooseFile}
          />
          <Button
            className="w-full"
            variant="outline"
            onClick={() => fileInputRef.current?.click()}
          >
            <FileUp />
            {file ? copy.replace : copy.choose}
          </Button>
          {file ? (
            <div className="space-y-3">
              <div className="bg-muted/35 rounded-md border p-3">
                <p className="font-mono text-sm break-all">{file.name}</p>
                <p className="text-muted-foreground mt-1 text-xs">
                  {number.format(file.size)} bytes
                </p>
              </div>
              {sourceUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={sourceUrl}
                  alt={copy.inputTitle}
                  className="bg-checkerboard max-h-72 w-full rounded-md border object-contain"
                />
              ) : null}
              <label className="grid gap-1 text-xs font-semibold">
                {copy.format}
                <Select
                  value={outputFormat}
                  onValueChange={(value) =>
                    invalidate(() =>
                      setOutputFormat(value as ImageConversionFormat),
                    )
                  }
                >
                  <SelectTrigger controlSize="sm" aria-label={copy.format}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {imageConversionFormats.map((format) => (
                      <SelectItem key={format} value={format}>
                        {copy.formats[format]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </label>
              <label className="grid gap-1 text-xs font-semibold">
                {copy.quality}
                <Input
                  controlSize="sm"
                  type="number"
                  aria-label={copy.quality}
                  min={1}
                  max={100}
                  disabled={outputFormat === "png"}
                  value={quality}
                  onChange={(event) =>
                    invalidate(() => setQuality(event.target.value))
                  }
                />
                <span className="text-muted-foreground font-normal">
                  {copy.qualityHint}
                </span>
              </label>
            </div>
          ) : (
            <p className="text-muted-foreground text-sm">{copy.empty}</p>
          )}
          <div className="flex flex-wrap gap-2">
            {running ? (
              <Button variant="destructive" onClick={cancel}>
                <Square />
                {copy.cancel}
              </Button>
            ) : (
              <Button disabled={!file} onClick={() => void convert()}>
                <Play />
                {copy.convert}
              </Button>
            )}
            <Button variant="ghost" disabled={!file && !result} onClick={clear}>
              <Trash2 />
              {copy.clear}
            </Button>
          </div>
          <p className="flex items-start gap-2 text-xs text-emerald-700 dark:text-emerald-300">
            <ShieldCheck className="mt-0.5 size-4 shrink-0" />
            {copy.privacy}
          </p>
          {error ? (
            <p role="alert" className="text-destructive text-sm">
              {error}
            </p>
          ) : null}
        </CardContent>
      </Card>

      <Card aria-live="polite">
        <CardHeader>
          <CardTitle>{copy.outputTitle}</CardTitle>
          <CardDescription>{copy.outputDescription}</CardDescription>
        </CardHeader>
        <CardContent>
          {!result || !resultUrl ? (
            <div className="text-muted-foreground flex min-h-72 flex-col items-center justify-center gap-2 text-center text-sm">
              <FileImage className="size-8" />
              {copy.noResult}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                <Badge variant="local">
                  {result.width} × {result.height}
                </Badge>
                <Badge variant="outline">
                  {result.sourceMimeType} → {result.outputMimeType}
                </Badge>
                <Badge variant="outline">
                  {number.format(result.outputBytes)} bytes
                </Badge>
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={resultUrl}
                alt={copy.outputTitle}
                className="bg-checkerboard max-h-[32rem] w-full rounded-md border object-contain"
              />
              <Button
                variant="outline"
                onClick={() => {
                  downloadBlob(result.blob, result.fileName);
                  toast.success(copy.downloaded);
                }}
              >
                <Download />
                {copy.download}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
