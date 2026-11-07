"use client";

import {
  Archive,
  Download,
  FileImage,
  FileUp,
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
import { createInMemoryFileBatch } from "@/lib/tools/file-batch/queue";
import type {
  FileBatchItemSnapshot,
  FileBatchOutput,
  FileBatchProcessorContext,
  FileBatchQueue,
  FileBatchSnapshot,
} from "@/lib/tools/file-batch/types";
import {
  maximumRasterImageBatchInputBytes,
  maximumRasterImageBatchItems,
  maximumRasterImageBatchOutputBytes,
  maximumRasterImageInputBytes,
  maximumRasterImageOutputBytes,
  rasterImageBatchConcurrency,
  rasterImageMimeTypes,
  type RasterImageBatchArchiveInput,
  type RasterImageMimeType,
} from "@/lib/tools/image-transformation/types";
import type {
  ToolError,
  ToolExecutionResult,
  ToolExecutor,
} from "@/lib/tools/types";
import { downloadImageBlob, useImageObjectUrl } from "./image-workbench-shared";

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

export function numberedRasterImageOutputName(
  fileName: string,
  ordinal: number,
) {
  const dot = fileName.lastIndexOf(".");
  const suffix = `-${String(ordinal).padStart(3, "0")}`;
  return dot > 0
    ? `${fileName.slice(0, dot)}${suffix}${fileName.slice(dot)}`
    : `${fileName}${suffix}`;
}

export function collectRasterImageArchiveOutputs(
  snapshot: FileBatchSnapshot,
): RasterImageBatchArchiveInput[] {
  return snapshot.items.flatMap((item, index) => {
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
}

export function useRasterImageBatchWorkbench<Details>({
  locale,
  validationCopy,
}: {
  locale: "en" | "zh";
  validationCopy: RasterImageBatchValidationCopy;
}) {
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const queueRef = React.useRef<FileBatchQueue | null>(null);
  const unsubscribeRef = React.useRef<(() => void) | null>(null);
  const archiveControllerRef = React.useRef<AbortController | null>(null);
  const detailsRef = React.useRef(new Map<File, Details>());
  const [files, setFiles] = React.useState<File[]>([]);
  const [snapshot, setSnapshot] = React.useState<FileBatchSnapshot | null>(
    null,
  );
  const [error, setError] = React.useState<string | null>(null);
  const [packaging, setPackaging] = React.useState(false);

  function disposeQueue() {
    unsubscribeRef.current?.();
    unsubscribeRef.current = null;
    queueRef.current?.dispose();
    queueRef.current = null;
    archiveControllerRef.current?.abort();
    archiveControllerRef.current = null;
    detailsRef.current.clear();
  }

  React.useEffect(
    () => () => {
      unsubscribeRef.current?.();
      queueRef.current?.dispose();
      archiveControllerRef.current?.abort();
    },
    [],
  );

  function resetQueue() {
    disposeQueue();
    setSnapshot(null);
    setPackaging(false);
    setError(null);
  }

  function selectFiles(next: readonly File[]) {
    resetQueue();
    if (next.length > maximumRasterImageBatchItems) {
      setFiles([]);
      setError(validationCopy.tooMany);
      return;
    }
    if (next.some((file) => file.size > maximumRasterImageInputBytes)) {
      setFiles([]);
      setError(validationCopy.fileTooLarge);
      return;
    }
    const totalBytes = next.reduce((total, file) => total + file.size, 0);
    if (totalBytes > maximumRasterImageBatchInputBytes) {
      setFiles([]);
      setError(validationCopy.batchTooLarge);
      return;
    }
    setFiles([...next]);
  }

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

  function removeFile(index: number) {
    selectFiles(files.filter((_, candidate) => candidate !== index));
  }

  function changeOption(change: () => void) {
    resetQueue();
    change();
  }

  function start(
    processor: (
      file: File,
      context: FileBatchProcessorContext,
    ) => Promise<ToolExecutionResult<RasterImageBatchProcessed<Details>>>,
    localizeQueueError: (error: ToolError) => string,
  ) {
    resetQueue();
    const queue = createInMemoryFileBatch(
      files,
      async (file, context) => {
        const result = await processor(file, context);
        if (!result.ok) return result;
        detailsRef.current.set(file, result.value.details);
        return { ok: true, value: result.value.output };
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
    if (!queue.ok) {
      setError(localizeQueueError(queue.error));
      return false;
    }
    queueRef.current = queue.value;
    unsubscribeRef.current = queue.value.subscribe(setSnapshot);
    void queue.value.run();
    return true;
  }

  function clear() {
    resetQueue();
    setFiles([]);
  }

  function releaseResult(id: string, file: File | undefined) {
    if (!queueRef.current?.releaseResult(id)) return;
    if (file) detailsRef.current.delete(file);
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
    const outputs = collectRasterImageArchiveOutputs(snapshot);
    if (outputs.length < 2) return;
    archiveControllerRef.current?.abort();
    const controller = new AbortController();
    archiveControllerRef.current = controller;
    setPackaging(true);
    setError(null);
    const result = await executor.execute(createRequest(outputs), {
      signal: controller.signal,
    });
    if (controller.signal.aborted) return;
    archiveControllerRef.current = null;
    setPackaging(false);
    if (!result.ok) {
      setError(locale === "en" ? result.error.message : archiveFailed);
      return;
    }
    downloadImageBlob(result.value.blob, result.value.fileName);
    toast.success(downloaded);
  }

  return {
    archiveControllerRef,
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
    progressPercent: Math.round((snapshot?.summary.progress ?? 0) * 100),
    queueRef,
    releaseResult,
    removeFile,
    resetQueue,
    retainedSucceeded:
      snapshot?.items.filter((item) => item.output !== null).length ?? 0,
    running: snapshot?.status === "running",
    selectFiles,
    setError,
    singleOutput,
    singleResultUrl,
    snapshot,
    sourceUrl,
    start,
    totalInputBytes: files.reduce((total, file) => total + file.size, 0),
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
      <input
        ref={fileInputRef}
        className="sr-only"
        type="file"
        multiple
        accept="image/png,image/jpeg,image/webp"
        aria-label={copy.choose}
        onChange={onChoose}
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
                  onClick={() => onRemove(index)}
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
    <li className="min-w-0 rounded-md border p-3">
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
    </li>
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
    <div className="text-muted-foreground flex min-h-72 flex-col items-center justify-center gap-2 text-center text-sm">
      <FileImage className="size-8" />
      {message}
    </div>
  );
}
