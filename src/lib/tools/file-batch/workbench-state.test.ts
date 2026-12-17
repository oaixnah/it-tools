import { describe, expect, it } from "vitest";

import type { FileBatchSnapshot } from "./types";
import {
  createFileBatchSelectionRules,
  createInitialFileBatchWorkbenchState,
  fileBatchInputBytes,
  fileBatchProgressPercent,
  fileBatchRetainedSucceeded,
  fileBatchWorkbenchReducer,
  validateFileBatchSelection,
  type FileBatchSelectionCopy,
} from "./workbench-state";

function file(name: string, size: number): File {
  return new File([new Uint8Array(size)], name, { type: "text/plain" });
}

const copy: FileBatchSelectionCopy = {
  tooFew: "too few",
  tooMany: "too many",
  fileTooLarge: "file too large",
  batchTooLarge: "batch too large",
};

const rules = createFileBatchSelectionRules(
  {
    maximumItems: 100,
    maximumInputBytesPerItem: 10,
    maximumInputBytesTotal: 20,
  },
  2,
);

function snapshot(
  status: FileBatchSnapshot["status"],
  progress: number,
  outputs: number,
): FileBatchSnapshot {
  return {
    schemaVersion: 1,
    id: "batch-1",
    status,
    disposed: false,
    concurrency: 2,
    limits: {
      maximumItems: 100,
      maximumInputBytesPerItem: 25 * 1024 * 1024,
      maximumInputBytesTotal: 100 * 1024 * 1024,
      maximumOutputBytesPerItem: 25 * 1024 * 1024,
      maximumRetainedOutputBytes: 100 * 1024 * 1024,
    },
    items: Array.from({ length: 2 }, (_, index) => ({
      id: `item-${index + 1}`,
      input: {
        fileName: `file-${index + 1}.txt`,
        mediaType: "text/plain",
        bytes: 5,
      },
      status: index < outputs ? "succeeded" : "failed",
      progress: { phase: "done", completed: 1, total: 1, ratio: 1 },
      output:
        index < outputs
          ? {
              blob: new Blob(["ok"]),
              fileName: `file-${index + 1}.txt`,
              mediaType: "text/plain",
            }
          : null,
      outputReleased: false,
    })),
    summary: {
      queued: 0,
      running: 0,
      succeeded: outputs,
      failed: 2 - outputs,
      cancelled: 0,
      settled: 2,
      total: 2,
      inputBytes: 10,
      retainedOutputBytes: outputs,
      progress,
    },
  };
}

describe("file batch selection validation", () => {
  it("keeps validation priority: count, then per-item size, then total", () => {
    const first = file("a", 11);
    const second = file("b", 11);
    expect(validateFileBatchSelection([file("only", 1)], rules)).toEqual({
      ok: false,
      reason: "tooFew",
    });
    expect(
      validateFileBatchSelection(
        Array.from({ length: 101 }, (_, index) => file(`file-${index}`, 1)),
        rules,
      ),
    ).toEqual({ ok: false, reason: "tooMany" });
    expect(validateFileBatchSelection([first, second], rules)).toEqual({
      ok: false,
      reason: "fileTooLarge",
    });
    expect(
      validateFileBatchSelection(
        [file("a", 9), file("b", 9), file("c", 9)],
        rules,
      ),
    ).toEqual({ ok: false, reason: "batchTooLarge" });
    expect(
      validateFileBatchSelection([file("a", 9), file("b", 9)], rules),
    ).toEqual({
      ok: true,
      files: [expect.any(File), expect.any(File)],
    });
  });

  it("supports image batches with no minimum and copies input order", () => {
    const imageRules = createFileBatchSelectionRules(
      {
        maximumItems: 2,
        maximumInputBytesPerItem: 10,
        maximumInputBytesTotal: 20,
      },
      0,
    );
    expect(validateFileBatchSelection([], imageRules)).toEqual({
      ok: true,
      files: [],
    });
    const files = [file("a", 4), file("b", 5)];
    const result = validateFileBatchSelection(files, imageRules);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.files).toEqual(files);
      expect(result.files).not.toBe(files);
    }
  });
});

