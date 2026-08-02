"use client";

import {
  CircleAlert,
  Clipboard,
  Download,
  FileUp,
  Hash,
  Play,
  Square,
  Trash2,
  X,
} from "lucide-react";
import * as React from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  createHashBatchManifest,
  hashBatchConcurrency,
  maximumHashBatchInputBytes,
  maximumHashBatchItems,
  maximumHashBatchRetainedOutputBytes,
  type HashBatchManifestArtifact,
  type HashBatchReportItem,
} from "@/lib/tools/hash-hmac/batch";
import { createInMemoryFileBatch } from "@/lib/tools/file-batch/queue";
import type {
  FileBatchQueue,
  FileBatchSnapshot,
} from "@/lib/tools/file-batch/types";
import { hashFileByteLimit } from "@/lib/tools/hash-hmac/transform";
import type {
  HashAlgorithm,
  HashKeyEncoding,
  HashMode,
  HashOutputEncoding,
  HashRequest,
  HashResult,
} from "@/lib/tools/hash-hmac/types";
import type { Locale } from "@/lib/i18n/config";
import type { ToolError, ToolExecutor } from "@/lib/tools/types";
import { copyText, downloadText } from "../text/text-tool-shared";

interface BatchCompletion {
  total: number;
  succeeded: number;
  failed: number;
  cancelled: number;
  inputBytes: number;
  duplicateCandidateGroups: number;
}

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    choose: zh ? "选择批量文件" : "Choose batch files",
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
      ? `并发 ${hashBatchConcurrency}`
      : `${hashBatchConcurrency} concurrent`,
    selectedFiles: zh ? "已选择的批量文件" : "Selected batch files",
    remove: (name: string) => (zh ? `移除 ${name}` : `Remove ${name}`),
    start: zh ? "批量计算" : "Calculate batch",
    cancel: zh ? "取消全部" : "Cancel all",
    clear: zh ? "清空批次" : "Clear batch",
    tooFew: zh
      ? "批量模式至少需要 2 个文件；单个文件请使用“文件”输入类型。"
      : 'Batch mode needs at least 2 files. Use the "File" input type for one file.',
    tooMany: zh
      ? `每批最多 ${maximumHashBatchItems} 个文件。`
      : `A batch can contain at most ${maximumHashBatchItems} files.`,
    fileTooLarge: zh
      ? "每个文件不能超过 50 MiB。"
      : "Each file must not exceed 50 MiB.",
    batchTooLarge: zh
      ? "批量文件总大小不能超过 100 MiB。"
      : "Batch files must not exceed 100 MiB in total.",
    queueFailed: zh
      ? "无法创建安全批次，请检查文件名和资源限制。"
      : "The safe batch could not be created. Check file names and resource limits.",
    results: zh ? "批量摘要结果" : "Batch digest results",
    noResults: zh
      ? "开始后可在这里查看逐项进度、部分失败和摘要。"
      : "Start the batch to see per-file progress, partial failures, and digests.",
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
      zh ? `下载 ${name} 的摘要` : `Download digest for ${name}`,
    manifest: zh ? "批量 JSON 清单" : "Batch JSON manifest",
    copyManifest: zh ? "复制清单" : "Copy manifest",
    downloadManifest: zh ? "下载清单" : "Download manifest",
    candidate: (count: number) =>
      zh
        ? `${count} 组候选重复文件`
        : `${count} candidate duplicate group${count === 1 ? "" : "s"}`,
    candidateWarning: zh
      ? "只有文件大小和当前摘要都相同才会列为候选；摘要匹配不等于逐字节证明，删除文件前仍需人工确认。"
      : "Candidates share both byte length and the selected digest. A digest match is not byte-for-byte proof; verify before deleting files.",
    fileReadError: zh ? "无法读取此文件。" : "The file could not be read.",
    itemFailed: zh ? "摘要计算失败。" : "Digest calculation failed.",
  };
}

function cancelledResult() {
  return {
    ok: false as const,
    error: { code: "CANCELLED" as const, message: "Processing cancelled." },
  };
}

function batchOutputName(
  mode: HashMode,
  algorithmValue: HashAlgorithm,
  ordinal: number,
) {
  const algorithm = algorithmValue
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/gu, "-");
  return `it-tools-${mode}-batch-${String(ordinal).padStart(3, "0")}-${algorithm}.txt`;
}

function localizeItemError(error: ToolError | undefined, locale: Locale) {
  if (!error)
    return locale === "zh" ? "摘要计算失败。" : "Digest calculation failed.";
  if (locale === "en") return error.message;
  if (error.code === "CANCELLED") return "计算已取消。";
  if (error.code === "LIMIT_EXCEEDED") return "文件或执行时间超过安全限制。";
  return "摘要计算失败。";
}

