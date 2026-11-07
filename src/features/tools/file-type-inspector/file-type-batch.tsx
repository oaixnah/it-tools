"use client";

import { FileSearch, ShieldCheck } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  commonNonImageFileBatchCopy,
  createBatchReportItemBase,
  NonImageFileBatchManifestActions,
  NonImageFileBatchProgress,
  NonImageFileBatchResultRow,
  NonImageFileBatchSelection,
  useNonImageFileBatchWorkbench,
} from "@/features/tools/non-image-file-batch-workbench";
import type { FileBatchSnapshot } from "@/lib/tools/file-batch/types";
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
import { downloadText } from "../text/text-tool-shared";

const fileTypeBatchLimits = {
  maximumItems: maximumFileTypeBatchItems,
  maximumInputBytesPerItem: maximumFileTypeBatchInputBytesPerItem,
  maximumInputBytesTotal: maximumFileTypeBatchInputBytes,
  maximumOutputBytesPerItem: maximumFileTypeBatchOutputBytesPerItem,
  maximumRetainedOutputBytes: maximumFileTypeBatchRetainedOutputBytes,
};

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    ...commonNonImageFileBatchCopy(locale),
    choose: zh ? "选择文件类型批次" : "Choose file type batch",
    inputTitle: zh ? "本地文件批次" : "Local file batch",
    inputDescription: zh
      ? "每个文件只读取最多 64 KiB 文件头；单项和整批均受 100 MiB 预算限制。"
      : "Only up to 64 KiB of each file header is read; both each item and the batch are bounded by a 100 MiB budget.",
    empty: zh
      ? "选择 2–100 个任意类型文件；文件只保留在当前页面内存中。"
      : "Choose 2–100 files of any type. Files stay only in current page memory.",
    selectedFiles: zh ? "已选择的文件类型批次" : "Selected file type batch",
    start: zh ? "批量检查文件类型" : "Inspect file type batch",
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
    conflicts: (count: number) =>
      zh
        ? `声明冲突 ${count}`
        : `${count} claim conflict${count === 1 ? "" : "s"}`,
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
  const batch = useNonImageFileBatchWorkbench<
    FileTypeInspectionResult,
    FileTypeBatchManifestArtifact
  >({
    limits: fileTypeBatchLimits,
    concurrency: fileTypeBatchConcurrency,
    copy,
    locale,
  });

  function createReportItems(
    snapshot: FileBatchSnapshot,
    resultAt: (index: number) => FileTypeInspectionResult | undefined,
  ) {
    return snapshot.items.map((item, index): FileTypeBatchReportItem => {
      const result = resultAt(index);
      return {
        ...createBatchReportItemBase(item, index),
        ...(result ? { report: result.report } : {}),
      };
    });
  }

  async function start() {
    await batch.run({
      process: async (file, context, ordinal) => {
        const result = await executor.execute(
          { task: "file-type", file },
          {
            signal: context.signal,
            onProgress: (progress) => context.reportProgress(progress),
          },
        );
        if (!result.ok) return result;
        return {
          ok: true,
          value: {
            result: result.value,
            output: {
              blob: new Blob([`${result.value.reportJson}\n`], {
                type: "application/json",
              }),
              fileName: itemDownloadName(ordinal),
              mediaType: "application/json",
            },
          },
        };
      },
      createArtifact: (snapshot, resultAt) =>
        createFileTypeBatchManifest({
          items: createReportItems(snapshot, resultAt),
        }),
    });
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
      <Card>
        <CardHeader>
          <CardTitle>{copy.inputTitle}</CardTitle>
          <CardDescription>{copy.inputDescription}</CardDescription>
        </CardHeader>
        <CardContent>
          <NonImageFileBatchSelection
            locale={locale}
            files={batch.files}
            running={batch.running}
            totalInputBytes={batch.totalInputBytes}
            labels={copy}
            badgeLabels={[copy.concurrency(fileTypeBatchConcurrency)]}
            error={batch.error}
            footer={
              <p className="mt-4 flex items-start gap-2 text-xs text-emerald-700 dark:text-emerald-300">
                <ShieldCheck className="mt-0.5 size-4 shrink-0" />
                {copy.privacy}
              </p>
            }
            onSelectFiles={batch.selectFiles}
            onRemoveFile={batch.removeFile}
            onStart={() => void start()}
            onCancel={() => batch.cancelAll()}
            onClear={batch.clear}
          />
        </CardContent>
      </Card>

      <Card aria-live="polite">
        <CardHeader>
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle>{copy.resultTitle}</CardTitle>
            {batch.artifact ? (
              <Badge variant="outline">
                {copy.conflicts(
                  batch.artifact.manifest.summary.consistencyCounts.conflict,
                )}
              </Badge>
            ) : null}
          </div>
          <CardDescription>{copy.resultDescription}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <span className="mr-auto" />
            <NonImageFileBatchManifestActions
              locale={locale}
              artifact={batch.artifact}
              copyLabel={copy.copyManifest}
              downloadLabel={copy.downloadManifest}
              variant="outline"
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
              <ul className="mt-3 space-y-2" aria-label={copy.resultTitle}>
                {batch.snapshot.items.map((item, index) => {
                  const result = batch.resultAt(index);
                  const primary = result?.report.magic.matches[0];
                  return (
                    <NonImageFileBatchResultRow
                      key={item.id}
                      item={item}
                      index={index}
                      statusLabel={copy.statuses[item.status]}
                      badges={
                        result ? (
                          <Badge
                            variant={
                              result.report.consistency === "matched"
                                ? "local"
                                : "outline"
                            }
                          >
                            {copy.consistency[result.report.consistency]}
                          </Badge>
                        ) : null
                      }
                      downloadLabel={copy.downloadItem(item.input.fileName)}
                      onDownload={
                        result
                          ? () =>
                              downloadText(
                                result.reportJson,
                                itemDownloadName(index + 1),
                                "application/json;charset=utf-8",
                              )
                          : undefined
                      }
                    >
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
                    </NonImageFileBatchResultRow>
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
