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
  X,
} from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import {
  useToolFileInput,
  useToolFileOutput,
} from "@/components/layout/tool-workspace-provider";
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
import { createInMemoryFileBatch } from "@/lib/tools/file-batch/queue";
import type {
  FileBatchQueue,
  FileBatchSnapshot,
} from "@/lib/tools/file-batch/types";
import {
  imageOutputFormats,
  maximumRasterImageBatchInputBytes,
  maximumRasterImageBatchItems,
  maximumRasterImageBatchOutputBytes,
  maximumRasterImageDimension,
  maximumRasterImageInputBytes,
  maximumRasterImageOutputBytes,
  rasterImageBatchConcurrency,
  rasterImageMimeTypes,
  type ImageCropBatchArchiveResult,
  type ImageCropBatchArchiveWorkerRequest,
  type ImageCropResult,
  type ImageCropWorkerRequest,
  type ImageOutputFormat,
  type ImageRotation,
  type RasterImageMimeType,
} from "@/lib/tools/image-transformation/types";
import type { ToolError, ToolExecutor } from "@/lib/tools/types";
import {
  imageCropBatchArchiveWorkerExecutor,
  imageCropWorkerExecutor,
} from "../image-transformation-worker-executor";
import {
  downloadImageBlob,
  useImageObjectUrl,
} from "../image-workbench-shared";