describe("file batch workbench state transitions", () => {
  it("validates selection, remove, reset, and clear with exact copy priority", () => {
    let state = createInitialFileBatchWorkbenchState<string>();
    state = fileBatchWorkbenchReducer(state, {
      type: "select-files",
      files: [file("a", 1)],
      rules,
      copy,
    });
    expect(state).toMatchObject({
      files: [],
      error: "too few",
      snapshot: null,
    });

    state = fileBatchWorkbenchReducer(state, {
      type: "select-files",
      files: [file("a", 4), file("b", 5), file("c", 2)],
      rules,
      copy,
    });
    expect(state).toMatchObject({ error: null, snapshot: null });
    expect(state.files).toHaveLength(3);

    state = fileBatchWorkbenchReducer(state, {
      type: "remove-file",
      index: 2,
      rules,
      copy,
    });
    expect(state.files).toHaveLength(2);

    state = fileBatchWorkbenchReducer(state, {
      type: "snapshot",
      snapshot: snapshot("running", 0.5, 1),
    });
    state = fileBatchWorkbenchReducer(state, {
      type: "artifact",
      artifact: "done",
    });
    state = fileBatchWorkbenchReducer(state, {
      type: "remove-file",
      index: 0,
      rules,
      copy,
    });
    expect(state).toMatchObject({
      files: [],
      snapshot: null,
      artifact: null,
      error: "too few",
      packaging: false,
    });

    state = fileBatchWorkbenchReducer(state, {
      type: "select-files",
      files: [file("a", 4), file("b", 5)],
      rules,
      copy,
    });
    state = fileBatchWorkbenchReducer(state, { type: "clear" });
    expect(state).toEqual(createInitialFileBatchWorkbenchState());
  });

  it("tracks snapshots, queue failures, artifacts, and packaging", () => {
    let state = createInitialFileBatchWorkbenchState<string>();
    state = fileBatchWorkbenchReducer(state, {
      type: "select-files",
      files: [file("a", 4), file("b", 5)],
      rules,
      copy,
    });
    state = fileBatchWorkbenchReducer(state, {
      type: "snapshot",
      snapshot: snapshot("running", 0.25, 0),
    });
    expect(state.snapshot?.status).toBe("running");
    expect(fileBatchProgressPercent(state.snapshot)).toBe(25);
    expect(fileBatchRetainedSucceeded(state.snapshot)).toBe(0);
    expect(fileBatchInputBytes(state.files)).toBe(9);

    state = fileBatchWorkbenchReducer(state, {
      type: "snapshot",
      snapshot: snapshot("cancelled", 0, 0),
    });
    expect(state.snapshot?.status).toBe("cancelled");

    state = fileBatchWorkbenchReducer(state, {
      type: "queue-failed",
      message: "queue failed",
    });
    expect(state).toMatchObject({
      snapshot: null,
      artifact: null,
      error: "queue failed",
      packaging: false,
    });
    expect(state.files).toHaveLength(2);

    state = fileBatchWorkbenchReducer(state, {
      type: "snapshot",
      snapshot: snapshot("completed", 1, 1),
    });
    state = fileBatchWorkbenchReducer(state, {
      type: "artifact",
      artifact: "manifest",
    });
    expect(state.artifact).toBe("manifest");
    expect(fileBatchRetainedSucceeded(state.snapshot)).toBe(1);

    state = fileBatchWorkbenchReducer(state, {
      type: "set-error",
      message: "artifact failed",
    });
    expect(state.error).toBe("artifact failed");

    state = fileBatchWorkbenchReducer(state, { type: "packaging-started" });
    expect(state).toMatchObject({ packaging: true, error: null });
    state = fileBatchWorkbenchReducer(state, {
      type: "packaging-settled",
      error: "archive failed",
    });
    expect(state).toMatchObject({ packaging: false, error: "archive failed" });

    state = fileBatchWorkbenchReducer(state, { type: "reset" });
    expect(state).toMatchObject({
      snapshot: null,
      artifact: null,
      error: null,
      packaging: false,
    });
    expect(state.files).toHaveLength(2);
  });
});
