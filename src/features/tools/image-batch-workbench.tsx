"use client";

import { Archive, Download, FileImage, Square, Trash2 } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import {
  useToolFileInput,
  useToolFileOutput,
} from "@/components/layout/tool-workspace-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type {
  FileBatchItemSnapshot,
  FileBatchLimits,
  FileBatchOutput,
  FileBatchProcessorContext,
  FileBatchSnapshot,
} from "@/lib/tools/file-batch/types";
import { createRasterImageBatchArtifactContract } from "@/lib/tools/image-transformation/batch-artifact";
import {
  maximumRasterImageBatchInputBytes,
  maximumRasterImageBatchItems,
  maximumRasterImageBatchOutputBytes,
  maximumRasterImageInputBytes,
  maximumRasterImageOutputBytes,
  rasterImageBatchConcurrency,
  type RasterImageBatchArchiveInput,
} from "@/lib/tools/image-transformation/types";
import type {
  ToolError,
  ToolExecutionResult,
  ToolExecutor,
} from "@/lib/tools/types";
import {
  FileBatchFilePicker,
  FileBatchPreview,
  FileBatchProgressMeter,
  FileBatchResultItem,
  FileBatchSelectedFileList,
  FileBatchSelectionSummary,
} from "./file-batch-workbench/slots";
import { useFileBatchWorkbench } from "./file-batch-workbench/use-file-batch-workbench";
import { downloadImageBlob, useImageObjectUrl } from "./image-workbench-shared";
import { ToolResultEmpty } from "./tool-feedback-shared";

export {
  collectRasterImageArchiveOutputs,
  numberedRasterImageOutputName,
} from "@/lib/tools/image-transformation/batch-artifact";

interface RasterImageBatchValidationCopy {
  tooMany: string;
  fileTooLarge: string;
  batchTooLarge: string;
}

interface RasterImageBatchProcessed<Details> {
  details: Details;
  output: FileBatchOutput;
}

interface RasterImageArchiveResult {
  blob: Blob;
  fileName: string;
}

const rasterImageBatchLimits: FileBatchLimits = {
  maximumItems: maximumRasterImageBatchItems,
  maximumInputBytesPerItem: maximumRasterImageInputBytes,
  maximumInputBytesTotal: maximumRasterImageBatchInputBytes,
  maximumOutputBytesPerItem: maximumRasterImageOutputBytes,
  maximumRetainedOutputBytes: maximumRasterImageBatchOutputBytes,
};

export function useRasterImageBatchWorkbench<Details>({
  locale,
  validationCopy,
}: {
  locale: "en" | "zh";
  validationCopy: RasterImageBatchValidationCopy;
}) {
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const artifactContract = createRasterImageBatchArtifactContract<Details>();
  const workbench = useFileBatchWorkbench<Details>({
    limits: rasterImageBatchLimits,
    concurrency: rasterImageBatchConcurrency,
    minimumItems: 0,
    validationCopy,
  });
  const {
    archiveControllerRef,
    changeOption,
    clear,
    error,
    files,
    packaging,
    progressPercent,
    queueRef,
    releaseResult,
    removeFile,
    reset,
    retainedSucceeded,
    running,
    selectFiles,
    setError,
    settlePackaging,
    snapshot,
    startPackaging,
    startQueue,
    totalInputBytes,
  } = workbench;

  useToolFileInput(files[0] ?? null, (file) => selectFiles([file]));
  const singleOutput =
    snapshot?.items.length === 1 ? snapshot.items[0]?.output : null;
  useToolFileOutput(
    snapshot?.items.length === 1 && singleOutput
      ? {
          blob: singleOutput.blob,
          fileName: singleOutput.fileName,
          mediaType: singleOutput.mediaType,
        }
      : null,
  );

  const sourceUrl = useImageObjectUrl(files.length === 1 ? files[0]! : null);
  const singleResultUrl = useImageObjectUrl(singleOutput?.blob ?? null);
  const number = new Intl.NumberFormat(locale === "zh" ? "zh-CN" : "en");

  function chooseFiles(event: React.ChangeEvent<HTMLInputElement>) {
    const next = Array.from(event.target.files ?? []);
    event.target.value = "";
    selectFiles(next);
  }

  function start(
    processor: (
      file: File,
      context: FileBatchProcessorContext,
    ) => Promise<ToolExecutionResult<RasterImageBatchProcessed<Details>>>,
    localizeQueueError: (error: ToolError) => string,
  ) {
    return (
      startQueue({
        process: async (file, context) => {
          const result = await processor(file, context);
          if (!result.ok) return result;
          return {
            ok: true,
            value: {
              result: result.value.details,
              output: result.value.output,
            },
          };
        },
        localizeQueueError,
      }) !== null
    );
  }

  async function downloadArchive<
    Request,
    Result extends RasterImageArchiveResult,
  >(
    executor: ToolExecutor<Request, Result>,
    createRequest: (outputs: RasterImageBatchArchiveInput[]) => Request,
    archiveFailed: string,
    downloaded: string,
  ) {
    if (!snapshot || packaging) return;
    const artifact = artifactContract.create({
      snapshot,
      resultAt: (index) => workbench.resultAt(index),
    });
    if (!artifact.ok) {
      setError(locale === "en" ? artifact.error.message : archiveFailed);
      return;
    }
    const outputs = artifact.value;
    if (outputs.length < 2) return;
    const controller = startPackaging();
    const result = await executor.execute(createRequest(outputs), {
      signal: controller.signal,
    });
    if (
      !settlePackaging(
        controller,
        result.ok
          ? null
          : locale === "en"
            ? result.error.message
            : archiveFailed,
      )
    )
      return;
    if (!result.ok) return;
    downloadImageBlob(result.value.blob, result.value.fileName);
    toast.success(downloaded);
  }

  return {
    archiveControllerRef,
    changeOption,
    chooseFiles,
    clear,
    detailsRef: workbench.resultsRef,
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
    resetQueue: reset,
    retainedSucceeded,
    running,
    selectFiles,
    setError,
    singleOutput,
    singleResultUrl,
    snapshot,
    sourceUrl,
    start,
    totalInputBytes,
  };
}