export function HashFileBatch({
  locale,
  mode,
  algorithm,
  outputEncoding,
  keyEncoding,
  keyValue,
  executor,
  onCompleted,
  onHasContentChange,
}: {
  locale: Locale;
  mode: HashMode;
  algorithm: HashAlgorithm;
  outputEncoding: HashOutputEncoding;
  keyEncoding: HashKeyEncoding;
  keyValue: string;
  executor: ToolExecutor<HashRequest, HashResult>;
  onCompleted(
    startedAt: number,
    summary: BatchCompletion,
  ): Promise<void> | void;
  onHasContentChange(hasContent: boolean): void;
}) {
  const copy = copyFor(locale);
  const number = new Intl.NumberFormat(locale === "zh" ? "zh-CN" : "en");
  const inputRef = React.useRef<HTMLInputElement>(null);
  const queueRef = React.useRef<FileBatchQueue | null>(null);
  const unsubscribeRef = React.useRef<(() => void) | null>(null);
  const resultsRef = React.useRef(new Map<File, HashResult>());
  const optionsMountedRef = React.useRef(false);
  const [files, setFiles] = React.useState<File[]>([]);
  const [snapshot, setSnapshot] = React.useState<FileBatchSnapshot | null>(
    null,
  );
  const [artifact, setArtifact] =
    React.useState<HashBatchManifestArtifact | null>(null);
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
  }, [algorithm, disposeResults, keyEncoding, keyValue, mode, outputEncoding]);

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
    if (next.length > maximumHashBatchItems) {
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
    if (bytes > maximumHashBatchInputBytes) {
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
    return finalSnapshot.items.map((item, index): HashBatchReportItem => {
      const result = resultsRef.current.get(files[index]!);
      return {
        ordinal: index + 1,
        fileName: item.input.fileName,
        byteLength: item.input.bytes,
        status: item.status,
        ...(result ? { digest: result.digest } : {}),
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
        const request: HashRequest = {
          mode,
          algorithm,
          input: { kind: "file", bytes, fileName: file.name },
          outputEncoding,
          ...(mode === "hmac"
            ? { key: { encoding: keyEncoding, value: keyValue } }
            : {}),
        };
        const result = await executor.execute(request, {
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
        });
        if (!result.ok) return result;
        resultsRef.current.set(file, result.value);
        return {
          ok: true,
          value: {
            blob: new Blob([`${result.value.digest}\n`], {
              type: "text/plain;charset=utf-8",
            }),
            fileName: batchOutputName(
              mode,
              result.value.algorithm,
              files.indexOf(file) + 1,
            ),
            mediaType: "text/plain",
          },
        };
      },
      {
        concurrency: hashBatchConcurrency,
        limits: {
          maximumItems: maximumHashBatchItems,
          maximumInputBytesPerItem: hashFileByteLimit,
          maximumInputBytesTotal: maximumHashBatchInputBytes,
          maximumOutputBytesPerItem: 1024,
          maximumRetainedOutputBytes: maximumHashBatchRetainedOutputBytes,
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
    const manifest = createHashBatchManifest({
      mode,
      algorithm,
      outputEncoding,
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
      <section className="flex min-h-[360px] flex-col border-b p-3 lg:border-r lg:border-b-0">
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
      </section>

      <section className="flex min-h-[360px] flex-col p-3">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 className="mr-auto flex items-center gap-1 text-xs font-semibold">
            <Hash className="size-3.5" /> {copy.results}
          </h2>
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
            {artifact?.manifest.summary.duplicateCandidateGroups ? (
              <div className="mt-3 rounded-md border border-amber-500/40 bg-amber-500/5 p-3 text-xs">
                <p className="flex items-center gap-2 font-medium">
                  <CircleAlert className="size-4 text-amber-600" />
                  {copy.candidate(
                    artifact.manifest.summary.duplicateCandidateGroups,
                  )}
                </p>
                <p className="text-muted-foreground mt-2 leading-5">
                  {copy.candidateWarning}
                </p>
              </div>
            ) : null}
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
                            {result.digest}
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
                          downloadText(
                            result.text,
                            batchOutputName(mode, result.algorithm, index + 1),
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
          <p className="text-muted-foreground flex flex-1 items-center justify-center rounded-md border border-dashed p-6 text-center text-sm">
            {copy.noResults}
          </p>
        )}
      </section>
    </div>
  );
}
