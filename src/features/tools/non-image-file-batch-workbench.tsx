"use client";

import {
  Clipboard,
  Download,
  FileUp,
  Play,
  Square,
  Trash2,
  X,
} from "lucide-react";
import * as React from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { createInMemoryFileBatch } from "@/lib/tools/file-batch/queue";
import {
  minimumNonImageFileBatchItems,
  type NonImageFileBatchReportItemBase,
} from "@/lib/tools/file-batch/non-image-contract";
import type {
  FileBatchItemSnapshot,
  FileBatchLimits,
  FileBatchOutput,
  FileBatchProcessorContext,
  FileBatchQueue,
  FileBatchSnapshot,
} from "@/lib/tools/file-batch/types";
import type { Locale } from "@/lib/i18n/config";
import type { ToolExecutionResult } from "@/lib/tools/types";
import { copyText, downloadText } from "./text/text-tool-shared";
import { ToolErrorAlert } from "./tool-feedback-shared";

export interface NonImageFileBatchArtifact {
  text: string;
  downloadName: string;
}

export interface NonImageFileBatchValidationCopy {
  tooFew: string;
  tooMany: string;
  fileTooLarge: string;
  batchTooLarge: string;
  queueFailed: string;
}

interface ProcessedFileBatchItem<TResult> {
  result: TResult;
  output: FileBatchOutput;
}

interface RunNonImageFileBatch<TResult, TArtifact> {
  process(
    file: File,
    context: FileBatchProcessorContext,
    ordinal: number,
  ): Promise<ToolExecutionResult<ProcessedFileBatchItem<TResult>>>;
  createArtifact(
    snapshot: FileBatchSnapshot,
    resultAt: (index: number) => TResult | undefined,
  ): ToolExecutionResult<TArtifact>;
  onCompleted?(startedAt: number, artifact: TArtifact): Promise<void> | void;
}

export function useNonImageFileBatchWorkbench<
  TResult,
  TArtifact extends NonImageFileBatchArtifact,
>({
  limits,
  concurrency,
  copy,
  locale,
  resetKey,
  onHasContentChange,
}: {
  limits: FileBatchLimits;
  concurrency: number;
  copy: NonImageFileBatchValidationCopy;
  locale: Locale;
  resetKey?: string;
  onHasContentChange?(hasContent: boolean): void;
}) {
  const queueRef = React.useRef<FileBatchQueue | null>(null);
  const unsubscribeRef = React.useRef<(() => void) | null>(null);
  const resultsRef = React.useRef(new Map<File, TResult>());
  const previousResetKeyRef = React.useRef(resetKey);
  const [files, setFiles] = React.useState<File[]>([]);
  const [snapshot, setSnapshot] = React.useState<FileBatchSnapshot | null>(
    null,
  );
  const [artifact, setArtifact] = React.useState<TArtifact | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const disposeResults = React.useCallback(() => {
    unsubscribeRef.current?.();
    unsubscribeRef.current = null;
    queueRef.current?.dispose();
    queueRef.current = null;
    resultsRef.current.clear();
    setSnapshot(null);
    setArtifact(null);
    setError(null);
  }, []);

  React.useEffect(
    () => () => {
      unsubscribeRef.current?.();
      queueRef.current?.dispose();
      onHasContentChange?.(false);
    },
    [onHasContentChange],
  );

  React.useEffect(() => {
    if (previousResetKeyRef.current === resetKey) return;
    previousResetKeyRef.current = resetKey;
    disposeResults();
  }, [disposeResults, resetKey]);

  React.useEffect(() => {
    onHasContentChange?.(files.length > 0 || snapshot !== null);
  }, [files.length, onHasContentChange, snapshot]);

  const running = snapshot?.status === "running";
  const totalInputBytes = files.reduce((sum, file) => sum + file.size, 0);

  function selectFiles(next: readonly File[]) {
    disposeResults();
    if (next.length < minimumNonImageFileBatchItems) {
      setFiles([]);
      setError(copy.tooFew);
      return;
    }
    if (next.length > limits.maximumItems) {
      setFiles([]);
      setError(copy.tooMany);
      return;
    }
    if (next.some((file) => file.size > limits.maximumInputBytesPerItem)) {
      setFiles([]);
      setError(copy.fileTooLarge);
      return;
    }
    const bytes = next.reduce((sum, file) => sum + file.size, 0);
    if (bytes > limits.maximumInputBytesTotal) {
      setFiles([]);
      setError(copy.batchTooLarge);
      return;
    }
    setFiles([...next]);
  }

  function removeFile(index: number) {
    const next = files.filter((_, candidate) => candidate !== index);
    if (next.length === 1) {
      setFiles([]);
      disposeResults();
      setError(copy.tooFew);
      return;
    }
    setFiles(next);
    disposeResults();
  }

  function clear() {
    disposeResults();
    setFiles([]);
  }

  async function run(config: RunNonImageFileBatch<TResult, TArtifact>) {
    if (running || files.length < minimumNonImageFileBatchItems) return;
    disposeResults();
    const startedAt = Date.now();
    const runFiles = [...files];
    const ordinals = new Map(
      runFiles.map((file, index) => [file, index + 1] as const),
    );
    const queue = createInMemoryFileBatch(
      runFiles,
      async (file, context) => {
        const processed = await config.process(
          file,
          context,
          ordinals.get(file) ?? 0,
        );
        if (!processed.ok) return processed;
        resultsRef.current.set(file, processed.value.result);
        return { ok: true, value: processed.value.output };
      },
      { concurrency, limits },
    );
    if (!queue.ok) {
      setError(locale === "en" ? queue.error.message : copy.queueFailed);
      return;
    }
    queueRef.current = queue.value;
    unsubscribeRef.current = queue.value.subscribe(setSnapshot);
    const finalSnapshot = await queue.value.run();
    if (queueRef.current !== queue.value) return;
    const nextArtifact = config.createArtifact(finalSnapshot, (index) =>
      resultsRef.current.get(runFiles[index]!),
    );
    if (!nextArtifact.ok) {
      setError(locale === "en" ? nextArtifact.error.message : copy.queueFailed);
      return;
    }
    setArtifact(nextArtifact.value);
    await config.onCompleted?.(startedAt, nextArtifact.value);
  }

  return {
    artifact,
    clear,
    cancelAll: () => queueRef.current?.cancelAll(),
    disposeResults,
    error,
    files,
    removeFile,
    resultAt: (index: number) => resultsRef.current.get(files[index]!),
    run,
    running,
    selectFiles,
    snapshot,
    totalInputBytes,
  };
}

