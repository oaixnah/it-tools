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
  imageOutputFormats,
  maximumRasterImageDimension,
  maximumRasterImageInputBytes,
  type ImageCropResult,
  type ImageCropWorkerRequest,
  type ImageOutputFormat,
  type ImageRotation,
} from "@/lib/tools/image-transformation/types";
import type { ToolError, ToolExecutor } from "@/lib/tools/types";
import { imageCropWorkerExecutor } from "../image-transformation-worker-executor";

const rotations: ImageRotation[] = [0, 90, 180, 270];

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    choose: zh ? "选择图片" : "Choose image",
    replace: zh ? "更换图片" : "Replace image",
    run: zh ? "裁剪并旋转" : "Crop and rotate",
    cancel: zh ? "取消" : "Cancel",
    clear: zh ? "清空" : "Clear",
    download: zh ? "下载裁剪图片" : "Download cropped image",
    downloaded: zh ? "已开始下载" : "Download started",
    inputTitle: zh ? "原始图片" : "Source image",
    inputDescription: zh
      ? "裁剪坐标使用应用图片方向后的源像素；单文件不超过 25 MiB。"
      : "Crop coordinates use source pixels after image orientation is applied. Files are limited to 25 MiB.",
    outputTitle: zh ? "裁剪结果" : "Cropped result",
    outputDescription: zh
      ? "先裁剪，再顺时针旋转；固定文件名不保留源名称或元数据。"
      : "The image is cropped first, then rotated clockwise. Fixed names preserve no source name or metadata.",
    x: zh ? "裁剪 X" : "Crop X",
    y: zh ? "裁剪 Y" : "Crop Y",
    width: zh ? "裁剪宽度" : "Crop width",
    height: zh ? "裁剪高度" : "Crop height",
    rotation: zh ? "顺时针旋转" : "Clockwise rotation",
    format: zh ? "输出格式" : "Output format",
    quality: zh ? "JPEG / WebP 质量" : "JPEG / WebP quality",
    qualityHint: zh ? "1–100；PNG 会忽略此设置。" : "1–100; ignored for PNG.",
    empty: zh
      ? "选择图片后设置裁剪框。"
      : "Choose an image to set the crop rectangle.",
    noResult: zh
      ? "运行裁剪后在此预览结果。"
      : "Run cropping to preview the result here.",
    privacy: zh
      ? "图片仅在此浏览器的可取消 Worker 中处理，不上传、不记录，也不写入草稿、预设或历史。"
      : "The image is processed only in a cancellable browser Worker. It is never uploaded, logged, or written to drafts, presets, or history.",
    fileTooLarge: zh
      ? "图片不能超过 25 MiB。"
      : "The image must not exceed 25 MiB.",
    formats: {
      source: zh ? "保持源格式" : "Keep source format",
      png: "PNG",
      jpeg: "JPEG",
      webp: "WebP",
    } satisfies Record<ImageOutputFormat, string>,
  };
}

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  if (error.path === "timeout") return "图片处理超过 30 秒安全时限。";
  if (["x", "y", "width", "height"].includes(error.path ?? ""))
    return "裁剪坐标和尺寸必须是有效整数，且裁剪框必须完全位于源图片内。";
  if (error.path === "rotation") return "请选择 0°、90°、180° 或 270°。";
  if (error.path === "quality") return "质量必须为 1–100 的整数。";
  if (error.path === "outputFormat") return "当前浏览器无法生成所选格式。";
  if (error.path === "output") return "裁剪结果超过 25 MiB。";
  if (error.path === "file")
    return "请选择有效且在资源上限内的 PNG、JPEG 或 WebP 图片。";
  return "当前浏览器无法完成裁剪和旋转。";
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

export function ImageCropRotate({
  locale,
  executor = imageCropWorkerExecutor,
}: {
  locale: Locale;
  executor?: ToolExecutor<ImageCropWorkerRequest, ImageCropResult>;
}) {
  const copy = copyFor(locale);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const controllerRef = React.useRef<AbortController | null>(null);
  const [file, setFile] = React.useState<File | null>(null);
  const [x, setX] = React.useState("0");
  const [y, setY] = React.useState("0");
  const [width, setWidth] = React.useState("800");
  const [height, setHeight] = React.useState("600");
  const [rotation, setRotation] = React.useState<ImageRotation>(0);
  const [outputFormat, setOutputFormat] =
    React.useState<ImageOutputFormat>("source");
  const [quality, setQuality] = React.useState("85");
  const [result, setResult] = React.useState<ImageCropResult | null>(null);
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

  async function run() {
    if (!file) return;
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setRunning(true);
    setError(null);
    const next = await executor.execute(
      {
        task: "crop",
        file,
        options: {
          x: Number(x),
          y: Number(y),
          width: Number(width),
          height: Number(height),
          rotation,
          outputFormat,
          quality: Number(quality),
        },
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

  const numberInput = (
    label: string,
    value: string,
    minimum: number,
    update: (value: string) => void,
  ) => (
    <label className="grid gap-1 text-xs font-semibold">
      {label}
      <Input
        controlSize="sm"
        type="number"
        aria-label={label}
        min={minimum}
        max={maximumRasterImageDimension}
        value={value}
        onChange={(event) => invalidate(() => update(event.target.value))}
      />
    </label>
  );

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
              <div className="grid gap-3 sm:grid-cols-2">
                {numberInput(copy.x, x, 0, setX)}
                {numberInput(copy.y, y, 0, setY)}
                {numberInput(copy.width, width, 1, setWidth)}
                {numberInput(copy.height, height, 1, setHeight)}
                <label className="grid gap-1 text-xs font-semibold">
                  {copy.rotation}
                  <Select
                    value={String(rotation)}
                    onValueChange={(value) =>
                      invalidate(() =>
                        setRotation(Number(value) as ImageRotation),
                      )
                    }
                  >
                    <SelectTrigger controlSize="sm" aria-label={copy.rotation}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {rotations.map((value) => (
                        <SelectItem key={value} value={String(value)}>
                          {value}°
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </label>
                <label className="grid gap-1 text-xs font-semibold">
                  {copy.format}
                  <Select
                    value={outputFormat}
                    onValueChange={(value) =>
                      invalidate(() =>
                        setOutputFormat(value as ImageOutputFormat),
                      )
                    }
                  >
                    <SelectTrigger controlSize="sm" aria-label={copy.format}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {imageOutputFormats.map((format) => (
                        <SelectItem key={format} value={format}>
                          {copy.formats[format]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </label>
                <label className="grid gap-1 text-xs font-semibold sm:col-span-2">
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
              <Button disabled={!file} onClick={() => void run()}>
                <Play />
                {copy.run}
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
                  {result.outputWidth} × {result.outputHeight}
                </Badge>
                <Badge variant="outline">{result.rotation}°</Badge>
                <Badge variant="outline">{result.outputMimeType}</Badge>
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