const rotations: ImageRotation[] = [0, 90, 180, 270];

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    choose: zh ? "选择图片" : "Choose image",
    chooseButton: zh ? "选择一张或多张图片" : "Choose one or more images",
    replace: zh ? "更换所选图片" : "Replace selected images",
    run: zh ? "裁剪并旋转" : "Crop and rotate",
    runMany: (count: number) =>
      zh ? `裁剪并旋转 ${count} 张图片` : `Crop and rotate ${count} images`,
    cancelAll: zh ? "全部取消" : "Cancel all",
    cancel: zh ? "取消" : "Cancel",
    cancelItem: (name: string) => (zh ? `取消 ${name}` : `Cancel ${name}`),
    clear: zh ? "清空" : "Clear",
    remove: (name: string) => (zh ? `移除 ${name}` : `Remove ${name}`),
    download: zh ? "下载裁剪图片" : "Download cropped image",
    downloadItem: (name: string) =>
      zh ? `下载 ${name} 的结果` : `Download result for ${name}`,
    release: (name: string) =>
      zh ? `释放 ${name} 的结果` : `Release result for ${name}`,
    releaseAction: zh ? "释放结果" : "Release result",
    downloadAll: (count: number) =>
      zh
        ? `下载 ${count} 个成功结果（ZIP）`
        : `Download ${count} successful results (ZIP)`,
    packaging: zh ? "正在创建 ZIP…" : "Creating ZIP…",
    downloaded: zh ? "已开始下载" : "Download started",
    inputTitle: zh ? "原始图片" : "Source images",
    inputDescription: zh
      ? "支持 PNG、JPEG 和 WebP；最多 100 张，单张 25 MiB、总计 100 MiB，同一裁剪框与旋转参数应用于整批。"
      : "Supports up to 100 PNG, JPEG, or WebP images, 25 MiB each and 100 MiB total, with one crop and rotation applied to the batch.",
    outputTitle: zh ? "裁剪队列" : "Crop queue",
    singleResultAlt: zh ? "裁剪结果" : "Cropped result",
    outputDescription: zh
      ? "并发处理 2 张；裁剪框超出某张源图时仅该项失败，其他结果仍可下载。"
      : "Processes two images concurrently. A crop outside one source image fails only that item, while other results remain downloadable.",
    x: zh ? "裁剪 X" : "Crop X",
    y: zh ? "裁剪 Y" : "Crop Y",
    width: zh ? "裁剪宽度" : "Crop width",
    height: zh ? "裁剪高度" : "Crop height",
    rotation: zh ? "顺时针旋转" : "Clockwise rotation",
    format: zh ? "输出格式" : "Output format",
    quality: zh ? "JPEG / WebP 质量" : "JPEG / WebP quality",
    qualityHint: zh ? "1–100；PNG 会忽略此设置。" : "1–100; ignored for PNG.",
    empty: zh
      ? "选择一张图片可使用原有预览流程；选择多张即可批量处理。"
      : "Choose one image for the familiar preview flow, or select multiple images for batch processing.",
    noResult: zh
      ? "运行裁剪后在此查看逐项进度和结果。"
      : "Run cropping to see per-item progress and results here.",
    privacy: zh
      ? "图片仅在此浏览器的可取消 Worker 中处理，不上传、不记录，也不写入草稿、预设、历史或本地存储。"
      : "Images are processed only in cancellable browser Workers. They are never uploaded, logged, or written to drafts, presets, history, or local storage.",
    fileTooLarge: zh
      ? "每张图片不能超过 25 MiB。"
      : "Each image must not exceed 25 MiB.",
    batchTooLarge: zh
      ? "所选图片总计不能超过 100 MiB。"
      : "Selected images must not exceed 100 MiB in total.",
    tooMany: zh ? "一次最多选择 100 张图片。" : "Select at most 100 images.",
    invalidCrop: zh
      ? `X、Y 必须为 0–${maximumRasterImageDimension} 的整数，宽度和高度必须为 1–${maximumRasterImageDimension} 的整数。`
      : `X and Y must be integers from 0 to ${maximumRasterImageDimension}; width and height must be integers from 1 to ${maximumRasterImageDimension}.`,
    invalidQuality: zh
      ? "质量必须为 1–100 的整数。"
      : "Quality must be an integer from 1 to 100.",
    archiveFailed: zh
      ? "无法创建批量 ZIP，请释放部分结果后重试。"
      : "The batch ZIP could not be created. Release some results and try again.",
    selected: (count: number, bytes: string) =>
      zh
        ? `已选 ${count} 张，共 ${bytes} 字节`
        : `${count} selected · ${bytes} bytes`,
    concurrency: (count: number) =>
      zh ? `并发 ${count}` : `${count} concurrent`,
    queueSummary: (succeeded: number, failed: number, cancelled: number) =>
      zh
        ? `${succeeded} 成功 · ${failed} 失败 · ${cancelled} 已取消`
        : `${succeeded} succeeded · ${failed} failed · ${cancelled} cancelled`,
    progress: zh ? "整体进度" : "Overall progress",
    sourceSize: zh ? "原始尺寸" : "Source size",
    cropSize: zh ? "裁剪框" : "Crop",
    outputSize: zh ? "输出尺寸" : "Output size",
    outputBytes: zh ? "输出" : "Output",
    released: zh ? "结果已释放" : "Result released",
    formats: {
      source: zh ? "保持源格式" : "Keep source format",
      png: "PNG",
      jpeg: "JPEG",
      webp: "WebP",
    } satisfies Record<ImageOutputFormat, string>,
    statuses: {
      queued: zh ? "排队中" : "Queued",
      running: zh ? "处理中" : "Running",
      succeeded: zh ? "成功" : "Succeeded",
      failed: zh ? "失败" : "Failed",
      cancelled: zh ? "已取消" : "Cancelled",
    },
  };
}

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  if (error.code === "CANCELLED") return "图片裁剪已取消。";
  if (error.path === "timeout") return "图片处理超过 30 秒安全时限。";
  if (["x", "y", "width", "height"].includes(error.path ?? ""))
    return "裁剪坐标和尺寸必须是有效整数，且裁剪框必须完全位于源图片内。";
  if (error.path === "rotation") return "请选择 0°、90°、180° 或 270°。";
  if (error.path === "quality") return "质量必须为 1–100 的整数。";
  if (error.path === "outputFormat") return "当前浏览器无法生成所选格式。";
  if (error.path === "output" || error.path === "output.blob")
    return "裁剪结果超过 25 MiB。";
  if (error.path === "file")
    return "请选择有效且在资源上限内的 PNG、JPEG 或 WebP 图片。";
  return "当前浏览器无法完成裁剪和旋转。";
}

function numberedOutputName(fileName: string, ordinal: number) {
  const dot = fileName.lastIndexOf(".");
  const suffix = `-${String(ordinal).padStart(3, "0")}`;
  return dot > 0
    ? `${fileName.slice(0, dot)}${suffix}${fileName.slice(dot)}`
    : `${fileName}${suffix}`;
}

