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
import { createNonImageFileBatchArtifactContract } from "@/lib/tools/file-batch/non-image-contract";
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
  FileTypeInspectionResult,
  FileTypeWorkerRequest,
} from "@/lib/tools/file-inspection/types";
import type { Locale } from "@/lib/i18n/config";
import { formatLocalizedCopy } from "@/lib/i18n/copy";
import {
  fileTypeBatchCopyFor,
  fileTypeBatchErrorCopyFor,
  fileTypeConsistencyCopyFor,
} from "@/lib/i18n/tool-copy/file-type-inspector";
import type { ToolError, ToolExecutor } from "@/lib/tools/types";
import { downloadText } from "../text/text-tool-shared";
import { ToolResultCard, ToolResultEmpty } from "../tool-feedback-shared";

const fileTypeBatchLimits = {
  maximumItems: maximumFileTypeBatchItems,
  maximumInputBytesPerItem: maximumFileTypeBatchInputBytesPerItem,
  maximumInputBytesTotal: maximumFileTypeBatchInputBytes,
  maximumOutputBytesPerItem: maximumFileTypeBatchOutputBytesPerItem,
  maximumRetainedOutputBytes: maximumFileTypeBatchRetainedOutputBytes,
};

function batchCopyFor(locale: Locale) {
  const copy = fileTypeBatchCopyFor(locale);
  return {
    ...commonNonImageFileBatchCopy(locale),
    ...copy,
    tooMany: formatLocalizedCopy(copy.tooMany, {
      maximum: maximumFileTypeBatchItems,
    }),
    conflicts: (count: number) =>
      formatLocalizedCopy(copy.conflicts, {
        count,
        suffix: count === 1 ? "" : "s",
      }),
    consistency: fileTypeConsistencyCopyFor(locale),
    downloadItem: (name: string) =>
      formatLocalizedCopy(copy.downloadItem, { name }),
  };
}

function itemDownloadName(ordinal: number) {
  return `it-tools-file-type-batch-${String(ordinal).padStart(3, "0")}.json`;
}

function localizeItemError(error: ToolError | undefined, locale: Locale) {
  const errors = fileTypeBatchErrorCopyFor(locale);
  if (!error) return errors.missing;
  if (locale === "en") return error.message;
  if (error.code === "CANCELLED") return errors.cancelled;
  if (error.code === "LIMIT_EXCEEDED") return errors.limitExceeded;
  if (error.path === "file") return errors.file;
  return errors.fallback;
}

export function FileTypeBatch({
  locale,
  executor,
}: {
  locale: Locale;
  executor: ToolExecutor<FileTypeWorkerRequest, FileTypeInspectionResult>;
}) {
  const copy = batchCopyFor(locale);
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
      artifactContract: createNonImageFileBatchArtifactContract<
        FileTypeInspectionResult,
        FileTypeBatchManifestArtifact
      >(({ snapshot, resultAt }) =>
        createFileTypeBatchManifest({
          items: createReportItems(snapshot, resultAt),
        }),
      ),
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

      <ToolResultCard
        title={copy.resultTitle}
        description={copy.resultDescription}
        headerExtra={
          batch.artifact ? (
            <Badge variant="outline">
              {copy.conflicts(
                batch.artifact.manifest.summary.consistencyCounts.conflict,
              )}
            </Badge>
          ) : null
        }
      >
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
          <ToolResultEmpty className="min-h-56">
            <FileSearch className="size-8" />
            {copy.noResults}
          </ToolResultEmpty>
        )}
      </ToolResultCard>
    </div>
  );
}