export function commonNonImageFileBatchCopy(locale: Locale) {
  const zh = locale === "zh";
  return {
    chooseButton: zh ? "选择 2–100 个文件" : "Choose 2–100 files",
    replace: zh ? "重新选择文件" : "Replace files",
    selected: (count: number, bytes: string) =>
      zh
        ? `${count} 个文件 · ${bytes} 字节`
        : `${count} files · ${bytes} bytes`,
    concurrency: (count: number) =>
      zh ? `并发 ${count}` : `${count} concurrent`,
    remove: (name: string) => (zh ? `移除 ${name}` : `Remove ${name}`),
    cancel: zh ? "取消全部" : "Cancel all",
    clear: zh ? "清空批次" : "Clear batch",
    progress: zh ? "批量进度" : "Batch progress",
    summary: (succeeded: number, failed: number, cancelled: number) =>
      zh
        ? `成功 ${succeeded} · 失败 ${failed} · 已取消 ${cancelled}`
        : `${succeeded} succeeded · ${failed} failed · ${cancelled} cancelled`,
    statuses: {
      queued: zh ? "等待" : "Queued",
      running: zh ? "处理中" : "Running",
      succeeded: zh ? "成功" : "Succeeded",
      failed: zh ? "失败" : "Failed",
      cancelled: zh ? "已取消" : "Cancelled",
    } satisfies Record<FileBatchItemSnapshot["status"], string>,
    copyManifest: zh ? "复制清单" : "Copy manifest",
    downloadManifest: zh ? "下载清单" : "Download manifest",
  };
}

