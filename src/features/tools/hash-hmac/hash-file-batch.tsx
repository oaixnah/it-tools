"use client";

import { CircleAlert, Hash } from "lucide-react";

import {
  commonNonImageFileBatchCopy,
  createBatchReportItemBase,
  NonImageFileBatchManifestActions,
  NonImageFileBatchProgress,
  NonImageFileBatchResultRow,
  NonImageFileBatchSelection,
  useNonImageFileBatchWorkbench,
} from "@/features/tools/non-image-file-batch-workbench";
import {
  createHashBatchManifest,
  hashBatchConcurrency,
  maximumHashBatchInputBytes,
  maximumHashBatchItems,
  maximumHashBatchRetainedOutputBytes,
  type HashBatchManifestArtifact,
  type HashBatchReportItem,
} from "@/lib/tools/hash-hmac/batch";
import { createNonImageFileBatchArtifactContract } from "@/lib/tools/file-batch/non-image-contract";
import type { FileBatchSnapshot } from "@/lib/tools/file-batch/types";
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
import { formatLocalizedCopy } from "@/lib/i18n/copy";
import {
  hashHmacBatchCopyFor,
  hashHmacBatchErrorCopyFor,
} from "@/lib/i18n/tool-copy/hash-hmac";
import type { ToolError, ToolExecutor } from "@/lib/tools/types";
import { downloadText } from "../text/text-tool-shared";

interface BatchCompletion {
  total: number;
  succeeded: number;
  failed: number;
  cancelled: number;
  inputBytes: number;
  duplicateCandidateGroups: number;
}

const hashBatchLimits = {
  maximumItems: maximumHashBatchItems,
  maximumInputBytesPerItem: hashFileByteLimit,
  maximumInputBytesTotal: maximumHashBatchInputBytes,
  maximumOutputBytesPerItem: 1024,
  maximumRetainedOutputBytes: maximumHashBatchRetainedOutputBytes,
};

function batchCopyFor(locale: Locale) {
  const copy = hashHmacBatchCopyFor(locale);
  return {
    ...commonNonImageFileBatchCopy(locale),
    ...copy,
    tooMany: formatLocalizedCopy(copy.tooMany, {
      maximum: maximumHashBatchItems,
    }),
    downloadItem: (name: string) =>
      formatLocalizedCopy(copy.downloadItem, { name }),
    candidate: (count: number) =>
      formatLocalizedCopy(copy.candidate, {
        count,
        suffix: count === 1 ? "" : "s",
      }),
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
  const errors = hashHmacBatchErrorCopyFor(locale);
  if (!error) return errors.missing;
  if (locale === "en") return error.message;
  if (error.code === "CANCELLED") return errors.cancelled;
  if (error.code === "LIMIT_EXCEEDED") return errors.limitExceeded;
  return errors.fallback;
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
  const copy = batchCopyFor(locale);
  const batch = useNonImageFileBatchWorkbench<
    HashResult,
    HashBatchManifestArtifact
  >({
    limits: hashBatchLimits,
    concurrency: hashBatchConcurrency,
    copy,
    locale,
    resetKey: JSON.stringify([
      mode,
      algorithm,
      outputEncoding,
      keyEncoding,
      keyValue,
    ]),
    onHasContentChange,
  });

  function createReportItems(
    snapshot: FileBatchSnapshot,
    resultAt: (index: number) => HashResult | undefined,
  ) {
    return snapshot.items.map((item, index): HashBatchReportItem => {
      const result = resultAt(index);
      return {
        ...createBatchReportItemBase(item, index),
        ...(result ? { digest: result.digest } : {}),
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
        return {
          ok: true,
          value: {
            result: result.value,
            output: {
              blob: new Blob([`${result.value.digest}\n`], {
                type: "text/plain;charset=utf-8",
              }),
              fileName: batchOutputName(mode, result.value.algorithm, ordinal),
              mediaType: "text/plain",
            },
          },
        };
      },
      artifactContract: createNonImageFileBatchArtifactContract<
        HashResult,
        HashBatchManifestArtifact
      >(({ snapshot, resultAt }) =>
        createHashBatchManifest({
          mode,
          algorithm,
          outputEncoding,
          items: createReportItems(snapshot, resultAt),
        }),
      ),
      onCompleted: (startedAt, artifact) =>
        onCompleted(startedAt, artifact.manifest.summary),
    });
  }

  return (
    <div className="grid flex-1 lg:grid-cols-2">
      <section className="flex min-h-[360px] flex-col border-b p-3 lg:border-r lg:border-b-0">
        <NonImageFileBatchSelection
          locale={locale}
          files={batch.files}
          running={batch.running}
          totalInputBytes={batch.totalInputBytes}
          labels={copy}
          badgeLabels={[copy.concurrency(hashBatchConcurrency)]}
          error={batch.error}
          onSelectFiles={batch.selectFiles}
          onRemoveFile={batch.removeFile}
          onStart={() => void start()}
          onCancel={() => batch.cancelAll()}
          onClear={batch.clear}
        />
      </section>

      <section className="flex min-h-[360px] flex-col p-3">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 className="mr-auto flex items-center gap-1 text-xs font-semibold">
            <Hash className="size-3.5" /> {copy.results}
          </h2>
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
            {batch.artifact?.manifest.summary.duplicateCandidateGroups ? (
              <div className="mt-3 rounded-md border border-amber-500/40 bg-amber-500/5 p-3 text-xs">
                <p className="flex items-center gap-2 font-medium">
                  <CircleAlert className="size-4 text-amber-600" />
                  {copy.candidate(
                    batch.artifact.manifest.summary.duplicateCandidateGroups,
                  )}
                </p>
                <p className="text-muted-foreground mt-2 leading-5">
                  {copy.candidateWarning}
                </p>
              </div>
            ) : null}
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
                              batchOutputName(
                                mode,
                                result.algorithm,
                                index + 1,
                              ),
                            )
                        : undefined
                    }
                  >
                    {result ? (
                      <code className="text-muted-foreground mt-2 block break-all">
                        {result.digest}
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
