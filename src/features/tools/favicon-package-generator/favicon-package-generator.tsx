"use client";

import {
  Archive,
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
import type { Locale } from "@/lib/i18n/config";
import {
  maximumRasterImageInputBytes,
  type FaviconPackageResult,
  type FaviconPackageWorkerRequest,
} from "@/lib/tools/image-transformation/types";
import type { ToolError, ToolExecutor } from "@/lib/tools/types";
import { faviconPackageWorkerExecutor } from "../image-transformation-worker-executor";
import {
  downloadImageBlob,
  useImageObjectUrl,
} from "../image-workbench-shared";

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    choose: zh ? "选择图片" : "Choose image",
    replace: zh ? "更换图片" : "Replace image",
    generate: zh ? "生成 Favicon 包" : "Generate favicon package",
    cancel: zh ? "取消" : "Cancel",
    clear: zh ? "清空" : "Clear",
    download: zh ? "下载 Favicon ZIP" : "Download favicon ZIP",
    downloaded: zh ? "已开始下载" : "Download started",
    inputTitle: zh ? "源图标" : "Source icon",
    inputDescription: zh
      ? "支持 PNG、JPEG 和 WebP；单文件不超过 25 MiB。非正方形图片会等比居中并保留透明边距。"
      : "Supports PNG, JPEG, and WebP files up to 25 MiB. Non-square images are centered proportionally with transparent padding.",
    outputTitle: zh ? "Favicon 包" : "Favicon package",
    outputDescription: zh
      ? "固定 ZIP 包含多尺寸 PNG 压缩 ICO、16/32 PNG 和 180 Apple Touch 图标。"
      : "The fixed ZIP contains a PNG-compressed multi-size ICO, 16/32 PNGs, and a 180px Apple Touch icon.",
    empty: zh
      ? "选择图片后生成图标包。"
      : "Choose an image to generate the icon package.",
    noResult: zh
      ? "生成后在这里预览 180px 图标和文件清单。"
      : "Generate to preview the 180px icon and file list here.",
    privacy: zh
      ? "图片只在此浏览器的可取消 Worker 中处理，不上传、不记录，也不写入草稿、预设、历史或工作区。"
      : "The image is processed only in a cancellable browser Worker. It is never uploaded, logged, or written to drafts, presets, history, or the workspace.",
    fileTooLarge: zh
      ? "图片不能超过 25 MiB。"
      : "The image must not exceed 25 MiB.",
    files: zh ? "包内文件" : "Package files",
    icoSizes: zh ? "包含 16、32、48px" : "Contains 16, 32, and 48px",
  };
}

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  if (error.code === "CANCELLED") return "Favicon 生成已取消。";
  if (error.path === "timeout") return "Favicon 生成超过 30 秒安全时限。";
  if (error.path === "output") return "Favicon ZIP 超过 32 MiB 输出上限。";
  if (error.path === "file")
    return "请选择有效且在资源上限内的 PNG、JPEG 或 WebP 图片。";
  return "当前浏览器无法生成 Favicon 包。";
}

export function FaviconPackageGenerator({
  locale,
  executor = faviconPackageWorkerExecutor,
}: {
  locale: Locale;
  executor?: ToolExecutor<FaviconPackageWorkerRequest, FaviconPackageResult>;
}) {
  const copy = copyFor(locale);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const controllerRef = React.useRef<AbortController | null>(null);
  const [file, setFile] = React.useState<File | null>(null);
  const [result, setResult] = React.useState<FaviconPackageResult | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [running, setRunning] = React.useState(false);
  const sourceUrl = useImageObjectUrl(file);
  const previewUrl = useImageObjectUrl(result?.previewBlob ?? null);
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

  async function generate() {
    if (!file) return;
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setRunning(true);
    setError(null);
    const next = await executor.execute(
      { task: "favicon-package", file },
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
                // Blob URLs are local and revoked whenever the file changes.
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={sourceUrl}
                  alt={copy.inputTitle}
                  className="bg-checkerboard max-h-72 w-full rounded-md border object-contain"
                />
              ) : null}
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
              <Button disabled={!file} onClick={() => void generate()}>
                <Play />
                {copy.generate}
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
          {!result || !previewUrl ? (
            <div className="text-muted-foreground flex min-h-72 flex-col items-center justify-center gap-2 text-center text-sm">
              <FileImage className="size-8" />
              {copy.noResult}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                <Badge variant="local">
                  {result.sourceWidth} × {result.sourceHeight}
                </Badge>
                <Badge variant="outline">{result.sourceMimeType}</Badge>
                <Badge variant="outline">
                  {number.format(result.outputBytes)} bytes ZIP
                </Badge>
              </div>
              {/* Blob URLs are local and revoked whenever the result changes. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewUrl}
                alt={copy.outputTitle}
                className="bg-checkerboard mx-auto size-48 rounded-md border object-contain"
              />
              <div>
                <h2 className="mb-2 flex items-center gap-2 text-xs font-semibold">
                  <Archive className="size-4" />
                  {copy.files}
                </h2>
                <ul className="divide-y rounded-md border text-xs">
                  {result.entries.map((entry) => (
                    <li
                      key={entry.fileName}
                      className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"
                    >
                      <code>{entry.fileName}</code>
                      <span className="text-muted-foreground">
                        {entry.format === "ICO"
                          ? copy.icoSizes
                          : `${entry.width} × ${entry.height}`}
                        {" · "}
                        {number.format(entry.bytes)} bytes
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
              <Button
                variant="outline"
                onClick={() => {
                  downloadImageBlob(result.blob, result.fileName);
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
