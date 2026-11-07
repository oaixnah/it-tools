"use client";

import { Download, Play, ShieldCheck, Square, Trash2 } from "lucide-react";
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
import type { FileBatchSnapshot } from "@/lib/tools/file-batch/types";
import {
  imageOutputFormats,
  maximumRasterImageDimension,
  type ImageOutputFormat,
  type ImageResizeBatchArchiveResult,
  type ImageResizeBatchArchiveWorkerRequest,
  type ImageResizeMode,
  type ImageResizeResult,
  type ImageResizeWorkerRequest,
} from "@/lib/tools/image-transformation/types";
import type { ToolError, ToolExecutor } from "@/lib/tools/types";
import {
  imageResizeBatchArchiveWorkerExecutor,
  imageTransformationWorkerExecutor,
} from "../image-transformation-worker-executor";
import {
  numberedRasterImageOutputName,
  RasterImageBatchArchiveButton,
  RasterImageBatchEmpty,
  RasterImageBatchItem,
  RasterImageBatchProgress,
  RasterImageBatchSelection,
  useRasterImageBatchWorkbench,
} from "../image-batch-workbench";
import { downloadImageBlob } from "../image-workbench-shared";

const modes: ImageResizeMode[] = ["contain", "exact"];

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    choose: zh ? "选择图片" : "Choose image",
    chooseButton: zh ? "选择一张或多张图片" : "Choose one or more images",
    replace: zh ? "更换所选图片" : "Replace selected images",
    resize: zh ? "缩放图片" : "Resize image",
    resizeMany: (count: number) =>
      zh ? `缩放 ${count} 张图片` : `Resize ${count} images`,
    cancelAll: zh ? "全部取消" : "Cancel all",
    cancel: zh ? "取消" : "Cancel",
    cancelItem: (name: string) => (zh ? `取消 ${name}` : `Cancel ${name}`),
    clear: zh ? "清空" : "Clear",
    remove: (name: string) => (zh ? `移除 ${name}` : `Remove ${name}`),
    download: zh ? "下载缩放图片" : "Download resized image",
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
      ? "支持 PNG、JPEG 和 WebP；最多 100 张，单张 25 MiB、总计 100 MiB，一组参数应用于整批。"
      : "Supports up to 100 PNG, JPEG, or WebP images, 25 MiB each and 100 MiB total, with one option set applied to the batch.",
    outputTitle: zh ? "缩放队列" : "Resize queue",
    singleResultAlt: zh ? "缩放结果" : "Resized result",
    outputDescription: zh
      ? "并发处理 2 张；失败不会丢弃其他结果，保持源格式时每张图片沿用自己的格式。"
      : "Processes two images concurrently. Failures do not discard other results, and source format is preserved per image when selected.",
    width: zh ? "目标宽度" : "Target width",
    height: zh ? "目标高度" : "Target height",
    mode: zh ? "缩放模式" : "Resize mode",
    format: zh ? "输出格式" : "Output format",
    quality: zh ? "有损质量" : "Lossy quality",
    qualityHint: zh ? "1–100；PNG 会忽略此设置。" : "1–100; ignored for PNG.",
    empty: zh
      ? "选择一张图片可使用原有预览流程；选择多张即可批量处理。"
      : "Choose one image for the familiar preview flow, or select multiple images for batch processing.",
    noResult: zh
      ? "运行缩放后在此查看逐项进度和结果。"
      : "Run resizing to see per-item progress and results here.",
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
    invalidDimensions: zh
      ? `宽度和高度必须为 1–${maximumRasterImageDimension} 的整数。`
      : `Width and height must be integers from 1 to ${maximumRasterImageDimension}.`,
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
    outputSize: zh ? "输出尺寸" : "Output size",
    outputBytes: zh ? "输出" : "Output",
    released: zh ? "结果已释放" : "Result released",
    modes: {
      contain: zh ? "等比适配边界" : "Fit within bounds",
      exact: zh ? "精确拉伸尺寸" : "Stretch to exact size",
    } satisfies Record<ImageResizeMode, string>,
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
  if (error.code === "CANCELLED") return "图片缩放已取消。";
  if (error.path === "timeout") return "图片缩放超过 30 秒安全时限。";
  if (error.path === "width" || error.path === "height")
    return `宽度和高度必须为 1–${maximumRasterImageDimension} 的整数。`;
  if (error.path === "quality") return "有损质量必须为 1–100 的整数。";
  if (error.path === "outputFormat") return "当前浏览器无法生成所选格式。";
  if (error.path === "output" || error.path === "output.blob")
    return "缩放结果超过 25 MiB。";
  if (error.path === "file")
    return "请选择有效且在资源上限内的 PNG、JPEG 或 WebP 图片。";
  return "当前浏览器无法完成图片缩放。";
}

