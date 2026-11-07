import { describe, expect, it, vi } from "vitest";

import type { ToolExecutionResult } from "../types";
import { createInMemoryFileBatch } from "./queue";
import type {
  CreateFileBatchOptions,
  FileBatchOutput,
  FileBatchProcessor,
  FileBatchQueue,
} from "./types";

function createIdFactory() {
  let next = 0;
  return () => `batch-id-${next++}`;
}

function success(
  file: File,
  contents = file.name,
): ToolExecutionResult<FileBatchOutput> {
  return {
    ok: true,
    value: {
      blob: new Blob([contents], { type: "application/octet-stream" }),
      fileName: `${file.name}.out`,
      mediaType: "application/octet-stream",
    },
  };
}

function createBatch(
  files: readonly File[],
  processor: FileBatchProcessor,
  options: CreateFileBatchOptions = {},
): FileBatchQueue {
  const result = createInMemoryFileBatch(files, processor, {
    createId: createIdFactory(),
    ...options,
  });
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

function declaredSize(file: File, size: number) {
  Object.defineProperty(file, "size", { value: size });
  return file;
}

describe("createInMemoryFileBatch", () => {
  it("rejects empty, malformed, oversized, and over-count inputs", () => {
    const processor = vi.fn(async (file: File) => success(file));
    expect(createInMemoryFileBatch([], processor)).toMatchObject({
      ok: false,
      error: { code: "EMPTY_INPUT", path: "files" },
    });
    expect(
      createInMemoryFileBatch([new File(["x"], "../unsafe.bin")], processor),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "files.0.name" },
    });
    expect(
      createInMemoryFileBatch(
        [declaredSize(new File(["x"], "large.bin"), 11)],
        processor,
        {
          limits: {
            maximumInputBytesPerItem: 10,
            maximumInputBytesTotal: 10,
            maximumOutputBytesPerItem: 10,
            maximumRetainedOutputBytes: 10,
          },
        },
      ),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "files.0.size" },
    });
    expect(
      createInMemoryFileBatch(
        Array.from({ length: 101 }, (_, index) => new File([], `${index}.bin`)),
        processor,
      ),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "files" },
    });
  });

  it("enforces the total input byte limit independently of item size", () => {
    const processor = vi.fn(async (file: File) => success(file));
    expect(
      createInMemoryFileBatch(
        [
          declaredSize(new File(["x"], "first.bin"), 6),
          declaredSize(new File(["x"], "second.bin"), 6),
        ],
        processor,
        {
          limits: {
            maximumInputBytesPerItem: 10,
            maximumInputBytesTotal: 10,
            maximumOutputBytesPerItem: 10,
            maximumRetainedOutputBytes: 10,
          },
        },
      ),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "files" },
    });
  });

  it("rejects invalid concurrency, limits, processors, and generated IDs", () => {
    const file = new File(["x"], "one.bin");
    const processor = vi.fn(async (input: File) => success(input));
    expect(createInMemoryFileBatch(null as never, processor)).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "files" },
    });
    expect(
      createInMemoryFileBatch([file], processor, null as never),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "options" },
    });
    expect(
      createInMemoryFileBatch([file], processor, { concurrency: 0 }),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "concurrency" },
    });
    expect(
      createInMemoryFileBatch([file], processor, {
        limits: { maximumItems: 101 },
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "limits.maximumItems" },
    });
    expect(
      createInMemoryFileBatch([file], processor, {
        createId: () => "duplicate-id",
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "files.0.id" },
    });
    expect(
      createInMemoryFileBatch([file], processor, { createId: 1 as never }),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "createId" },
    });
    expect(createInMemoryFileBatch([file], null as never)).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "processor" },
    });
  });

  it("creates a content-free versioned initial snapshot with stable identities", () => {
    const files = [
      new File(["alpha"], "alpha.txt", { type: "TEXT/PLAIN" }),
      new File(["beta"], "beta.bin", { type: "not a mime" }),
    ];
    const batch = createBatch(files, async (file) => success(file));
    const snapshot = batch.getSnapshot();
    expect(snapshot).toMatchObject({
      schemaVersion: 1,
      id: "batch-id-0",
      status: "idle",
      disposed: false,
      concurrency: 2,
      summary: {
        queued: 2,
        settled: 0,
        total: 2,
        inputBytes: 9,
        retainedOutputBytes: 0,
        progress: 0,
      },
    });
    expect(snapshot.items.map((item) => item.id)).toEqual([
      "batch-id-1",
      "batch-id-2",
    ]);
    expect(snapshot.items.map((item) => item.input.mediaType)).toEqual([
      "text/plain",
      "application/octet-stream",
    ]);
    expect(snapshot.items[0]).not.toHaveProperty("file");
  });
});

