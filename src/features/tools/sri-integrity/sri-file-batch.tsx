"use client";

import {
  Clipboard,
  Download,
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
import { createInMemoryFileBatch } from "@/lib/tools/file-batch/queue";
import type {
  FileBatchQueue,
  FileBatchSnapshot,
} from "@/lib/tools/file-batch/types";
import { hashFileByteLimit } from "@/lib/tools/hash-hmac/transform";
import type { Locale } from "@/lib/i18n/config";
import {
  createSriBatchManifest,
  maximumSriBatchInputBytes,
  maximumSriBatchItems,
  maximumSriBatchRetainedOutputBytes,
  sriBatchConcurrency,
  type SriBatchManifestArtifact,
  type SriBatchReportItem,
} from "@/lib/tools/sri-integrity/batch";
import type {
  SriAlgorithm,
  SriRequest,
  SriResult,
} from "@/lib/tools/sri-integrity/types";
import type { ToolError, ToolExecutor } from "@/lib/tools/types";
import { copyText, downloadText } from "../text/text-tool-shared";

export interface SriBatchCompletion {
  total: number;
  succeeded: number;
  failed: number;
  cancelled: number;
  inputBytes: number;
}

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    choose: zh ? "选择 SRI 批量文件" : "Choose SRI batch files",
    chooseButton: zh ? "选择 2–100 个文件" : "Choose 2–100 files",
    replace: zh ? "重新选择文件" : "Replace files",
    empty: zh
      ? "选择任意类型文件；单个最大 50 MiB，整批最大 100 MiB。文件只保留在当前页面内存中。"
      : "Choose files of any type, up to 50 MiB each and 100 MiB total. Files stay only in current page memory.",
    selected: (count: number, bytes: string) =>
      zh
        ? `${count} 个文件 · ${bytes} 字节`
        : `${count} files · ${bytes} bytes`,
    concurrency: zh
      ? `并发 ${sriBatchConcurrency}`
      : `${sriBatchConcurrency} concurrent`,
    algorithms: (values: readonly SriAlgorithm[]) =>
      zh ? `算法 ${values.join(" / ")}` : `Algorithms ${values.join(" / ")}`,
    selectedFiles: zh ? "已选择的 SRI 批量文件" : "Selected SRI batch files",
    remove: (name: string) => (zh ? `移除 ${name}` : `Remove ${name}`),
    start: zh ? "批量生成 metadata" : "Generate batch metadata",
    cancel: zh ? "取消全部" : "Cancel all",
    clear: zh ? "清空批次" : "Clear batch",
    tooFew: zh
      ? "批量模式至少需要 2 个文件；单个文件请使用“文件”输入类型。"
      : 'Batch mode needs at least 2 files. Use the "File" input type for one file.',
    tooMany: zh
      ? `每批最多 ${maximumSriBatchItems} 个文件。`
      : `A batch can contain at most ${maximumSriBatchItems} files.`,
    fileTooLarge: zh
      ? "每个文件不能超过 50 MiB。"
      : "Each file must not exceed 50 MiB.",
    batchTooLarge: zh
      ? "批量文件总大小不能超过 100 MiB。"
      : "Batch files must not exceed 100 MiB in total.",
    queueFailed: zh
      ? "无法创建安全批次，请检查文件名和资源限制。"
      : "The safe batch could not be created. Check file names and resource limits.",
    results: zh ? "批量 SRI 结果" : "Batch SRI results",
    noResults: zh
      ? "开始后可在这里查看逐项进度、部分失败和 SRI metadata。"
      : "Start the batch to see per-file progress, partial failures, and SRI metadata.",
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
    } satisfies Record<FileBatchSnapshot["items"][number]["status"], string>,
    downloadItem: (name: string) =>
      zh ? `下载 ${name} 的 SRI metadata` : `Download SRI metadata for ${name}`,
    copyManifest: zh ? "复制清单" : "Copy manifest",
    downloadManifest: zh ? "下载清单" : "Download manifest",
    fileReadError: zh ? "无法读取此文件。" : "The file could not be read.",
    localNotice: zh
      ? "文件和 SRI 结果只保留在当前页面内存中；清单仅在你主动复制或下载时带出。"
      : "Files and SRI results stay only in current page memory; the manifest leaves only when you explicitly copy or download it.",
  };
}