export function NonImageFileBatchSelection({
  locale,
  files,
  running,
  totalInputBytes,
  labels,
  badgeLabels,
  error,
  footer,
  onSelectFiles,
  onRemoveFile,
  onStart,
  onCancel,
  onClear,
}: {
  locale: Locale;
  files: readonly File[];
  running: boolean;
  totalInputBytes: number;
  labels: {
    choose: string;
    chooseButton: string;
    replace: string;
    selected(count: number, bytes: string): string;
    selectedFiles: string;
    remove(name: string): string;
    start: string;
    cancel: string;
    clear: string;
    empty: string;
  };
  badgeLabels: readonly string[];
  error: string | null;
  footer?: React.ReactNode;
  onSelectFiles(files: readonly File[]): void;
  onRemoveFile(index: number): void;
  onStart(): void;
  onCancel(): void;
  onClear(): void;
}) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const number = new Intl.NumberFormat(locale === "zh" ? "zh-CN" : "en");
  return (
    <>
      <input
        ref={inputRef}
        className="sr-only"
        type="file"
        multiple
        aria-label={labels.choose}
        onChange={(event) => {
          onSelectFiles(Array.from(event.target.files ?? []));
          event.target.value = "";
        }}
      />
      <Button
        className="w-full"
        variant="outline"
        onClick={() => inputRef.current?.click()}
        disabled={running}
      >
        <FileUp /> {files.length ? labels.replace : labels.chooseButton}
      </Button>
      {files.length ? (
        <>
          <div className="mt-3 flex flex-wrap gap-2">
            <Badge variant="local">
              {labels.selected(files.length, number.format(totalInputBytes))}
            </Badge>
            {badgeLabels.map((label) => (
              <Badge key={label} variant="outline">
                {label}
              </Badge>
            ))}
          </div>
          <ul
            className="mt-3 max-h-72 space-y-2 overflow-y-auto rounded-md border p-2"
            aria-label={labels.selectedFiles}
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
                  aria-label={labels.remove(file.name)}
                  onClick={() => onRemoveFile(index)}
                >
                  <X />
                </Button>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button onClick={onStart} disabled={running}>
              <Play /> {labels.start}
            </Button>
            <Button variant="outline" onClick={onCancel} disabled={!running}>
              <Square /> {labels.cancel}
            </Button>
            <Button variant="ghost" onClick={onClear} disabled={running}>
              <Trash2 /> {labels.clear}
            </Button>
          </div>
        </>
      ) : (
        <p className="text-muted-foreground mt-4 text-sm leading-6">
          {labels.empty}
        </p>
      )}
      {error ? (
        <ToolErrorAlert variant="compact" className="mt-3">
          {error}
        </ToolErrorAlert>
      ) : null}
      {footer}
    </>
  );
}

export function NonImageFileBatchManifestActions({
  locale,
  artifact,
  copyLabel,
  downloadLabel,
  variant = "ghost",
}: {
  locale: Locale;
  artifact: NonImageFileBatchArtifact | null;
  copyLabel: string;
  downloadLabel: string;
  variant?: "ghost" | "outline";
}) {
  return (
    <>
      <Button
        size="sm"
        variant={variant}
        disabled={!artifact}
        onClick={() => void copyText(artifact?.text ?? "", locale)}
      >
        <Clipboard /> {copyLabel}
      </Button>
      <Button
        size="sm"
        variant={variant}
        disabled={!artifact}
        onClick={() =>
          artifact && downloadText(artifact.text, artifact.downloadName)
        }
      >
        <Download /> {downloadLabel}
      </Button>
    </>
  );
}

export function NonImageFileBatchProgress({
  snapshot,
  progressLabel,
  summaryLabel,
}: {
  snapshot: FileBatchSnapshot;
  progressLabel: string;
  summaryLabel: string;
}) {
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span>
          {progressLabel}: {Math.round(snapshot.summary.progress * 100)}%
        </span>
        <span className="text-muted-foreground">{summaryLabel}</span>
      </div>
      <progress
        className="accent-primary h-2 w-full"
        aria-label={progressLabel}
        value={snapshot.summary.progress}
        max={1}
      />
    </div>
  );
}

export function NonImageFileBatchResultRow({
  item,
  index,
  statusLabel,
  badges,
  children,
  downloadLabel,
  onDownload,
}: {
  item: FileBatchItemSnapshot;
  index: number;
  statusLabel: string;
  badges?: React.ReactNode;
  children?: React.ReactNode;
  downloadLabel: string;
  onDownload?: () => void;
}) {
  return (
    <li className="rounded-md border p-3 text-xs">
      <div className="flex min-w-0 items-start gap-2">
        <span className="text-muted-foreground w-7 shrink-0 text-right font-mono">
          {index + 1}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="truncate font-mono" title={item.input.fileName}>
              {item.input.fileName}
            </span>
            <Badge
              variant="outline"
              className={
                item.status === "failed"
                  ? "border-red-500/40 text-red-700 dark:text-red-300"
                  : undefined
              }
            >
              {statusLabel}
            </Badge>
            {badges}
          </div>
          {children}
        </div>
        <Button
          size="icon"
          variant="ghost"
          disabled={!onDownload}
          aria-label={downloadLabel}
          onClick={onDownload}
        >
          <Download />
        </Button>
      </div>
    </li>
  );
}

export function createBatchReportItemBase(
  item: FileBatchItemSnapshot,
  index: number,
): NonImageFileBatchReportItemBase {
  return {
    ordinal: index + 1,
    fileName: item.input.fileName,
    byteLength: item.input.bytes,
    status: item.status,
    ...(item.error ? { errorCode: item.error.code } : {}),
  };
}