describe("InMemoryFileBatch execution", () => {
  it("runs at the configured concurrency while preserving item order", async () => {
    const releases = new Map<string, () => void>();
    let active = 0;
    let maximumActive = 0;
    const processor: FileBatchProcessor = (file) =>
      new Promise((resolve) => {
        active += 1;
        maximumActive = Math.max(maximumActive, active);
        releases.set(file.name, () => {
          active -= 1;
          resolve(success(file));
        });
      });
    const batch = createBatch(
      ["first", "second", "third"].map(
        (name) => new File([name], `${name}.bin`),
      ),
      processor,
      { concurrency: 2 },
    );
    const run = batch.run();
    await vi.waitFor(() => expect(releases.size).toBe(2));
    expect(batch.getSnapshot().summary.running).toBe(2);
    releases.get("first.bin")?.();
    await vi.waitFor(() => expect(releases.size).toBe(3));
    releases.get("second.bin")?.();
    releases.get("third.bin")?.();
    const snapshot = await run;
    expect(maximumActive).toBe(2);
    expect(snapshot.items.map((item) => item.input.fileName)).toEqual([
      "first.bin",
      "second.bin",
      "third.bin",
    ]);
    expect(snapshot.items.map((item) => item.status)).toEqual([
      "succeeded",
      "succeeded",
      "succeeded",
    ]);
    expect(snapshot.summary.progress).toBe(1);
  });

  it("publishes monotonic item and aggregate progress", async () => {
    const snapshots: number[] = [];
    const batch = createBatch(
      [new File(["x"], "progress.bin")],
      async (file, context) => {
        context.reportProgress({ phase: "encoding", completed: 1, total: 4 });
        context.reportProgress({
          phase: "invalid",
          completed: Number.NaN,
          total: 4,
        });
        context.reportProgress({ phase: "regression", completed: 0, total: 4 });
        context.reportProgress({ phase: "encoding", completed: 3, total: 4 });
        return success(file);
      },
    );
    batch.subscribe((snapshot) => snapshots.push(snapshot.summary.progress));
    const snapshot = await batch.run();
    expect(snapshots).toContain(0.25);
    expect(snapshots).toContain(0.75);
    expect(snapshots.every(Number.isFinite)).toBe(true);
    expect(
      snapshots.every(
        (value, index) => index === 0 || value >= snapshots[index - 1]!,
      ),
    ).toBe(true);
    expect(snapshot.items[0]?.progress).toEqual({
      phase: "complete",
      completed: 1,
      total: 1,
      ratio: 1,
    });
  });

  it("keeps successful results when sibling items fail or throw", async () => {
    const batch = createBatch(
      ["good", "bad", "throw"].map((name) => new File([name], `${name}.bin`)),
      async (file) => {
        if (file.name === "bad.bin") {
          return {
            ok: false,
            error: {
              code: "INVALID_INPUT",
              message: "bad input",
              path: "file",
            },
          };
        }
        if (file.name === "throw.bin") throw new Error("unexpected");
        return success(file);
      },
      { concurrency: 1 },
    );
    const snapshot = await batch.run();
    expect(snapshot.status).toBe("completed");
    expect(snapshot.summary).toMatchObject({
      succeeded: 1,
      failed: 2,
      cancelled: 0,
      settled: 3,
      progress: 1,
    });
    expect(snapshot.items[0]?.output?.fileName).toBe("good.bin.out");
    expect(snapshot.items[1]?.error).toMatchObject({
      code: "INVALID_INPUT",
      path: "file",
    });
    expect(snapshot.items[2]?.error).toMatchObject({
      code: "INTERNAL_ERROR",
      path: "processor",
    });
  });

  it("cancels running and queued items without discarding unaffected work", async () => {
    const processor: FileBatchProcessor = (file, { signal }) => {
      if (file.name !== "hold.bin") return Promise.resolve(success(file));
      return new Promise((resolve) => {
        const cancel = () =>
          resolve({
            ok: false,
            error: { code: "CANCELLED", message: "cancelled" },
          });
        if (signal.aborted) cancel();
        else signal.addEventListener("abort", cancel, { once: true });
      });
    };
    const batch = createBatch(
      ["hold", "keep", "skip"].map((name) => new File([name], `${name}.bin`)),
      processor,
      { concurrency: 1 },
    );
    const ids = batch.getSnapshot().items.map((item) => item.id);
    const run = batch.run();
    await vi.waitFor(() =>
      expect(batch.getSnapshot().items[0]?.status).toBe("running"),
    );
    expect(batch.cancelItem(ids[2]!)).toBe(true);
    expect(batch.cancelItem(ids[0]!)).toBe(true);
    const snapshot = await run;
    expect(snapshot.items.map((item) => item.status)).toEqual([
      "cancelled",
      "succeeded",
      "cancelled",
    ]);
    expect(snapshot.summary).toMatchObject({
      succeeded: 1,
      cancelled: 2,
      settled: 3,
    });
    expect(batch.cancelItem("missing")).toBe(false);
  });

  it("cancels a whole batch before execution and remains single-run", async () => {
    const processor = vi.fn(async (file: File) => success(file));
    const batch = createBatch(
      [new File(["a"], "a.bin"), new File(["b"], "b.bin")],
      processor,
    );
    expect(batch.cancelAll()).toBe(true);
    const first = await batch.run();
    const second = await batch.run();
    expect(first.status).toBe("cancelled");
    expect(second.status).toBe("cancelled");
    expect(first.summary.cancelled).toBe(2);
    expect(processor).not.toHaveBeenCalled();
    expect(batch.cancelAll()).toBe(false);
  });

  it("fails only outputs that exceed per-item or retained-byte limits", async () => {
    const files = [
      new File(["a"], "a.bin"),
      new File(["b"], "b.bin"),
      new File(["c"], "c.bin"),
    ];
    const batch = createBatch(
      files,
      async (file) =>
        success(file, file.name === "c.bin" ? "1234567" : "123456"),
      {
        concurrency: 1,
        limits: {
          maximumOutputBytesPerItem: 6,
          maximumRetainedOutputBytes: 10,
        },
      },
    );
    const snapshot = await batch.run();
    expect(snapshot.items.map((item) => item.status)).toEqual([
      "succeeded",
      "failed",
      "failed",
    ]);
    expect(snapshot.items[1]?.error).toMatchObject({
      code: "LIMIT_EXCEEDED",
      path: "output",
    });
    expect(snapshot.items[2]?.error).toMatchObject({
      code: "LIMIT_EXCEEDED",
      path: "output.blob",
    });
    expect(snapshot.summary.retainedOutputBytes).toBe(6);
  });

  it.each([
    {
      output: {
        blob: new Blob(["x"]),
        fileName: "../unsafe.bin",
        mediaType: "application/octet-stream",
      },
      path: "output.fileName",
    },
    {
      output: {
        blob: new Blob(["x"]),
        fileName: "safe.bin",
        mediaType: "not a mime",
      },
      path: "output.mediaType",
    },
    {
      output: {
        blob: new Blob(["x"]),
        fileName: undefined as never,
        mediaType: "application/octet-stream",
      },
      path: "output.fileName",
    },
    {
      output: {
        blob: new Blob(["x"]),
        fileName: "safe.bin",
        mediaType: undefined as never,
      },
      path: "output.mediaType",
    },
  ])("fails an invalid processor result at $path", async ({ output, path }) => {
    const batch = createBatch([new File(["x"], "input.bin")], async () => ({
      ok: true,
      value: output,
    }));
    const snapshot = await batch.run();
    expect(snapshot.items[0]).toMatchObject({
      status: "failed",
      error: { code: "INVALID_INPUT", path },
    });
  });

  it("releases individual/all outputs and disposes every retained result", async () => {
    const batch = createBatch(
      [new File(["a"], "a.bin"), new File(["b"], "b.bin")],
      async (file) => success(file, "1234"),
    );
    await batch.run();
    let snapshot = batch.getSnapshot();
    const ids = snapshot.items.map((item) => item.id);
    expect(snapshot.summary.retainedOutputBytes).toBe(8);
    expect(batch.releaseResult(ids[0]!)).toBe(true);
    expect(batch.releaseResult(ids[0]!)).toBe(false);
    expect(batch.releaseAllResults()).toBe(1);
    snapshot = batch.getSnapshot();
    expect(snapshot.summary.retainedOutputBytes).toBe(0);
    expect(snapshot.items.every((item) => item.output === null)).toBe(true);
    expect(snapshot.items.every((item) => item.outputReleased)).toBe(true);
    expect(batch.dispose()).toBe(true);
    expect(batch.getSnapshot().disposed).toBe(true);
    expect(batch.dispose()).toBe(false);
    expect(batch.releaseAllResults()).toBe(0);
  });

  it("isolates listener failures from execution", async () => {
    const observed: string[] = [];
    const batch = createBatch([new File(["x"], "x.bin")], async (file) =>
      success(file),
    );
    batch.subscribe(() => {
      throw new Error("view failed");
    });
    batch.subscribe((snapshot) => observed.push(snapshot.status));
    await expect(batch.run()).resolves.toMatchObject({ status: "completed" });
    expect(observed).toContain("running");
    expect(observed.at(-1)).toBe("completed");
  });
});
