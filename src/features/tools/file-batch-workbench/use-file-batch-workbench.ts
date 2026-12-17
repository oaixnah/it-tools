"use client";

import * as React from "react";

import { createInMemoryFileBatch } from "@/lib/tools/file-batch/queue";
import type {
  FileBatchLimits,
  FileBatchOutput,
  FileBatchProcessorContext,
  FileBatchQueue,
  FileBatchSnapshot,
} from "@/lib/tools/file-batch/types";
import {
  createFileBatchSelectionRules,
  createInitialFileBatchWorkbenchState,
  fileBatchInputBytes,
  fileBatchProgressPercent,
  fileBatchRetainedSucceeded,
  fileBatchWorkbenchReducer,
  type FileBatchSelectionCopy,
  type FileBatchWorkbenchAction,
  type FileBatchWorkbenchState,
} from "@/lib/tools/file-batch/workbench-state";
import type { ToolError, ToolExecutionResult } from "@/lib/tools/types";

export interface FileBatchProcessedItem<TResult> {
  result: TResult;
  output: FileBatchOutput;
}

export interface FileBatchQueueRunConfig<TResult> {
  process(
    file: File,
    context: FileBatchProcessorContext,
    ordinal: number,
  ): Promise<ToolExecutionResult<FileBatchProcessedItem<TResult>>>;
  localizeQueueError(error: ToolError): string;
}

export interface FileBatchQueueRun<TResult> {
  queue: FileBatchQueue;
  runFiles: File[];
  completed: Promise<FileBatchSnapshot>;
  resultAt(index: number): TResult | undefined;
}

export function useFileBatchWorkbench<TResult, TArtifact = never>({
  limits,
  concurrency,
  minimumItems,
  validationCopy,
  resetKey,
  onHasContentChange,
}: {
  limits: FileBatchLimits;
  concurrency: number;
  minimumItems: number;
  validationCopy: FileBatchSelectionCopy;
  resetKey?: string;
  onHasContentChange?(hasContent: boolean): void;
}) {
  const reducer = React.useCallback(
    (
      current: FileBatchWorkbenchState<TArtifact>,
      action: FileBatchWorkbenchAction<TArtifact>,
    ) => fileBatchWorkbenchReducer<TArtifact>(current, action),
    [],
  );
  const [state, dispatch] = React.useReducer(
    reducer,
    undefined,
    createInitialFileBatchWorkbenchState<TArtifact>,
  );
  const queueRef = React.useRef<FileBatchQueue | null>(null);
  const unsubscribeRef = React.useRef<(() => void) | null>(null);
  const archiveControllerRef = React.useRef<AbortController | null>(null);
  const resultsRef = React.useRef(new Map<File, TResult>());
  const previousResetKeyRef = React.useRef(resetKey);

  const disposeResources = React.useCallback(() => {
    unsubscribeRef.current?.();
    unsubscribeRef.current = null;
    queueRef.current?.dispose();
    queueRef.current = null;
    archiveControllerRef.current?.abort();
    archiveControllerRef.current = null;
    resultsRef.current.clear();
  }, []);

  const reset = React.useCallback(() => {
    disposeResources();
    dispatch({ type: "reset" });
  }, [disposeResources]);

  React.useEffect(
    () => () => {
      unsubscribeRef.current?.();
      queueRef.current?.dispose();
      archiveControllerRef.current?.abort();
      onHasContentChange?.(false);
    },
    [onHasContentChange],
  );

  React.useEffect(() => {
    if (previousResetKeyRef.current === resetKey) return;
    previousResetKeyRef.current = resetKey;
    reset();
  }, [reset, resetKey]);

  React.useEffect(() => {
    onHasContentChange?.(state.files.length > 0 || state.snapshot !== null);
  }, [onHasContentChange, state.files.length, state.snapshot]);

  function selectionRules() {
    return createFileBatchSelectionRules(limits, minimumItems);
  }

  function selectFiles(next: readonly File[]) {
    disposeResources();
    dispatch({
      type: "select-files",
      files: next,
      rules: selectionRules(),
      copy: validationCopy,
    });
  }

  function removeFile(index: number) {
    disposeResources();
    dispatch({
      type: "remove-file",
      index,
      rules: selectionRules(),
      copy: validationCopy,
    });
  }

  function clear() {
    disposeResources();
    dispatch({ type: "clear" });
  }

  function changeOption(change: () => void) {
    reset();
    change();
  }

  function startQueue(
    config: FileBatchQueueRunConfig<TResult>,
  ): FileBatchQueueRun<TResult> | null {
    disposeResources();
    dispatch({ type: "reset" });
    const runFiles = [...state.files];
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
      dispatch({
        type: "queue-failed",
        message: config.localizeQueueError(queue.error),
      });
      return null;
    }
    queueRef.current = queue.value;
    unsubscribeRef.current = queue.value.subscribe((snapshot) => {
      dispatch({ type: "snapshot", snapshot });
    });
    const completed = queue.value.run();
    return {
      queue: queue.value,
      runFiles,
      completed,
      resultAt: (index) => resultsRef.current.get(runFiles[index]!),
    };
  }

  function cancelAll() {
    return queueRef.current?.cancelAll();
  }

  function releaseResult(id: string, file: File | undefined) {
    if (!queueRef.current?.releaseResult(id)) return;
    if (file) resultsRef.current.delete(file);
  }

  function setError(message: string | null) {
    dispatch({ type: "set-error", message });
  }

  function setArtifact(artifact: TArtifact) {
    dispatch({ type: "artifact", artifact });
  }

  function startPackaging() {
    archiveControllerRef.current?.abort();
    const controller = new AbortController();
    archiveControllerRef.current = controller;
    dispatch({ type: "packaging-started" });
    return controller;
  }

  function settlePackaging(controller: AbortController, error: string | null) {
    if (controller.signal.aborted) return false;
    archiveControllerRef.current = null;
    dispatch({ type: "packaging-settled", error });
    return true;
  }

  function resultAt(index: number) {
    const file = state.files[index];
    return file ? resultsRef.current.get(file) : undefined;
  }

  return {
    archiveControllerRef,
    artifact: state.artifact,
    cancelAll,
    changeOption,
    clear,
    disposeResults: reset,
    error: state.error,
    files: state.files,
    packaging: state.packaging,
    progressPercent: fileBatchProgressPercent(state.snapshot),
    queueRef,
    releaseResult,
    removeFile,
    reset,
    resetQueue: reset,
    resultAt,
    resultsRef,
    retainedSucceeded: fileBatchRetainedSucceeded(state.snapshot),
    running: state.snapshot?.status === "running",
    selectFiles,
    setArtifact,
    setError,
    settlePackaging,
    snapshot: state.snapshot,
    startPackaging,
    startQueue,
    totalInputBytes: fileBatchInputBytes(state.files),
  };
}
