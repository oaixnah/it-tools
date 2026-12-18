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
import { formatLocalizedCopy } from "@/lib/i18n/copy";
import {
  imageResizerCopyFor,
  imageResizerErrorCopyFor,
  type ImageResizerCopy,
} from "@/lib/i18n/tool-copy/image-resizer";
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
import { ToolErrorAlert, ToolResultCard } from "../tool-feedback-shared";

const modes: ImageResizeMode[] = ["contain", "exact"];

function viewCopy(ui: ImageResizerCopy) {
  return {
    ...ui,
    resizeMany: (count: number) =>
      formatLocalizedCopy(ui.resizeMany, { count }),
    cancelItem: (name: string) => formatLocalizedCopy(ui.cancelItem, { name }),
    remove: (name: string) => formatLocalizedCopy(ui.remove, { name }),
    downloadItem: (name: string) =>
      formatLocalizedCopy(ui.downloadItem, { name }),
    downloadAll: (count: number) =>
      formatLocalizedCopy(ui.downloadAll, { count }),
    release: (name: string) => formatLocalizedCopy(ui.release, { name }),
    selected: (count: number, bytes: string) =>
      formatLocalizedCopy(ui.selected, { count, bytes }),
    concurrency: (count: number) =>
      formatLocalizedCopy(ui.concurrency, { count }),
    queueSummary: (succeeded: number, failed: number, cancelled: number) =>
      formatLocalizedCopy(ui.queueSummary, {
        succeeded,
        failed,
        cancelled,
      }),
  };
}

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  const errors = imageResizerErrorCopyFor(locale);
  if (error.code === "CANCELLED") return errors.cancelled;
  if (error.path === "timeout") return errors.timeout;
  if (error.path === "width" || error.path === "height")
    return formatLocalizedCopy(errors.invalidDimensions, {
      maximum: maximumRasterImageDimension,
    });
  if (error.path === "quality") return errors.quality;
  if (error.path === "outputFormat") return errors.outputFormat;
  if (error.path === "output" || error.path === "output.blob")
    return errors.output;
  if (error.path === "file") return errors.file;
  return errors.fallback;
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
  const copy = viewCopy(imageResizerCopyFor(locale));
  const errors = imageResizerErrorCopyFor(locale);
  const [width, setWidth] = React.useState("800");
  const [height, setHeight] = React.useState("600");
  const [mode, setMode] = React.useState<ImageResizeMode>("contain");
  const [outputFormat, setOutputFormat] =
    React.useState<ImageOutputFormat>("source");
  const [quality, setQuality] = React.useState("85");
  const workbench = useRasterImageBatchWorkbench<ImageResizeResult>({
    locale,
    validationCopy: errors,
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
      setError(
        formatLocalizedCopy(errors.invalidDimensions, {
          maximum: maximumRasterImageDimension,
        }),
      );
      return;
    }
    if (
      !Number.isInteger(numericQuality) ||
      numericQuality < 1 ||
      numericQuality > 100
    ) {
      setError(errors.invalidQuality);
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
      errors.archiveFailed,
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
            <ToolErrorAlert variant="plain">{error}</ToolErrorAlert>
          ) : null}
        </CardContent>
      </Card>

      <ToolResultCard
        className="min-w-0"
        title={copy.outputTitle}
        description={copy.outputDescription}
        contentClassName="space-y-4"
      >
        {snapshot ? (
          <>
            <RasterImageBatchProgress
              copy={copy}
              progressPercent={progressPercent}
              snapshot={snapshot}
            />

            {snapshot.items.length === 1 && singleOutput && singleResultUrl ? (
              <SingleResult
                copy={copy}
                item={snapshot.items[0]!}
                result={detailsRef.current.get(files[0]!)}
                resultUrl={singleResultUrl}
                number={number}
                onRelease={() => releaseResult(snapshot.items[0]!.id, files[0])}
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
      </ToolResultCard>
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
  copy: ReturnType<typeof viewCopy>;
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
