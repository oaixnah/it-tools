"use client";

import {
  Clipboard,
  Download,
  FileSearch,
  FileUp,
  Play,
  ShieldCheck,
  Square,
  Trash2,
  X,
} from "lucide-react";
import * as React from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { createInMemoryFileBatch } from "@/lib/tools/file-batch/queue";
import type {
  FileBatchQueue,
  FileBatchSnapshot,
} from "@/lib/tools/file-batch/types";
import {
  createFileTypeBatchManifest,
  fileTypeBatchConcurrency,
  maximumFileTypeBatchInputBytes,
  maximumFileTypeBatchInputBytesPerItem,
  maximumFileTypeBatchItems,
  maximumFileTypeBatchOutputBytesPerItem,
  maximumFileTypeBatchRetainedOutputBytes,
  type FileTypeBatchManifestArtifact,
  type FileTypeBatchReportItem,
} from "@/lib/tools/file-inspection/file-type-batch";
import type {
  FileTypeConsistency,
  FileTypeInspectionResult,
  FileTypeWorkerRequest,
} from "@/lib/tools/file-inspection/types";
import type { Locale } from "@/lib/i18n/config";
import type { ToolError, ToolExecutor } from "@/lib/tools/types";
import { copyText, downloadText } from "../text/text-tool-shared";

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    choose: zh ? "选择文件类型批次" : "Choose file type batch",
    chooseButton: zh ? "选择 2–100 个文件" : "Choose 2–100 files",
    replace: zh ? "重新选择文件" : "Replace files",
    inputTitle: zh ? "本地文件批次" : "Local file batch",
    inputDescription: zh
      ? "每个文件只读取最多 64 KiB 文件头；单项和整批均受 100 MiB 预算限制。"
      : "Only up to 64 KiB of each file header is read; both each item and the batch are bounded by a 100 MiB budget.",
    empty: zh
      ? "选择 2–100 个任意类型文件；文件只保留在当前页面内存中。"
      : "Choose 2–100 files of any type. Files stay only in current page memory.",
    selected: (count: number, bytes: string) =>
      zh
        ? `${count} 个文件 · ${bytes} 字节`
        : `${count} files · ${bytes} bytes`,
    concurrency: zh
      ? `并发 ${fileTypeBatchConcurrency}`
      : `${fileTypeBatchConcurrency} concurrent`,
    selectedFiles: zh ? "已选择的文件类型批次" : "Selected file type batch",
    remove: (name: string) => (zh ? `移除 ${name}` : `Remove ${name}`),
    start: zh ? "批量检查文件类型" : "Inspect file type batch",
    cancel: zh ? "取消全部" : "Cancel all",
    clear: zh ? "清空批次" : "Clear batch",
    tooFew: zh
      ? "批量模式至少需要 2 个文件；单个文件请使用“单文件”输入类型。"
      : 'Batch mode needs at least 2 files. Use the "Single file" input type for one file.',
    tooMany: zh
      ? `每批最多 ${maximumFileTypeBatchItems} 个文件。`
      : `A batch can contain at most ${maximumFileTypeBatchItems} files.`,
    fileTooLarge: zh
      ? "每个批次文件不能超过 100 MiB。"
      : "Each batch file must not exceed 100 MiB.",
    batchTooLarge: zh
      ? "批量文件总大小不能超过 100 MiB。"
      : "Batch files must not exceed 100 MiB in total.",
    queueFailed: zh
      ? "无法创建安全批次，请检查文件名和资源限制。"
      : "The safe batch could not be created. Check file names and resource limits.",
    resultTitle: zh ? "批量文件类型报告" : "Batch file type report",
    resultDescription: zh
      ? "Magic Number 是主要证据；扩展名和浏览器 MIME 仅用于比较。"
      : "Magic Number is the primary evidence; extension and browser MIME are compared only.",
    noResults: zh
      ? "开始后可在这里查看逐项进度、声明冲突和检查报告。"
      : "Start the batch to see per-file progress, claim conflicts, and reports.",
    progress: zh ? "批量进度" : "Batch progress",
    summary: (succeeded: number, failed: number, cancelled: number) =>
      zh
        ? `成功 ${succeeded} · 失败 ${failed} · 已取消 ${cancelled}`
        : `${succeeded} succeeded · ${failed} failed · ${cancelled} cancelled`,
    conflicts: (count: number) =>
      zh
        ? `声明冲突 ${count}`
        : `${count} claim conflict${count === 1 ? "" : "s"}`,
    statuses: {
      queued: zh ? "等待" : "Queued",
      running: zh ? "处理中" : "Running",
      succeeded: zh ? "成功" : "Succeeded",
      failed: zh ? "失败" : "Failed",
      cancelled: zh ? "已取消" : "Cancelled",
    } satisfies Record<FileBatchSnapshot["items"][number]["status"], string>,
    consistency: {
      matched: zh ? "声明一致" : "Claims match",
      conflict: zh ? "声明冲突" : "Claims conflict",
      "magic-only": zh ? "仅 Magic 可识别" : "Magic only",
      unverified: zh ? "声明未经验证" : "Claims unverified",
      ambiguous: zh ? "Magic 结果不唯一" : "Ambiguous magic",
      unknown: zh ? "未知类型" : "Unknown type",
    } satisfies Record<FileTypeConsistency, string>,
    unknown: zh ? "未知类型" : "Unknown type",
    diagnostics: zh ? "诊断" : "diagnostics",
    downloadItem: (name: string) =>
      zh ? `下载 ${name} 的 JSON 报告` : `Download JSON report for ${name}`,
    copyManifest: zh ? "复制总清单" : "Copy manifest",
    downloadManifest: zh ? "下载总清单" : "Download manifest",
    privacy: zh
      ? "文件名、原始字节和检查报告不上传、不记录、不持久化；总清单仅在你主动复制或下载时带出。"
      : "File names, raw bytes, and reports are never uploaded, logged, or persisted; the manifest leaves only when you explicitly copy or download it.",
  };
}

