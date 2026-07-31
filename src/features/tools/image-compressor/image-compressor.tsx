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
import type { Locale } from "@/lib/i18n/config";
import {
  maximumRasterImageInputBytes,
  type ImageCompressionResult,
  type ImageCompressionWorkerRequest,
} from "@/lib/tools/image-transformation/types";
import type { ToolError, ToolExecutor } from "@/lib/tools/types";
import { imageCompressionWorkerExecutor } from "../image-transformation-worker-executor";

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    choose: zh ? "选择图片" : "Choose image",
    replace: zh ? "更换图片" : "Replace image",
    compress: zh ? "压缩图片" : "Compress image",
    cancel: zh ? "取消" : "Cancel",
    clear: zh ? "清空" : "Clear",
    download: zh ? "下载压缩图片" : "Download compressed image",
    downloaded: zh ? "已开始下载" : "Download started",
    inputTitle: zh ? "原始图片" : "Source image",
    inputDescription: zh
      ? "支持 PNG、JPEG 和 WebP；保留源尺寸与格式，单文件不超过 25 MiB。"
      : "Supports PNG, JPEG, and WebP up to 25 MiB while preserving source dimensions and format.",
    outputTitle: zh ? "压缩结果" : "Compressed result",
    outputDescription: zh
      ? "结果以实测字节为准；PNG 原生无损重新编码不保证体积变小。"
      : "Results use measured bytes. Native lossless PNG re-encoding is not guaranteed to reduce size.",
    quality: zh ? "JPEG / WebP 质量" : "JPEG / WebP quality",
    qualityHint: zh ? "1–100；PNG 会忽略此设置。" : "1–100; ignored for PNG.",
    empty: zh
      ? "选择图片后配置压缩。"
      : "Choose an image to configure compression.",
    noResult: zh
      ? "运行压缩后在此预览实测结果。"
      : "Run compression to preview the measured result here.",
    privacy: zh
      ? "图片仅在此浏览器的可取消 Worker 中处理，不上传、不记录，也不写入草稿、预设或历史。"
      : "The image is processed only in a cancellable browser Worker. It is never uploaded, logged, or written to drafts, presets, or history.",
    fileTooLarge: zh
      ? "图片不能超过 25 MiB。"
      : "The image must not exceed 25 MiB.",
    inputBytes: zh ? "输入" : "Input",
    outputBytes: zh ? "输出" : "Output",
    saved: zh ? "减少" : "Reduced",
    increased: zh ? "增加" : "Increased",
    unchanged: zh ? "大小未变" : "Size unchanged",
  };
}

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  if (error.code === "CANCELLED") return "图片压缩已取消。";
  if (error.path === "timeout") return "图片压缩超过 30 秒安全时限。";
  if (error.path === "quality") return "质量必须为 1–100 的整数。";
  if (error.path === "output")
    return "浏览器无法保留源格式，或结果超过 25 MiB。";
  if (error.path === "file")
    return "请选择有效且在资源上限内的 PNG、JPEG 或 WebP 图片。";
  return "当前浏览器无法完成图片压缩。";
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

export function ImageCompressor({
  locale,
  executor = imageCompressionWorkerExecutor,
}: {
  locale: Locale;
  executor?: ToolExecutor<
    ImageCompressionWorkerRequest,
    ImageCompressionResult
  >;
}) {
  const copy = copyFor(locale);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const controllerRef = React.useRef<AbortController | null>(null);
  const [file, setFile] = React.useState<File | null>(null);
  const [quality, setQuality] = React.useState("80");
  const [result, setResult] = React.useState<ImageCompressionResult | null>(
    null,
  );
  const [error, setError] = React.useState<string | null>(null);
  const [running, setRunning] = React.useState(false);
  const sourceUrl = useObjectUrl(file);
  const resultUrl = useObjectUrl(result?.blob ?? null);
  const number = new Intl.NumberFormat(locale === "zh" ? "zh-CN" : "en");

  React.useEffect(() => () => controllerRef.current?.abort(), []);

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

  async function compress() {
    if (!file) return;
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setRunning(true);
    setError(null);
    const next = await executor.execute(
      {
        task: "compress",
        file,
        options: { quality: Number(quality) },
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

  const change = result
    ? result.sizeChangeBytes < 0
      ? `${copy.saved} ${number.format(-result.sizeChangeBytes)} bytes (${number.format(-result.sizeChangePercent)}%)`
      : result.sizeChangeBytes > 0
        ? `${copy.increased} ${number.format(result.sizeChangeBytes)} bytes (+${number.format(result.sizeChangePercent)}%)`
        : copy.unchanged
    : null;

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
                // Blob URLs are local and are revoked whenever the file changes.
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={sourceUrl}
                  alt={copy.inputTitle}
                  className="bg-checkerboard max-h-72 w-full rounded-md border object-contain"
                />
              ) : null}
              <label className="grid gap-1 text-xs font-semibold">
                {copy.quality}
                <Input
                  controlSize="sm"
                  type="number"
                  aria-label={copy.quality}
                  min={1}
                  max={100}
                  value={quality}
                  onChange={(event) => {
                    setQuality(event.target.value);
                    setResult(null);
                    setError(null);
                  }}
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
              <Button disabled={!file} onClick={() => void compress()}>
                <Play />
                {copy.compress}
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
                <Badge variant="outline">{result.mimeType}</Badge>
                <Badge variant="outline">
                  {copy.inputBytes}: {number.format(result.inputBytes)} bytes
                </Badge>
                <Badge variant="outline">
                  {copy.outputBytes}: {number.format(result.outputBytes)} bytes
                </Badge>
                <Badge
                  variant={result.sizeChangeBytes <= 0 ? "local" : "outline"}
                >
                  {change}
                </Badge>
              </div>
              {/* Blob URLs are local and are revoked whenever the result changes. */}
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
