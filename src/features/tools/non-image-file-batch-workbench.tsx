"use client";

import { Clipboard, Download, Play, Square, Trash2 } from "lucide-react";
import * as React from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { FileBatchArtifactContract } from "@/lib/tools/file-batch/artifact-contract";
import {
  minimumNonImageFileBatchItems,
  type NonImageFileBatchReportItemBase,
} from "@/lib/tools/file-batch/non-image-contract";
import type {
  FileBatchItemSnapshot,
  FileBatchLimits,
  FileBatchOutput,
  FileBatchProcessorContext,
  FileBatchSnapshot,
} from "@/lib/tools/file-batch/types";
import type { Locale } from "@/lib/i18n/config";
import type { ToolExecutionResult } from "@/lib/tools/types";
import {
  FileBatchControlGroup,
  FileBatchFilePicker,
  FileBatchProgressMeter,
  FileBatchResultItem,
  FileBatchSelectedFileList,
  FileBatchSelectionSummary,
  FileBatchValidationHint,
} from "./file-batch-workbench/slots";
import { useFileBatchWorkbench } from "./file-batch-workbench/use-file-batch-workbench";
import { copyText, downloadText } from "./text/text-tool-shared";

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
  artifactContract: FileBatchArtifactContract<TResult, TArtifact>;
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
  const workbench = useFileBatchWorkbench<TResult, TArtifact>({
    limits,
    concurrency,
    minimumItems: minimumNonImageFileBatchItems,
    validationCopy: copy,
    resetKey,
    onHasContentChange,
  });

  async function run(config: RunNonImageFileBatch<TResult, TArtifact>) {
    if (
      workbench.running ||
      workbench.files.length < minimumNonImageFileBatchItems
    )
      return;
    const startedAt = Date.now();
    const started = workbench.startQueue({
      process: config.process,
      localizeQueueError: (error) =>
        locale === "en" ? error.message : copy.queueFailed,
    });
    if (!started) return;
    const finalSnapshot = await started.completed;
    if (workbench.queueRef.current !== started.queue) return;
    const nextArtifact = config.artifactContract.create({
      snapshot: finalSnapshot,
      resultAt: started.resultAt,
    });
    if (!nextArtifact.ok) {
      workbench.setError(
        locale === "en" ? nextArtifact.error.message : copy.queueFailed,
      );
      return;
    }
    workbench.setArtifact(nextArtifact.value);
    await config.onCompleted?.(startedAt, nextArtifact.value);
  }

  return {
    artifact: workbench.artifact,
    clear: workbench.clear,
    cancelAll: workbench.cancelAll,
    disposeResults: workbench.disposeResults,
    error: workbench.error,
    files: workbench.files,
    removeFile: workbench.removeFile,
    resultAt: workbench.resultAt,
    run,
    running: workbench.running,
    selectFiles: workbench.selectFiles,
    snapshot: workbench.snapshot,
    totalInputBytes: workbench.totalInputBytes,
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
      <FileBatchFilePicker
        inputRef={inputRef}
        ariaLabel={labels.choose}
        chooseLabel={labels.chooseButton}
        replaceLabel={labels.replace}
        hasSelection={files.length > 0}
        disabled={running}
        onChange={(event) => {
          onSelectFiles(Array.from(event.target.files ?? []));
          event.target.value = "";
        }}
      />
      {files.length ? (
        <>
          <FileBatchSelectionSummary
            className="mt-3 flex flex-wrap gap-2"
            selectedLabel={labels.selected(
              files.length,
              number.format(totalInputBytes),
            )}
            badgeLabels={badgeLabels}
          />
          <FileBatchSelectedFileList
            className="mt-3 max-h-72 space-y-2 overflow-y-auto rounded-md border p-2"
            ariaLabel={labels.selectedFiles}
            files={files}
            number={number}
            running={running}
            removeLabel={labels.remove}
            onRemove={onRemoveFile}
          />
          <FileBatchControlGroup className="mt-3 flex flex-wrap gap-2">
            <Button onClick={onStart} disabled={running}>
              <Play /> {labels.start}
            </Button>
            <Button variant="outline" onClick={onCancel} disabled={!running}>
              <Square /> {labels.cancel}
            </Button>
            <Button variant="ghost" onClick={onClear} disabled={running}>
              <Trash2 /> {labels.clear}
            </Button>
          </FileBatchControlGroup>
        </>
      ) : (
        <p className="text-muted-foreground mt-4 text-sm leading-6">
          {labels.empty}
        </p>
      )}
      <FileBatchValidationHint
        variant="compact"
        className="mt-3"
        message={error}
      />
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
    <FileBatchProgressMeter
      snapshot={snapshot}
      progressLabel={progressLabel}
      summaryLabel={summaryLabel}
      progressPercent={Math.round(snapshot.summary.progress * 100)}
    />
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
    <FileBatchResultItem className="rounded-md border p-3 text-xs">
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
    </FileBatchResultItem>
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