export function ImageResizer({
  locale,
  executor = imageTransformationWorkerExecutor,
  archiveExecutor = imageResizeBatchArchiveWorkerExecutor,
}: {
  locale: Locale;
  executor?: ToolExecutor<ImageResizeWorkerRequest, ImageResizeResult>;
  archiveExecutor?: ToolExecutor<
    ImageResizeBatchArchiveWorkerRequest,
    ImageResizeBatchArchiveResult
  >;
}) {
  const copy = copyFor(locale);
  const [width, setWidth] = React.useState("800");
  const [height, setHeight] = React.useState("600");
  const [mode, setMode] = React.useState<ImageResizeMode>("contain");
  const [outputFormat, setOutputFormat] =
    React.useState<ImageOutputFormat>("source");
  const [quality, setQuality] = React.useState("85");
  const workbench = useRasterImageBatchWorkbench<ImageResizeResult>({
    locale,
    validationCopy: copy,
  });
  const {
    changeOption,
    chooseFiles,
    clear,
    detailsRef,
    downloadArchive,
    error,
    fileInputRef,
    files,
    number,
    packaging,
    progressPercent,
    queueRef,
    releaseResult,
    removeFile,
    retainedSucceeded,
    running,
    setError,
    singleOutput,
    singleResultUrl,
    snapshot,
    sourceUrl,
    start,
    totalInputBytes,
  } = workbench;

  function resize() {
    if (!files.length) return;
    const numericWidth = Number(width);
    const numericHeight = Number(height);
    const numericQuality = Number(quality);
    if (
      !Number.isInteger(numericWidth) ||
      numericWidth < 1 ||
      numericWidth > maximumRasterImageDimension ||
      !Number.isInteger(numericHeight) ||
      numericHeight < 1 ||
      numericHeight > maximumRasterImageDimension
    ) {
      setError(copy.invalidDimensions);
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
    start(
      async (file, context) => {
        const next = await executor.execute(
          {
            task: "resize",
            file,
            options: {
              width: numericWidth,
              height: numericHeight,
              mode,
              outputFormat,
              quality: numericQuality,
            },
          },
          {
            signal: context.signal,
            onProgress: context.reportProgress,
          },
        );
        if (!next.ok) return next;
        return {
          ok: true,
          value: {
            details: next.value,
            output: {
              blob: next.value.blob,
              fileName: next.value.fileName,
              mediaType: next.value.outputMimeType,
            },
          },
        };
      },
      (error) => localizedError(error, locale),
    );
  }

  async function downloadAll() {
    await downloadArchive(
      archiveExecutor,
      (outputs) => ({ task: "resize-batch-archive", outputs }),
      copy.archiveFailed,
      copy.downloaded,
    );
  }

  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-2">
      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>{copy.inputTitle}</CardTitle>
          <CardDescription>{copy.inputDescription}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <RasterImageBatchSelection
            copy={copy}
            fileInputRef={fileInputRef}
            files={files}
            number={number}
            onChoose={chooseFiles}
            onRemove={removeFile}
            running={running}
            sourceUrl={sourceUrl}
            totalInputBytes={totalInputBytes}
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1 text-xs font-semibold">
                {copy.width}
                <Input
                  controlSize="sm"
                  type="number"
                  aria-label={copy.width}
                  min={1}
                  max={maximumRasterImageDimension}
                  value={width}
                  disabled={running}
                  onChange={(event) =>
                    changeOption(() => setWidth(event.target.value))
                  }
                />
              </label>
              <label className="grid gap-1 text-xs font-semibold">
                {copy.height}
                <Input
                  controlSize="sm"
                  type="number"
                  aria-label={copy.height}
                  min={1}
                  max={maximumRasterImageDimension}
                  value={height}
                  disabled={running}
                  onChange={(event) =>
                    changeOption(() => setHeight(event.target.value))
                  }
                />
              </label>
              <label className="grid gap-1 text-xs font-semibold">
                {copy.mode}
                <Select
                  value={mode}
                  disabled={running}
                  onValueChange={(value) =>
                    changeOption(() => setMode(value as ImageResizeMode))
                  }
                >
                  <SelectTrigger controlSize="sm" aria-label={copy.mode}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {modes.map((item) => (
                      <SelectItem key={item} value={item}>
                        {copy.modes[item]}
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
                    {imageOutputFormats.map((item) => (
                      <SelectItem key={item} value={item}>
                        {copy.formats[item]}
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
          </RasterImageBatchSelection>
          <div className="flex flex-wrap gap-2">
            {running ? (
              <Button
                variant="destructive"
                onClick={() => queueRef.current?.cancelAll()}
              >
                <Square />
                {files.length > 1 ? copy.cancelAll : copy.cancel}
              </Button>
            ) : (
              <Button disabled={!files.length} onClick={resize}>
                <Play />
                {files.length > 1 ? copy.resizeMany(files.length) : copy.resize}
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
              <RasterImageBatchProgress
                copy={copy}
                progressPercent={progressPercent}
                snapshot={snapshot}
              />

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
                      ? numberedRasterImageOutputName(
                          item.output.fileName,
                          index + 1,
                        )
                      : null;
                    return (
                      <RasterImageBatchItem
                        key={item.id}
                        copy={copy}
                        error={
                          item.error ? localizedError(item.error, locale) : null
                        }
                        item={item}
                        number={number}
                        onCancel={() => queueRef.current?.cancelItem(item.id)}
                        onRelease={() => releaseResult(item.id, source)}
                        outputName={outputName}
                      >
                        {details && item.output ? (
                          <p className="text-muted-foreground mt-2 text-xs">
                            {copy.sourceSize} {details.sourceWidth} ×{" "}
                            {details.sourceHeight} → {copy.outputSize}{" "}
                            {details.outputWidth} × {details.outputHeight} ·{" "}
                            {copy.outputBytes}{" "}
                            {number.format(details.outputBytes)} bytes
                          </p>
                        ) : null}
                      </RasterImageBatchItem>
                    );
                  })}
                </ul>
              )}

              <RasterImageBatchArchiveButton
                copy={copy}
                count={retainedSucceeded}
                onClick={() => void downloadAll()}
                packaging={packaging}
              />
            </>
          ) : (
            <RasterImageBatchEmpty message={copy.noResult} />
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
  result: ImageResizeResult | undefined;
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