function cancelledResult() {
  return {
    ok: false as const,
    error: { code: "CANCELLED" as const, message: "Processing cancelled." },
  };
}

function itemDownloadName(ordinal: number) {
  return `it-tools-sri-batch-${String(ordinal).padStart(3, "0")}.txt`;
}

function localizeItemError(error: ToolError | undefined, locale: Locale) {
  if (!error)
    return locale === "zh" ? "SRI 计算失败。" : "SRI calculation failed.";
  if (locale === "en") return error.message;
  if (error.code === "CANCELLED") return "SRI 计算已取消。";
  if (error.code === "LIMIT_EXCEEDED") return "文件或执行时间超过安全限制。";
  return "SRI 计算失败。";
}

export function SriFileBatch({
  locale,
  algorithms,
  executor,
  onCompleted,
  onHasContentChange,
}: {
  locale: Locale;
  algorithms: readonly SriAlgorithm[];
  executor: ToolExecutor<SriRequest, SriResult>;
  onCompleted(
    startedAt: number,
    summary: SriBatchCompletion,
  ): Promise<void> | void;
  onHasContentChange(hasContent: boolean): void;
}) {
  const copy = copyFor(locale);
  const number = new Intl.NumberFormat(locale === "zh" ? "zh-CN" : "en");
  const inputRef = React.useRef<HTMLInputElement>(null);
  const queueRef = React.useRef<FileBatchQueue | null>(null);
  const unsubscribeRef = React.useRef<(() => void) | null>(null);
  const resultsRef = React.useRef(new Map<File, SriResult>());
  const optionsMountedRef = React.useRef(false);
  const [files, setFiles] = React.useState<File[]>([]);
  const [snapshot, setSnapshot] = React.useState<FileBatchSnapshot | null>(
    null,
  );
  const [artifact, setArtifact] =
    React.useState<SriBatchManifestArtifact | null>(null);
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
      onHasContentChange(false);
    },
    [onHasContentChange],
  );

  React.useEffect(() => {
    if (!optionsMountedRef.current) {
      optionsMountedRef.current = true;
      return;
    }
    disposeResults();
  }, [algorithms, disposeResults]);

  React.useEffect(() => {
    onHasContentChange(files.length > 0 || snapshot !== null);
  }, [files.length, onHasContentChange, snapshot]);

  const running = snapshot?.status === "running";
  const totalInputBytes = files.reduce((sum, file) => sum + file.size, 0);

  function selectFiles(next: readonly File[]) {
    disposeResults();
    if (next.length < 2) {
      setFiles([]);
      setError(copy.tooFew);
      return;
    }
    if (next.length > maximumSriBatchItems) {
      setFiles([]);
      setError(copy.tooMany);
      return;
    }
    if (next.some((file) => file.size > hashFileByteLimit)) {
      setFiles([]);
      setError(copy.fileTooLarge);
      return;
    }
    const bytes = next.reduce((sum, file) => sum + file.size, 0);
    if (bytes > maximumSriBatchInputBytes) {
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
    return finalSnapshot.items.map((item, index): SriBatchReportItem => {
      const result = resultsRef.current.get(files[index]!);
      return {
        ordinal: index + 1,
        fileName: item.input.fileName,
        byteLength: item.input.bytes,
        status: item.status,
        ...(result ? { metadata: result.text } : {}),
        ...(item.error ? { errorCode: item.error.code } : {}),
      };
    });
  }

  async function start() {
    if (running || files.length < 2) return;
    disposeResults();
    const startedAt = Date.now();
    const queue = createInMemoryFileBatch(
      files,
      async (file, context) => {
        if (context.signal.aborted) return cancelledResult();
        let bytes: Uint8Array<ArrayBuffer>;
        try {
          bytes = new Uint8Array(await file.arrayBuffer());
        } catch {
          return {
            ok: false,
            error: {
              code: "INTERNAL_ERROR",
              message: copy.fileReadError,
              path: "file",
            },
          };
        }
        if (context.signal.aborted) return cancelledResult();
        context.reportProgress({ phase: "digest", completed: 1, total: 2 });
        const result = await executor.execute(
          {
            mode: "generate",
            input: { kind: "file", bytes, fileName: file.name },
            algorithms,
          },
          {
            signal: context.signal,
            onProgress: (progress) =>
              context.reportProgress({
                phase: progress.phase,
                completed:
                  1 +
                  Math.min(
                    1,
                    progress.completed / Math.max(1, progress.total ?? 1),
                  ),
                total: 2,
              }),
          },
        );
        if (!result.ok) return result;
        resultsRef.current.set(file, result.value);
        return {
          ok: true,
          value: {
            blob: new Blob([`${result.value.text}\n`], {
              type: "text/plain;charset=utf-8",
            }),
            fileName: itemDownloadName(files.indexOf(file) + 1),
            mediaType: "text/plain",
          },
        };
      },
      {
        concurrency: sriBatchConcurrency,
        limits: {
          maximumItems: maximumSriBatchItems,
          maximumInputBytesPerItem: hashFileByteLimit,
          maximumInputBytesTotal: maximumSriBatchInputBytes,
          maximumOutputBytesPerItem: 1024,
          maximumRetainedOutputBytes: maximumSriBatchRetainedOutputBytes,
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
    const manifest = createSriBatchManifest({
      algorithms,
      items: createReportItems(finalSnapshot),
    });
    if (!manifest.ok) {
      setError(locale === "en" ? manifest.error.message : copy.queueFailed);
      return;
    }
    setArtifact(manifest.value);
    await onCompleted(startedAt, manifest.value.manifest.summary);
  }

  return (
    <div className="grid flex-1 lg:grid-cols-2">
      <section className="flex min-h-[380px] flex-col border-b p-3 lg:border-r lg:border-b-0">
        <input
          ref={inputRef}
          className="sr-only"
          type="file"
          multiple
          aria-label={copy.choose}
          onChange={chooseFiles}
        />
        <Button
          variant="outline"
          onClick={() => inputRef.current?.click()}
          disabled={running}
        >
          <FileUp /> {files.length ? copy.replace : copy.chooseButton}
        </Button>
        {files.length ? (
          <>
            <div className="mt-3 flex flex-wrap gap-2">
              <Badge variant="local">
                {copy.selected(files.length, number.format(totalInputBytes))}
              </Badge>
              <Badge variant="outline">{copy.concurrency}</Badge>
              <Badge variant="outline">{copy.algorithms(algorithms)}</Badge>
            </div>
            <ul
              className="mt-3 max-h-72 space-y-2 overflow-y-auto rounded-md border p-2"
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
            <div className="mt-3 flex flex-wrap gap-2">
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
          <p className="text-muted-foreground mt-4 text-sm leading-6">
            {copy.empty}
          </p>
        )}
        {error ? (
          <p
            className="mt-3 text-xs text-red-600 dark:text-red-400"
            role="alert"
          >
            {error}
          </p>
        ) : null}
        <p className="text-muted-foreground mt-auto flex items-start gap-2 pt-4 text-xs leading-5">
          <ShieldCheck className="text-primary mt-0.5 size-3.5 shrink-0" />
          {copy.localNotice}
        </p>
      </section>

      <section className="flex min-h-[380px] flex-col p-3">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 className="mr-auto text-xs font-semibold">{copy.results}</h2>
          <Button
            size="sm"
            variant="ghost"
            disabled={!artifact}
            onClick={() => void copyText(artifact?.text ?? "", locale)}
          >
            <Clipboard /> {copy.copyManifest}
          </Button>
          <Button
            size="sm"
            variant="ghost"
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
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span>
                  {copy.progress}: {Math.round(snapshot.summary.progress * 100)}
                  %
                </span>
                <span className="text-muted-foreground">
                  {copy.summary(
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
            <ul className="mt-3 space-y-2" aria-label={copy.results}>
              {snapshot.items.map((item, index) => {
                const result = resultsRef.current.get(files[index]!);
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
                        </div>
                        {result ? (
                          <code className="text-muted-foreground mt-2 block break-all">
                            {result.text}
                          </code>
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
                          downloadText(result.text, itemDownloadName(index + 1))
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
          <p className="text-muted-foreground flex flex-1 items-center justify-center rounded-md border border-dashed p-6 text-center text-sm">
            {copy.noResults}
          </p>
        )}
      </section>
    </div>
  );
}
