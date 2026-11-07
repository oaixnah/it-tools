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
import { Input } from "@/components/ui/input";
import type { Locale } from "@/lib/i18n/config";
import {
  maximumRasterImageInputBytes,
  type PwaIconPackageResult,
  type PwaIconPackageWorkerRequest,
} from "@/lib/tools/image-transformation/types";
import type { ToolError, ToolExecutor } from "@/lib/tools/types";
import { pwaIconPackageWorkerExecutor } from "../image-transformation-worker-executor";
import {
  downloadImageBlob,
  useImageObjectUrl,
} from "../image-workbench-shared";

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    choose: zh ? "选择图片" : "Choose image",
    replace: zh ? "更换图片" : "Replace image",
    generate: zh ? "生成 PWA 图标包" : "Generate PWA icon package",
    cancel: zh ? "取消" : "Cancel",
    clear: zh ? "清空" : "Clear",
    download: zh ? "下载 PWA 图标 ZIP" : "Download PWA icon ZIP",
    downloaded: zh ? "已开始下载" : "Download started",
    inputTitle: zh ? "源应用图标" : "Source app icon",
    inputDescription: zh
      ? "支持 PNG、JPEG 和 WebP；单文件不超过 25 MiB。any 图标等比居中并保留透明边距。"
      : "Supports PNG, JPEG, and WebP files up to 25 MiB. Any-purpose icons are centered proportionally with transparent padding.",
    background: zh ? "Maskable 背景颜色" : "Maskable background color",
    backgroundHelp: zh
      ? "必须为六位不透明 HEX；背景填满画布。"
      : "Use an opaque six-digit HEX color; it fills the canvas.",
    outputTitle: zh ? "PWA 图标包" : "PWA icon package",
    outputDescription: zh
      ? "固定 ZIP 对应 Manifest 生成器的 192/512 any 与 512 maskable 路径。"
      : "The fixed ZIP matches the Manifest Generator's 192/512 any and 512 maskable paths.",
    empty: zh
      ? "选择图片后生成 PWA 图标包。"
      : "Choose an image to generate the PWA icon package.",
    noResult: zh
      ? "生成后在这里预览 maskable 图标和文件清单。"
      : "Generate to preview the maskable icon and file list here.",
    privacy: zh
      ? "图片只在此浏览器的可取消 Worker 中处理，不上传、不记录，也不写入草稿、预设、历史或工作区。"
      : "The image is processed only in a cancellable browser Worker. It is never uploaded, logged, or written to drafts, presets, history, or the workspace.",
    fileTooLarge: zh
      ? "图片不能超过 25 MiB。"
      : "The image must not exceed 25 MiB.",
    files: zh ? "包内文件" : "Package files",
    safeZone: zh ? "80% 中心安全圆" : "80% centered safe circle",
    artworkBox: zh ? "图形边界" : "Artwork box",
    purposes: {
      any: zh ? "any 用途" : "any purpose",
      maskable: zh ? "maskable 用途" : "maskable purpose",
    },
  };
}

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  if (error.code === "CANCELLED") return "PWA 图标生成已取消。";
  if (error.path === "timeout") return "PWA 图标生成超过 30 秒安全时限。";
  if (error.path === "backgroundColor")
    return "Maskable 背景必须是六位不透明 HEX 颜色。";
  if (error.path === "output") return "PWA 图标 ZIP 超过 32 MiB 输出上限。";
  if (error.path === "file")
    return "请选择有效且在资源上限内的 PNG、JPEG 或 WebP 图片。";
  return "当前浏览器无法生成 PWA 图标包。";
}

export function PwaIconPackageGenerator({
  locale,
  executor = pwaIconPackageWorkerExecutor,
}: {
  locale: Locale;
  executor?: ToolExecutor<PwaIconPackageWorkerRequest, PwaIconPackageResult>;
}) {
  const copy = copyFor(locale);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const controllerRef = React.useRef<AbortController | null>(null);
  const [file, setFile] = React.useState<File | null>(null);
  const [backgroundColor, setBackgroundColor] = React.useState("#2563EB");
  const [result, setResult] = React.useState<PwaIconPackageResult | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [running, setRunning] = React.useState(false);
  const sourceUrl = useImageObjectUrl(file);
  const previewUrl = useImageObjectUrl(result?.previewBlob ?? null);
  const number = new Intl.NumberFormat(locale === "zh" ? "zh-CN" : "en");

  React.useEffect(() => () => controllerRef.current?.abort(), []);

  function invalidate() {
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
    invalidate();
  }

  async function generate() {
    if (!file) return;
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setRunning(true);
    setError(null);
    const next = await executor.execute(
      {
        task: "pwa-icon-package",
        file,
        options: { backgroundColor },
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
          <label className="grid gap-1 text-xs font-semibold">
            {copy.background}
            <Input
              controlSize="sm"
              aria-label={copy.background}
              value={backgroundColor}
              onChange={(event) => {
                setBackgroundColor(event.target.value);
                invalidate();
              }}
              spellCheck={false}
            />
            <span className="text-muted-foreground font-normal">
              {copy.backgroundHelp}
            </span>
          </label>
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
                <Badge variant="outline">{result.backgroundColor}</Badge>
                <Badge variant="outline">
                  {number.format(result.outputBytes)} bytes ZIP
                </Badge>
              </div>
              <div className="relative mx-auto size-64 max-w-full">
                {/* Blob URLs are local and revoked whenever the result changes. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewUrl}
                  alt={copy.outputTitle}
                  className="size-full rounded-md border object-contain"
                />
                <div
                  data-testid="maskable-safe-zone"
                  className="pointer-events-none absolute inset-[10%] rounded-full border-2 border-dashed border-white/85 shadow-[0_0_0_1px_rgba(0,0,0,0.45)]"
                  title={copy.safeZone}
                />
              </div>
              <p className="text-muted-foreground text-center text-xs">
                {copy.safeZone}: {result.maskableSafeZoneDiameter}px ·{" "}
                {copy.artworkBox}: {result.maskableArtworkBox}px
              </p>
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
                        {entry.width} × {entry.height} ·{" "}
                        {copy.purposes[entry.purpose]} ·{" "}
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