export function ImageCropRotate({
  locale,
  executor = imageCropWorkerExecutor,
  archiveExecutor = imageCropBatchArchiveWorkerExecutor,
}: {
  locale: Locale;
  executor?: ToolExecutor<ImageCropWorkerRequest, ImageCropResult>;
  archiveExecutor?: ToolExecutor<
    ImageCropBatchArchiveWorkerRequest,
    ImageCropBatchArchiveResult
  >;
}) {
  const copy = copyFor(locale);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const batchRef = React.useRef<FileBatchQueue | null>(null);
  const unsubscribeRef = React.useRef<(() => void) | null>(null);
  const archiveControllerRef = React.useRef<AbortController | null>(null);
  const detailsRef = React.useRef(new Map<File, ImageCropResult>());
  const [files, setFiles] = React.useState<File[]>([]);
  const [x, setX] = React.useState("0");
  const [y, setY] = React.useState("0");
  const [width, setWidth] = React.useState("800");
  const [height, setHeight] = React.useState("600");
  const [rotation, setRotation] = React.useState<ImageRotation>(0);
  const [outputFormat, setOutputFormat] =
    React.useState<ImageOutputFormat>("source");
  const [quality, setQuality] = React.useState("85");
  const [snapshot, setSnapshot] = React.useState<FileBatchSnapshot | null>(
    null,
  );
  const [error, setError] = React.useState<string | null>(null);
  const [packaging, setPackaging] = React.useState(false);
  const sourceUrl = useImageObjectUrl(files.length === 1 ? files[0]! : null);
  const singleOutput =
    snapshot?.items.length === 1 ? snapshot.items[0]?.output : null;
  const singleResultUrl = useImageObjectUrl(singleOutput?.blob ?? null);
  const number = new Intl.NumberFormat(locale === "zh" ? "zh-CN" : "en");
  const running = snapshot?.status === "running";

  function disposeBatch() {
    unsubscribeRef.current?.();
    unsubscribeRef.current = null;
    batchRef.current?.dispose();
    batchRef.current = null;
    archiveControllerRef.current?.abort();
    archiveControllerRef.current = null;
    detailsRef.current.clear();
  }

  React.useEffect(
    () => () => {
      unsubscribeRef.current?.();
      batchRef.current?.dispose();
      archiveControllerRef.current?.abort();
    },
    [],
  );

  function resetBatchState() {
    disposeBatch();
    setSnapshot(null);
    setPackaging(false);
    setError(null);
  }

  function selectFiles(next: readonly File[]) {
    resetBatchState();
    if (next.length > maximumRasterImageBatchItems) {
      setFiles([]);
      setError(copy.tooMany);
      return;
    }
    if (next.some((file) => file.size > maximumRasterImageInputBytes)) {
      setFiles([]);
      setError(copy.fileTooLarge);
      return;
    }
    const totalBytes = next.reduce((total, file) => total + file.size, 0);
    if (totalBytes > maximumRasterImageBatchInputBytes) {
      setFiles([]);
      setError(copy.batchTooLarge);
      return;
    }
    setFiles([...next]);
  }

  useToolFileInput(files[0] ?? null, (next) => selectFiles(next ? [next] : []));
  useToolFileOutput(
    snapshot?.items.length === 1 && singleOutput
      ? {
          blob: singleOutput.blob,
          fileName: singleOutput.fileName,
          mediaType: singleOutput.mediaType,
        }
      : null,
  );

  function chooseFiles(event: React.ChangeEvent<HTMLInputElement>) {
    const next = Array.from(event.target.files ?? []);
    event.target.value = "";
    selectFiles(next);
  }

  function removeFile(index: number) {
    selectFiles(files.filter((_, candidate) => candidate !== index));
  }

  function changeOption(change: () => void) {
    resetBatchState();
    change();
  }

  function run() {
    if (!files.length) return;
    const numericX = Number(x);
    const numericY = Number(y);
    const numericWidth = Number(width);
    const numericHeight = Number(height);
    const numericQuality = Number(quality);
    if (
      !Number.isInteger(numericX) ||
      numericX < 0 ||
      numericX > maximumRasterImageDimension ||
      !Number.isInteger(numericY) ||
      numericY < 0 ||
      numericY > maximumRasterImageDimension ||
      !Number.isInteger(numericWidth) ||
      numericWidth < 1 ||
      numericWidth > maximumRasterImageDimension ||
      !Number.isInteger(numericHeight) ||
      numericHeight < 1 ||
      numericHeight > maximumRasterImageDimension
    ) {
      setError(copy.invalidCrop);
      return;
    }
    if (
      !Number.isInteger(numericQuality) ||
      numericQuality < 1 ||
      numericQuality > 100
    ) {
      setError(copy.invalidQuality);
      return;
    }
    resetBatchState();
    const batch = createInMemoryFileBatch(
      files,
      async (file, context) => {
        const next = await executor.execute(
          {
            task: "crop",
            file,
            options: {
              x: numericX,
              y: numericY,
              width: numericWidth,
              height: numericHeight,
              rotation,
              outputFormat,
              quality: numericQuality,
            },
          },
          { signal: context.signal, onProgress: context.reportProgress },
        );
        if (!next.ok) return next;
        detailsRef.current.set(file, next.value);
        return {
          ok: true,
          value: {
            blob: next.value.blob,
            fileName: next.value.fileName,
            mediaType: next.value.outputMimeType,
          },
        };
      },
      {
        concurrency: rasterImageBatchConcurrency,
        limits: {
          maximumItems: maximumRasterImageBatchItems,
          maximumInputBytesPerItem: maximumRasterImageInputBytes,
          maximumInputBytesTotal: maximumRasterImageBatchInputBytes,
          maximumOutputBytesPerItem: maximumRasterImageOutputBytes,
          maximumRetainedOutputBytes: maximumRasterImageBatchOutputBytes,
        },
      },
    );
    if (!batch.ok) {
      setError(localizedError(batch.error, locale));
      return;
    }
    batchRef.current = batch.value;
    unsubscribeRef.current = batch.value.subscribe(setSnapshot);
    void batch.value.run();
  }

  function clear() {
    resetBatchState();
    setFiles([]);
  }

  function releaseResult(id: string, file: File | undefined) {
    if (!batchRef.current?.releaseResult(id)) return;
    if (file) detailsRef.current.delete(file);
  }

  async function downloadAll() {
    if (!snapshot || packaging) return;
    const outputs = snapshot.items.flatMap((item, index) => {
      const mediaType = item.output?.mediaType;
      if (
        !item.output ||
        !rasterImageMimeTypes.includes(mediaType as RasterImageMimeType)
      )
        return [];
      return [
        {
          ordinal: index + 1,
          blob: item.output.blob,
          mimeType: mediaType as RasterImageMimeType,
        },
      ];
    });
    if (outputs.length < 2) return;
    archiveControllerRef.current?.abort();
    const controller = new AbortController();
    archiveControllerRef.current = controller;
    setPackaging(true);
    setError(null);
    const result = await archiveExecutor.execute(
      { task: "crop-batch-archive", outputs },
      { signal: controller.signal },
    );
    if (controller.signal.aborted) return;
    archiveControllerRef.current = null;
    setPackaging(false);
    if (!result.ok) {
      setError(locale === "en" ? result.error.message : copy.archiveFailed);
      return;
    }
    downloadImageBlob(result.value.blob, result.value.fileName);
    toast.success(copy.downloaded);
  }

  const totalInputBytes = files.reduce((total, file) => total + file.size, 0);
  const retainedSucceeded =
    snapshot?.items.filter((item) => item.output !== null).length ?? 0;
  const progressPercent = Math.round((snapshot?.summary.progress ?? 0) * 100);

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
        disabled={running}
        onChange={(event) => changeOption(() => update(event.target.value))}
      />
    </label>
  );

  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-2">
      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>{copy.inputTitle}</CardTitle>
          <CardDescription>{copy.inputDescription}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <input
            ref={fileInputRef}
            className="sr-only"
            type="file"
            multiple
            accept="image/png,image/jpeg,image/webp"
            aria-label={copy.choose}
            onChange={chooseFiles}
          />
          <Button
            className="w-full"
            variant="outline"
            onClick={() => fileInputRef.current?.click()}
          >
            <FileUp />
            {files.length ? copy.replace : copy.chooseButton}
          </Button>
          {files.length ? (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2">
                <Badge variant="local">
                  {copy.selected(files.length, number.format(totalInputBytes))}
                </Badge>
                <Badge variant="outline">
                  {copy.concurrency(rasterImageBatchConcurrency)}
                </Badge>
              </div>
              <ul
                className="max-h-64 space-y-2 overflow-y-auto rounded-md border p-2"
                aria-label={copy.inputTitle}
              >
                {files.map((file, index) => (
                  <li
                    key={`${file.name}:${file.size}:${file.lastModified}:${index}`}
                    className="bg-muted/35 flex min-w-0 items-center gap-2 rounded-md p-2"
                  >
                    <span className="text-muted-foreground w-7 shrink-0 text-right font-mono text-xs">
                      {index + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span
                        className="block truncate font-mono text-sm"
                        title={file.name}
                      >
                        {file.name}
                      </span>
                      <span className="text-muted-foreground block text-xs">
                        {number.format(file.size)} bytes
                      </span>
                    </span>
                    <Button
                      size="icon"
                      variant="ghost"
                      disabled={running}
                      aria-label={copy.remove(file.name)}
                      onClick={() => removeFile(index)}
                    >
                      <X />
                    </Button>
                  </li>
                ))}
              </ul>
              {sourceUrl ? (
                // Blob URLs are local and revoked when the selection changes.
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={sourceUrl}
                  alt={copy.inputTitle}
                  className="bg-checkerboard max-h-56 w-full rounded-md border object-contain"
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
                    disabled={running}
                    onValueChange={(value) =>
                      changeOption(() =>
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
                    disabled={running}
                    onValueChange={(value) =>
                      changeOption(() =>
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
                    disabled={running || outputFormat === "png"}
                    value={quality}
                    onChange={(event) =>
                      changeOption(() => setQuality(event.target.value))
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
              <Button
                variant="destructive"
                onClick={() => batchRef.current?.cancelAll()}
              >
                <Square />
                {files.length > 1 ? copy.cancelAll : copy.cancel}
              </Button>
            ) : (
              <Button disabled={!files.length} onClick={run}>
                <Play />
                {files.length > 1 ? copy.runMany(files.length) : copy.run}
              </Button>
            )}
            <Button
              variant="ghost"
              disabled={!files.length && !snapshot}
              onClick={clear}
            >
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

      <Card className="min-w-0" aria-live="polite">
        <CardHeader>
          <CardTitle>{copy.outputTitle}</CardTitle>
          <CardDescription>{copy.outputDescription}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {snapshot ? (
            <>
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span>
                    {copy.progress}: {progressPercent}%
                  </span>
                  <span className="text-muted-foreground">
                    {copy.queueSummary(
                      snapshot.summary.succeeded,
                      snapshot.summary.failed,
                      snapshot.summary.cancelled,
                    )}
                  </span>
                </div>
                <progress
                  className="accent-primary h-2 w-full"
                  aria-label={copy.progress}
                  value={snapshot.summary.progress}
                  max={1}
                />
              </div>
              {snapshot.items.length === 1 &&
              singleOutput &&
              singleResultUrl ? (
                <SingleResult
                  copy={copy}
                  item={snapshot.items[0]!}
                  result={detailsRef.current.get(files[0]!)}
                  resultUrl={singleResultUrl}
                  number={number}
                  onRelease={() =>
                    releaseResult(snapshot.items[0]!.id, files[0])
                  }
                />
              ) : (
                <ul
                  className="max-h-[34rem] space-y-2 overflow-y-auto"
                  aria-label={copy.outputTitle}
                >
                  {snapshot.items.map((item, index) => {
                    const source = files[index];
                    const details = source
                      ? detailsRef.current.get(source)
                      : undefined;
                    const outputName = item.output
                      ? numberedOutputName(item.output.fileName, index + 1)
                      : null;
                    return (
                      <li
                        key={item.id}
                        className="min-w-0 rounded-md border p-3"
                      >
                        <div className="flex min-w-0 items-start gap-2">
                          <span className="min-w-0 flex-1">
                            <span
                              className="block truncate font-mono text-sm"
                              title={item.input.fileName}
                            >
                              {item.input.fileName}
                            </span>
                            <span className="text-muted-foreground block text-xs">
                              {number.format(item.input.bytes)} bytes
                            </span>
                          </span>
                          <Badge
                            variant={
                              item.status === "succeeded" ? "local" : "outline"
                            }
                          >
                            {copy.statuses[item.status]}
                          </Badge>
                        </div>
                        {item.status === "running" ? (
                          <progress
                            className="accent-primary mt-2 h-1.5 w-full"
                            aria-label={`${copy.progress}: ${item.input.fileName}`}
                            value={item.progress.ratio}
                            max={1}
                          />
                        ) : null}
                        {details && item.output ? (
                          <p className="text-muted-foreground mt-2 text-xs">
                            {copy.sourceSize} {details.sourceWidth} ×{" "}
                            {details.sourceHeight} · {copy.cropSize}{" "}
                            {details.crop.x}, {details.crop.y},{" "}
                            {details.crop.width} × {details.crop.height} ·{" "}
                            {details.rotation}° → {copy.outputSize}{" "}
                            {details.outputWidth} × {details.outputHeight} ·{" "}
                            {copy.outputBytes}{" "}
                            {number.format(details.outputBytes)} bytes
                          </p>
                        ) : null}
                        {item.error && item.status !== "cancelled" ? (
                          <p className="text-destructive mt-2 text-xs">
                            {localizedError(item.error, locale)}
                          </p>
                        ) : null}
                        {item.outputReleased ? (
                          <p className="text-muted-foreground mt-2 text-xs">
                            {copy.released}
                          </p>
                        ) : null}
                        <div className="mt-2 flex flex-wrap gap-2">
                          {item.status === "queued" ||
                          item.status === "running" ? (
                            <Button
                              size="sm"
                              variant="outline"
                              aria-label={copy.cancelItem(item.input.fileName)}
                              onClick={() =>
                                batchRef.current?.cancelItem(item.id)
                              }
                            >
                              <Square />
                              {copy.cancel}
                            </Button>
                          ) : null}
                          {item.output && outputName ? (
                            <>
                              <Button
                                size="sm"
                                variant="outline"
                                aria-label={copy.downloadItem(
                                  item.input.fileName,
                                )}
                                onClick={() => {
                                  downloadImageBlob(
                                    item.output!.blob,
                                    outputName,
                                  );
                                  toast.success(copy.downloaded);
                                }}
                              >
                                <Download />
                                {copy.download}
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                aria-label={copy.release(item.input.fileName)}
                                onClick={() => releaseResult(item.id, source)}
                              >
                                <Trash2 />
                                {copy.releaseAction}
                              </Button>
                            </>
                          ) : null}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
              {retainedSucceeded >= 2 ? (
                <Button
                  className="w-full"
                  variant="outline"
                  disabled={packaging}
                  onClick={() => void downloadAll()}
                >
                  <Archive />
                  {packaging
                    ? copy.packaging
                    : copy.downloadAll(retainedSucceeded)}
                </Button>
              ) : null}
            </>
          ) : (
            <div className="text-muted-foreground flex min-h-72 flex-col items-center justify-center gap-2 text-center text-sm">
              <FileImage className="size-8" />
              {copy.noResult}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function SingleResult({
  copy,
  item,
  result,
  resultUrl,
  number,
  onRelease,
}: {
  copy: ReturnType<typeof copyFor>;
  item: FileBatchSnapshot["items"][number];
  result: ImageCropResult | undefined;
  resultUrl: string;
  number: Intl.NumberFormat;
  onRelease(): void;
}) {
  if (!item.output || !result) return null;
  return (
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
      {/* Blob URLs are local and revoked when the result changes. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={resultUrl}
        alt={copy.singleResultAlt}
        className="bg-checkerboard max-h-[32rem] w-full rounded-md border object-contain"
      />
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          onClick={() => {
            downloadImageBlob(item.output!.blob, item.output!.fileName);
            toast.success(copy.downloaded);
          }}
        >
          <Download />
          {copy.download}
        </Button>
        <Button variant="ghost" onClick={onRelease}>
          <Trash2 />
          {copy.releaseAction}
        </Button>
      </div>
    </div>
  );
}
