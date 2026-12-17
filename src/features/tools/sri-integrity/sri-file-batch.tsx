"use client";

import { ShieldCheck } from "lucide-react";

import {
  commonNonImageFileBatchCopy,
  createBatchReportItemBase,
  NonImageFileBatchManifestActions,
  NonImageFileBatchProgress,
  NonImageFileBatchResultRow,
  NonImageFileBatchSelection,
  useNonImageFileBatchWorkbench,
} from "@/features/tools/non-image-file-batch-workbench";
import { createNonImageFileBatchArtifactContract } from "@/lib/tools/file-batch/non-image-contract";
import type { FileBatchSnapshot } from "@/lib/tools/file-batch/types";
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
import { downloadText } from "../text/text-tool-shared";

export interface SriBatchCompletion {
  total: number;
  succeeded: number;
  failed: number;
  cancelled: number;
  inputBytes: number;
}

const sriBatchLimits = {
  maximumItems: maximumSriBatchItems,
  maximumInputBytesPerItem: hashFileByteLimit,
  maximumInputBytesTotal: maximumSriBatchInputBytes,
  maximumOutputBytesPerItem: 1024,
  maximumRetainedOutputBytes: maximumSriBatchRetainedOutputBytes,
};

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    ...commonNonImageFileBatchCopy(locale),
    choose: zh ? "选择 SRI 批量文件" : "Choose SRI batch files",
    empty: zh
      ? "选择任意类型文件；单个最大 50 MiB，整批最大 100 MiB。文件只保留在当前页面内存中。"
      : "Choose files of any type, up to 50 MiB each and 100 MiB total. Files stay only in current page memory.",
    algorithms: (values: readonly SriAlgorithm[]) =>
      zh ? `算法 ${values.join(" / ")}` : `Algorithms ${values.join(" / ")}`,
    selectedFiles: zh ? "已选择的 SRI 批量文件" : "Selected SRI batch files",
    start: zh ? "批量生成 metadata" : "Generate batch metadata",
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
    downloadItem: (name: string) =>
      zh ? `下载 ${name} 的 SRI metadata` : `Download SRI metadata for ${name}`,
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
  const batch = useNonImageFileBatchWorkbench<
    SriResult,
    SriBatchManifestArtifact
  >({
    limits: sriBatchLimits,
    concurrency: sriBatchConcurrency,
    copy,
    locale,
    resetKey: algorithms.join(","),
    onHasContentChange,
  });

  function createReportItems(
    snapshot: FileBatchSnapshot,
    resultAt: (index: number) => SriResult | undefined,
  ) {
    return snapshot.items.map((item, index): SriBatchReportItem => {
      const result = resultAt(index);
      return {
        ...createBatchReportItemBase(item, index),
        ...(result ? { metadata: result.text } : {}),
      };
    });
  }

  async function start() {
    await batch.run({
      process: async (file, context, ordinal) => {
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
        return {
          ok: true,
          value: {
            result: result.value,
            output: {
              blob: new Blob([`${result.value.text}\n`], {
                type: "text/plain;charset=utf-8",
              }),
              fileName: itemDownloadName(ordinal),
              mediaType: "text/plain",
            },
          },
        };
      },
      artifactContract: createNonImageFileBatchArtifactContract<
        SriResult,
        SriBatchManifestArtifact
      >(({ snapshot, resultAt }) =>
        createSriBatchManifest({
          algorithms,
          items: createReportItems(snapshot, resultAt),
        }),
      ),
      onCompleted: (startedAt, artifact) =>
        onCompleted(startedAt, artifact.manifest.summary),
    });
  }

  return (
    <div className="grid flex-1 lg:grid-cols-2">
      <section className="flex min-h-[380px] flex-col border-b p-3 lg:border-r lg:border-b-0">
        <NonImageFileBatchSelection
          locale={locale}
          files={batch.files}
          running={batch.running}
          totalInputBytes={batch.totalInputBytes}
          labels={copy}
          badgeLabels={[
            copy.concurrency(sriBatchConcurrency),
            copy.algorithms(algorithms),
          ]}
          error={batch.error}
          footer={
            <p className="text-muted-foreground mt-auto flex items-start gap-2 pt-4 text-xs leading-5">
              <ShieldCheck className="text-primary mt-0.5 size-3.5 shrink-0" />
              {copy.localNotice}
            </p>
          }
          onSelectFiles={batch.selectFiles}
          onRemoveFile={batch.removeFile}
          onStart={() => void start()}
          onCancel={() => batch.cancelAll()}
          onClear={batch.clear}
        />
      </section>

      <section className="flex min-h-[380px] flex-col p-3">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 className="mr-auto text-xs font-semibold">{copy.results}</h2>
          <NonImageFileBatchManifestActions
            locale={locale}
            artifact={batch.artifact}
            copyLabel={copy.copyManifest}
            downloadLabel={copy.downloadManifest}
          />
        </div>
        {batch.snapshot ? (
          <>
            <NonImageFileBatchProgress
              snapshot={batch.snapshot}
              progressLabel={copy.progress}
              summaryLabel={copy.summary(
                batch.snapshot.summary.succeeded,
                batch.snapshot.summary.failed,
                batch.snapshot.summary.cancelled,
              )}
            />
            <ul className="mt-3 space-y-2" aria-label={copy.results}>
              {batch.snapshot.items.map((item, index) => {
                const result = batch.resultAt(index);
                return (
                  <NonImageFileBatchResultRow
                    key={item.id}
                    item={item}
                    index={index}
                    statusLabel={copy.statuses[item.status]}
                    downloadLabel={copy.downloadItem(item.input.fileName)}
                    onDownload={
                      result
                        ? () =>
                            downloadText(
                              result.text,
                              itemDownloadName(index + 1),
                            )
                        : undefined
                    }
                  >
                    {result ? (
                      <code className="text-muted-foreground mt-2 block break-all">
                        {result.text}
                      </code>
                    ) : item.error ? (
                      <p className="mt-2 text-red-600 dark:text-red-400">
                        {localizeItemError(item.error, locale)}
                      </p>
                    ) : null}
                  </NonImageFileBatchResultRow>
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
