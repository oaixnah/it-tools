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
import type { Locale } from "@/lib/i18n/config";
import { formatLocalizedCopy } from "@/lib/i18n/copy";
import {
  imageCompressorCopyFor,
  imageCompressorErrorCopyFor,
  type ImageCompressorCopy,
} from "@/lib/i18n/tool-copy/image-compressor";
import type { FileBatchSnapshot } from "@/lib/tools/file-batch/types";
import {
  type ImageCompressionBatchArchiveResult,
  type ImageCompressionBatchArchiveWorkerRequest,
  type ImageCompressionResult,
  type ImageCompressionWorkerRequest,
} from "@/lib/tools/image-transformation/types";
import type { ToolError, ToolExecutor } from "@/lib/tools/types";
import {
  imageCompressionBatchArchiveWorkerExecutor,
  imageCompressionWorkerExecutor,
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

function viewCopy(ui: ImageCompressorCopy) {
  return {
    ...ui,
    compressMany: (count: number) =>
      formatLocalizedCopy(ui.compressMany, { count }),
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
  const errors = imageCompressorErrorCopyFor(locale);
  if (error.code === "CANCELLED") return errors.cancelled;
  if (error.path === "timeout") return errors.timeout;
  if (error.path === "quality") return errors.invalidQuality;
  if (error.path === "output" || error.path === "output.blob")
    return errors.output;
  if (error.path === "file") return errors.file;
  return errors.fallback;
}

export function ImageCompressor({
  locale,
  executor = imageCompressionWorkerExecutor,
  archiveExecutor = imageCompressionBatchArchiveWorkerExecutor,
}: {
  locale: Locale;
  executor?: ToolExecutor<
    ImageCompressionWorkerRequest,
    ImageCompressionResult
  >;
  archiveExecutor?: ToolExecutor<
    ImageCompressionBatchArchiveWorkerRequest,
    ImageCompressionBatchArchiveResult
  >;
}) {
  const copy = viewCopy(imageCompressorCopyFor(locale));
  const errors = imageCompressorErrorCopyFor(locale);
  const [quality, setQuality] = React.useState("80");
  const workbench = useRasterImageBatchWorkbench<ImageCompressionResult>({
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

  function changeQuality(value: string) {
    changeOption(() => setQuality(value));
  }

  function compress() {
    if (!files.length) return;
    const numericQuality = Number(quality);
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
            task: "compress",
            file,
            options: { quality: numericQuality },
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
              mediaType: next.value.mimeType,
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
      (outputs) => ({ task: "compression-batch-archive", outputs }),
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
            <label className="grid gap-1 text-xs font-semibold">
              {copy.quality}
              <Input
                controlSize="sm"
                type="number"
                aria-label={copy.quality}
                min={1}
                max={100}
                value={quality}
                disabled={running}
                onChange={(event) => changeQuality(event.target.value)}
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
                {copy.cancelAll}
              </Button>
            ) : (
              <Button disabled={!files.length} onClick={compress}>
                <Play />
                {files.length > 1
                  ? copy.compressMany(files.length)
                  : copy.compress}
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
                file={files[0]}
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
                          {details.width} × {details.height} · {copy.inputBytes}{" "}
                          {number.format(details.inputBytes)} →{" "}
                          {copy.outputBytes}{" "}
                          {number.format(details.outputBytes)} bytes ·{" "}
                          {formatChange(details, copy, number)}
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

function formatChange(
  result: ImageCompressionResult,
  copy: ReturnType<typeof viewCopy>,
  number: Intl.NumberFormat,
) {
  return result.sizeChangeBytes < 0
    ? `${copy.saved} ${number.format(-result.sizeChangeBytes)} bytes (${number.format(-result.sizeChangePercent)}%)`
    : result.sizeChangeBytes > 0
      ? `${copy.increased} ${number.format(result.sizeChangeBytes)} bytes (+${number.format(result.sizeChangePercent)}%)`
      : copy.unchanged;
}

function SingleResult({
  copy,
  file,
  item,
  result,
  resultUrl,
  number,
  onRelease,
}: {
  copy: ReturnType<typeof viewCopy>;
  file: File | undefined;
  item: FileBatchSnapshot["items"][number];
  result: ImageCompressionResult | undefined;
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
        <Badge variant="outline">{result.mimeType}</Badge>
        <Badge variant="outline">
          {copy.inputBytes}: {number.format(result.inputBytes)} bytes
        </Badge>
        <Badge variant="outline">
          {copy.outputBytes}: {number.format(result.outputBytes)} bytes
        </Badge>
        <Badge variant={result.sizeChangeBytes <= 0 ? "local" : "outline"}>
          {formatChange(result, copy, number)}
        </Badge>
      </div>
      {/* Blob URLs are local and revoked whenever the result changes. */}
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
        <Button
          variant="ghost"
          aria-label={copy.release(file?.name ?? item.input.fileName)}
          onClick={onRelease}
        >
          <Trash2 />
          {copy.releaseAction}
        </Button>
      </div>
    </div>
  );
}