export interface RasterImageBatchCommonCopy {
  choose: string;
  chooseButton: string;
  replace: string;
  remove(name: string): string;
  selected(count: number, bytes: string): string;
  concurrency(count: number): string;
  inputTitle: string;
  empty: string;
}

export function RasterImageBatchSelection({
  children,
  copy,
  fileInputRef,
  files,
  number,
  onChoose,
  onRemove,
  running,
  sourceUrl,
  totalInputBytes,
}: {
  children: React.ReactNode;
  copy: RasterImageBatchCommonCopy;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  files: readonly File[];
  number: Intl.NumberFormat;
  onChoose(event: React.ChangeEvent<HTMLInputElement>): void;
  onRemove(index: number): void;
  running: boolean;
  sourceUrl: string | null;
  totalInputBytes: number;
}) {
  return (
    <>
      <FileBatchFilePicker
        inputRef={fileInputRef}
        accept="image/png,image/jpeg,image/webp"
        ariaLabel={copy.choose}
        chooseLabel={copy.chooseButton}
        replaceLabel={copy.replace}
        hasSelection={files.length > 0}
        onChange={onChoose}
      />
      {files.length ? (
        <div className="space-y-3">
          <FileBatchSelectionSummary
            selectedLabel={copy.selected(
              files.length,
              number.format(totalInputBytes),
            )}
            badgeLabels={[copy.concurrency(rasterImageBatchConcurrency)]}
          />
          <FileBatchSelectedFileList
            className="max-h-64 space-y-2 overflow-y-auto rounded-md border p-2"
            ariaLabel={copy.inputTitle}
            files={files}
            number={number}
            running={running}
            removeLabel={copy.remove}
            onRemove={onRemove}
          />
          <FileBatchPreview src={sourceUrl} alt={copy.inputTitle} />
          {children}
        </div>
      ) : (
        <p className="text-muted-foreground text-sm">{copy.empty}</p>
      )}
    </>
  );
}

export interface RasterImageBatchOutputCopy {
  progress: string;
  queueSummary(succeeded: number, failed: number, cancelled: number): string;
}

export function RasterImageBatchProgress({
  copy,
  progressPercent,
  snapshot,
}: {
  copy: RasterImageBatchOutputCopy;
  progressPercent: number;
  snapshot: FileBatchSnapshot;
}) {
  return (
    <FileBatchProgressMeter
      snapshot={snapshot}
      progressLabel={copy.progress}
      summaryLabel={copy.queueSummary(
        snapshot.summary.succeeded,
        snapshot.summary.failed,
        snapshot.summary.cancelled,
      )}
      progressPercent={progressPercent}
      textClassName="text-sm"
    />
  );
}

export interface RasterImageBatchItemCopy {
  cancel: string;
  cancelItem(name: string): string;
  download: string;
  downloaded: string;
  downloadItem(name: string): string;
  progress: string;
  release(name: string): string;
  releaseAction: string;
  released: string;
  statuses: Record<FileBatchItemSnapshot["status"], string>;
}

export function RasterImageBatchItem({
  children,
  copy,
  error,
  item,
  number,
  onCancel,
  onRelease,
  outputName,
}: {
  children?: React.ReactNode;
  copy: RasterImageBatchItemCopy;
  error: string | null;
  item: FileBatchItemSnapshot;
  number: Intl.NumberFormat;
  onCancel(): void;
  onRelease(): void;
  outputName: string | null;
}) {
  return (
    <FileBatchResultItem className="min-w-0 rounded-md border p-3">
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
        <Badge variant={item.status === "succeeded" ? "local" : "outline"}>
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
      {children}
      {error && item.status !== "cancelled" ? (
        <p className="text-destructive mt-2 text-xs">{error}</p>
      ) : null}
      {item.outputReleased ? (
        <p className="text-muted-foreground mt-2 text-xs">{copy.released}</p>
      ) : null}
      <div className="mt-2 flex flex-wrap gap-2">
        {item.status === "queued" || item.status === "running" ? (
          <Button
            size="sm"
            variant="outline"
            aria-label={copy.cancelItem(item.input.fileName)}
            onClick={onCancel}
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
              aria-label={copy.downloadItem(item.input.fileName)}
              onClick={() => {
                downloadImageBlob(item.output!.blob, outputName);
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
              onClick={onRelease}
            >
              <Trash2 />
              {copy.releaseAction}
            </Button>
          </>
        ) : null}
      </div>
    </FileBatchResultItem>
  );
}

export function RasterImageBatchArchiveButton({
  copy,
  count,
  onClick,
  packaging,
}: {
  copy: {
    downloadAll(count: number): string;
    packaging: string;
  };
  count: number;
  onClick(): void;
  packaging: boolean;
}) {
  if (count < 2) return null;
  return (
    <Button
      className="w-full"
      variant="outline"
      disabled={packaging}
      onClick={onClick}
    >
      <Archive />
      {packaging ? copy.packaging : copy.downloadAll(count)}
    </Button>
  );
}

export function RasterImageBatchEmpty({ message }: { message: string }) {
  return (
    <ToolResultEmpty className="min-h-72">
      <FileImage className="size-8" />
      {message}
    </ToolResultEmpty>
  );
}
