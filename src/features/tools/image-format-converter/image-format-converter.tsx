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
  imageConversionFormats,
  type ImageConversionBatchArchiveResult,
  type ImageConversionBatchArchiveWorkerRequest,
  type ImageConversionFormat,
  type ImageConversionResult,
  type ImageConversionWorkerRequest,
} from "@/lib/tools/image-transformation/types";
import type { ToolError, ToolExecutor } from "@/lib/tools/types";
import {
  imageConversionBatchArchiveWorkerExecutor,
  imageConversionWorkerExecutor,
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

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    choose: zh ? "选择图片" : "Choose image",
    chooseButton: zh ? "选择一张或多张图片" : "Choose one or more images",
    replace: zh ? "更换所选图片" : "Replace selected images",
    convert: zh ? "转换图片" : "Convert image",
    convertMany: (count: number) =>
      zh ? `转换 ${count} 张图片` : `Convert ${count} images`,
    cancelAll: zh ? "全部取消" : "Cancel all",
    cancel: zh ? "取消" : "Cancel",
    cancelItem: (name: string) => (zh ? `取消 ${name}` : `Cancel ${name}`),
    clear: zh ? "清空" : "Clear",
    remove: (name: string) => (zh ? `移除 ${name}` : `Remove ${name}`),
    download: zh ? "下载转换图片" : "Download converted image",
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
      ? "支持 PNG、JPEG 和 WebP；最多 100 张，单张 25 MiB、总计 100 MiB，一种目标格式应用于整批。"
      : "Supports up to 100 PNG, JPEG, or WebP images, 25 MiB each and 100 MiB total, with one target format applied to the batch.",
    outputTitle: zh ? "转换队列" : "Conversion queue",
    singleResultAlt: zh ? "转换结果" : "Converted result",
    outputDescription: zh
      ? "并发处理 2 张；源格式等于目标格式的条目会单独失败，其余结果仍可下载。透明内容转 JPEG 时使用白底。"
      : "Processes two images concurrently. Items already in the target format fail individually while other results remain available. Transparency is composited over white for JPEG.",
    format: zh ? "输出格式" : "Output format",
    quality: zh ? "JPEG / WebP 质量" : "JPEG / WebP quality",
    qualityHint: zh ? "1–100；PNG 会忽略此设置。" : "1–100; ignored for PNG.",
    empty: zh
      ? "选择一张图片可使用原有预览流程；选择多张即可批量处理。"
      : "Choose one image for the familiar preview flow, or select multiple images for batch processing.",
    noResult: zh
      ? "运行转换后在此查看逐项进度和结果。"
      : "Run conversion to see per-item progress and results here.",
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
    outputBytes: zh ? "输出" : "Output",
    released: zh ? "结果已释放" : "Result released",
    formats: { png: "PNG", jpeg: "JPEG", webp: "WebP" } satisfies Record<
      ImageConversionFormat,
      string
    >,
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
  if (error.path === "timeout") return "图片转换超过 30 秒安全时限。";
  if (error.path === "quality") return "质量必须为 1–100 的整数。";
  if (error.path === "outputFormat")
    return "请选择与检测到的源格式不同、且浏览器支持的输出格式。";
  if (error.path === "output" || error.path === "output.blob")
    return "转换结果超过 25 MiB。";
  if (error.path === "file")
    return "请选择有效且在资源上限内的 PNG、JPEG 或 WebP 图片。";
  return "当前浏览器无法完成图片转换。";
}

export function ImageFormatConverter({
  locale,
  executor = imageConversionWorkerExecutor,
  archiveExecutor = imageConversionBatchArchiveWorkerExecutor,
}: {
  locale: Locale;
  executor?: ToolExecutor<ImageConversionWorkerRequest, ImageConversionResult>;
  archiveExecutor?: ToolExecutor<
    ImageConversionBatchArchiveWorkerRequest,
    ImageConversionBatchArchiveResult
  >;
}) {
  const copy = copyFor(locale);
  const [outputFormat, setOutputFormat] =
    React.useState<ImageConversionFormat>("webp");
  const [quality, setQuality] = React.useState("85");
  const workbench = useRasterImageBatchWorkbench<ImageConversionResult>({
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

  function convert() {
    if (!files.length) return;
    const numericQuality = Number(quality);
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
            task: "convert",
            file,
            options: { outputFormat, quality: numericQuality },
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
      (outputs) => ({ task: "conversion-batch-archive", outputs }),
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
            <label className="grid gap-1 text-xs font-semibold">
              {copy.format}
              <Select
                value={outputFormat}
                disabled={running}
                onValueChange={(value) =>
                  changeOption(() =>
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
              <Button disabled={!files.length} onClick={convert}>
                <Play />
                {files.length > 1
                  ? copy.convertMany(files.length)
                  : copy.convert}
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
                            {details.width} × {details.height} ·{" "}
                            {details.sourceMimeType} → {details.outputMimeType}{" "}
                            · {copy.outputBytes}{" "}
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
  result: ImageConversionResult | undefined;
  resultUrl: string;
  number: Intl.NumberFormat;
  onRelease(): void;
}) {
  if (!item.output || !result) return null;
  return (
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