function itemDownloadName(ordinal: number) {
  return `it-tools-file-type-batch-${String(ordinal).padStart(3, "0")}.json`;
}

function localizeItemError(error: ToolError | undefined, locale: Locale) {
  if (!error)
    return locale === "zh" ? "文件检查失败。" : "File inspection failed.";
  if (locale === "en") return error.message;
  if (error.code === "CANCELLED") return "文件检查已取消。";
  if (error.code === "LIMIT_EXCEEDED") return "文件或执行时间超过安全限制。";
  if (error.path === "file") return "无法读取所选文件。";
  return "文件检查失败。";
}

export function FileTypeBatch({
  locale,
  executor,
}: {
  locale: Locale;
  executor: ToolExecutor<FileTypeWorkerRequest, FileTypeInspectionResult>;
}) {
  const copy = copyFor(locale);
  const number = new Intl.NumberFormat(locale === "zh" ? "zh-CN" : "en");
  const inputRef = React.useRef<HTMLInputElement>(null);
  const queueRef = React.useRef<FileBatchQueue | null>(null);
  const unsubscribeRef = React.useRef<(() => void) | null>(null);
  const resultsRef = React.useRef(new Map<File, FileTypeInspectionResult>());
  const [files, setFiles] = React.useState<File[]>([]);
  const [snapshot, setSnapshot] = React.useState<FileBatchSnapshot | null>(
    null,
  );
  const [artifact, setArtifact] =
    React.useState<FileTypeBatchManifestArtifact | null>(null);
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
    },
    [],
  );

  const running = snapshot?.status === "running";
  const totalInputBytes = files.reduce((sum, file) => sum + file.size, 0);

  function selectFiles(next: readonly File[]) {
    disposeResults();
    if (next.length < 2) {
      setFiles([]);
      setError(copy.tooFew);
      return;
    }
    if (next.length > maximumFileTypeBatchItems) {
      setFiles([]);
      setError(copy.tooMany);
      return;
    }
    if (
      next.some((file) => file.size > maximumFileTypeBatchInputBytesPerItem)
    ) {
      setFiles([]);
      setError(copy.fileTooLarge);
      return;
    }
    const bytes = next.reduce((sum, file) => sum + file.size, 0);
    if (bytes > maximumFileTypeBatchInputBytes) {
      setFiles([]);
      setError(copy.batchTooLarge);
      return;
    }
    setFiles([...next]);
  }

  function chooseFiles(event: React.ChangeEvent<HTMLInputElement>) {
    selectFiles(Array.from(event.target.files ?? []));
    event.target.value = "";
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

  function createReportItems(finalSnapshot: FileBatchSnapshot) {
    return finalSnapshot.items.map((item, index): FileTypeBatchReportItem => {
      const result = resultsRef.current.get(files[index]!);
      return {
        ordinal: index + 1,
        fileName: item.input.fileName,
        byteLength: item.input.bytes,
        status: item.status,
        ...(result ? { report: result.report } : {}),
        ...(item.error ? { errorCode: item.error.code } : {}),
      };
    });
  }

  async function start() {
    if (running || files.length < 2) return;
    disposeResults();
    const queue = createInMemoryFileBatch(
      files,
      async (file, context) => {
        const result = await executor.execute(
          { task: "file-type", file },
          {
            signal: context.signal,
            onProgress: (progress) => context.reportProgress(progress),
          },
        );
        if (!result.ok) return result;
        resultsRef.current.set(file, result.value);
        const ordinal = files.indexOf(file) + 1;
        return {
          ok: true,
          value: {
            blob: new Blob([`${result.value.reportJson}\n`], {
              type: "application/json",
            }),
            fileName: itemDownloadName(ordinal),
            mediaType: "application/json",
          },
        };
      },
      {
        concurrency: fileTypeBatchConcurrency,
        limits: {
          maximumItems: maximumFileTypeBatchItems,
          maximumInputBytesPerItem: maximumFileTypeBatchInputBytesPerItem,
          maximumInputBytesTotal: maximumFileTypeBatchInputBytes,
          maximumOutputBytesPerItem: maximumFileTypeBatchOutputBytesPerItem,
          maximumRetainedOutputBytes: maximumFileTypeBatchRetainedOutputBytes,
        },
      },
    );
    if (!queue.ok) {
      setError(locale === "en" ? queue.error.message : copy.queueFailed);
      return;
    }
    queueRef.current = queue.value;
    unsubscribeRef.current = queue.value.subscribe(setSnapshot);
    const finalSnapshot = await queue.value.run();
    if (queueRef.current !== queue.value) return;
    const manifest = createFileTypeBatchManifest({
      items: createReportItems(finalSnapshot),
    });
    if (!manifest.ok) {
      setError(locale === "en" ? manifest.error.message : copy.queueFailed);
      return;
    }
    setArtifact(manifest.value);
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
      <Card>
        <CardHeader>
          <CardTitle>{copy.inputTitle}</CardTitle>
          <CardDescription>{copy.inputDescription}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <input
            ref={inputRef}
            className="sr-only"
            type="file"
            multiple
            aria-label={copy.choose}
            onChange={chooseFiles}
          />
          <Button
            className="w-full"
            variant="outline"
            onClick={() => inputRef.current?.click()}
            disabled={running}
          >
            <FileUp /> {files.length ? copy.replace : copy.chooseButton}
          </Button>
          {files.length ? (
            <>
              <div className="flex flex-wrap gap-2">
                <Badge variant="local">
                  {copy.selected(files.length, number.format(totalInputBytes))}
                </Badge>
                <Badge variant="outline">{copy.concurrency}</Badge>
              </div>
              <ul
                className="max-h-72 space-y-2 overflow-y-auto rounded-md border p-2"
                aria-label={copy.selectedFiles}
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
              <div className="flex flex-wrap gap-2">
                <Button onClick={() => void start()} disabled={running}>
                  <Play /> {copy.start}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => queueRef.current?.cancelAll()}
                  disabled={!running}
                >
                  <Square /> {copy.cancel}
                </Button>
                <Button variant="ghost" onClick={clear} disabled={running}>
                  <Trash2 /> {copy.clear}
                </Button>
              </div>
            </>
          ) : (
            <p className="text-muted-foreground text-sm">{copy.empty}</p>
          )}
          {error ? (
            <p role="alert" className="text-destructive text-sm">
              {error}
            </p>
          ) : null}
          <p className="flex items-start gap-2 text-xs text-emerald-700 dark:text-emerald-300">
            <ShieldCheck className="mt-0.5 size-4 shrink-0" />
            {copy.privacy}
          </p>
        </CardContent>
      </Card>

      <Card aria-live="polite">
        <CardHeader>
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle>{copy.resultTitle}</CardTitle>
            {artifact ? (
              <Badge variant="outline">
                {copy.conflicts(
                  artifact.manifest.summary.consistencyCounts.conflict,
                )}
              </Badge>
            ) : null}
          </div>
          <CardDescription>{copy.resultDescription}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            {snapshot ? (
              <span className="text-muted-foreground mr-auto text-xs">
                {copy.summary(
                  snapshot.summary.succeeded,
                  snapshot.summary.failed,
                  snapshot.summary.cancelled,
                )}
              </span>
            ) : (
              <span className="mr-auto" />
            )}
            <Button
              size="sm"
              variant="outline"
              disabled={!artifact}
              onClick={() => void copyText(artifact?.text ?? "", locale)}
            >
              <Clipboard /> {copy.copyManifest}
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={!artifact}
              onClick={() =>
                artifact && downloadText(artifact.text, artifact.downloadName)
              }
            >
              <Download /> {copy.downloadManifest}
            </Button>
          </div>
          {snapshot ? (
            <>
              <div className="space-y-2">
                <div className="text-muted-foreground flex justify-between gap-2 text-xs">
                  <span>{copy.progress}</span>
                  <span>{Math.round(snapshot.summary.progress * 100)}%</span>
                </div>
                <progress
                  className="accent-primary h-2 w-full"
                  aria-label={copy.progress}
                  value={snapshot.summary.progress}
                  max={1}
                />
              </div>
              <ul className="mt-3 space-y-2" aria-label={copy.resultTitle}>
                {snapshot.items.map((item, index) => {
                  const result = resultsRef.current.get(files[index]!);
                  const primary = result?.report.magic.matches[0];
                  return (
                    <li key={item.id} className="rounded-md border p-3 text-xs">
                      <div className="flex min-w-0 items-start gap-2">
                        <span className="text-muted-foreground w-7 shrink-0 text-right font-mono">
                          {index + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className="truncate font-mono"
                              title={item.input.fileName}
                            >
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
                              {copy.statuses[item.status]}
                            </Badge>
                            {result ? (
                              <Badge
                                variant={
                                  result.report.consistency === "matched"
                                    ? "local"
                                    : "outline"
                                }
                              >
                                {copy.consistency[result.report.consistency]}
                              </Badge>
                            ) : null}
                          </div>
                          {result ? (
                            <p className="text-muted-foreground mt-2">
                              {primary
                                ? `${primary.label} · ${primary.mime}`
                                : copy.unknown}
                              {result.report.diagnostics.length
                                ? ` · ${result.report.diagnostics.length} ${copy.diagnostics}`
                                : ""}
                            </p>
                          ) : item.error ? (
                            <p className="mt-2 text-red-600 dark:text-red-400">
                              {localizeItemError(item.error, locale)}
                            </p>
                          ) : null}
                        </div>
                        <Button
                          size="icon"
                          variant="ghost"
                          disabled={!result}
                          aria-label={copy.downloadItem(item.input.fileName)}
                          onClick={() =>
                            result &&
                            downloadText(
                              result.reportJson,
                              itemDownloadName(index + 1),
                              "application/json;charset=utf-8",
                            )
                          }
                        >
                          <Download />
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </>
          ) : (
            <div className="text-muted-foreground flex min-h-56 flex-col items-center justify-center gap-2 text-center text-sm">
              <FileSearch className="size-8" />
              {copy.noResults}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
