import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  fileInspectionWorkerTimeoutMs,
  type FileTypeInspectionResult,
  type FileTypeWorkerRequest,
} from "@/lib/tools/file-inspection/types";
import { FileInspectionWorkerExecutor } from "../file-inspection-worker-executor";

class FakeWorker {
  static instances: FakeWorker[] = [];
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: ((event: ErrorEvent) => void) | null = null;
  terminate = vi.fn();
  postMessage = vi.fn();

  constructor(
    public url: string,
    public options: WorkerOptions,
  ) {
    FakeWorker.instances.push(this);
  }
}

const request: FileTypeWorkerRequest = {
  task: "file-type",
  file: new File(["x"], "x.bin"),
};

beforeEach(() => {
  FakeWorker.instances = [];
  vi.stubGlobal("Worker", FakeWorker);
  vi.stubGlobal("crypto", { randomUUID: () => "request-id" });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("FileInspectionWorkerExecutor", () => {
  it("posts the File without transferring a full byte buffer", async () => {
    const progress = vi.fn();
    const promise = new FileInspectionWorkerExecutor<
      FileTypeWorkerRequest,
      FileTypeInspectionResult
    >().execute(request, { onProgress: progress });
    const worker = FakeWorker.instances[0]!;
    expect(worker.url).toBe("/workers/file-inspection.worker.js");
    expect(worker.postMessage).toHaveBeenCalledWith({
      id: "request-id",
      input: request,
    });
    worker.onmessage?.({
      data: {
        id: "request-id",
        result: {
          ok: true,
          value: { report: {}, reportJson: "{}" },
        },
      },
    } as MessageEvent);
    await expect(promise).resolves.toMatchObject({ ok: true });
    expect(progress).toHaveBeenNthCalledWith(1, {
      phase: "reading",
      completed: 0,
      total: 1,
    });
    expect(progress).toHaveBeenNthCalledWith(2, {
      phase: "complete",
      completed: 1,
      total: 1,
    });
    expect(worker.terminate).toHaveBeenCalledOnce();
  });

  it("cancels active work and rejects an already-aborted request", async () => {
    const controller = new AbortController();
    const promise = new FileInspectionWorkerExecutor<
      FileTypeWorkerRequest,
      FileTypeInspectionResult
    >().execute(request, { signal: controller.signal });
    controller.abort();
    await expect(promise).resolves.toMatchObject({
      ok: false,
      error: { code: "CANCELLED" },
    });
    expect(FakeWorker.instances[0]!.terminate).toHaveBeenCalledOnce();

    const stopped = new AbortController();
    stopped.abort();
    await expect(
      new FileInspectionWorkerExecutor<
        FileTypeWorkerRequest,
        FileTypeInspectionResult
      >().execute(request, { signal: stopped.signal }),
    ).resolves.toMatchObject({ ok: false, error: { code: "CANCELLED" } });
  });

  it("returns stable worker and timeout errors", async () => {
    const failed = new FileInspectionWorkerExecutor<
      FileTypeWorkerRequest,
      FileTypeInspectionResult
    >().execute(request);
    FakeWorker.instances[0]!.onerror?.({
      message: "worker failed",
    } as ErrorEvent);
    await expect(failed).resolves.toMatchObject({
      ok: false,
      error: { code: "INTERNAL_ERROR", path: "worker" },
    });

    vi.useFakeTimers();
    const timeout = new FileInspectionWorkerExecutor<
      FileTypeWorkerRequest,
      FileTypeInspectionResult
    >().execute(request);
    await vi.advanceTimersByTimeAsync(fileInspectionWorkerTimeoutMs);
    await expect(timeout).resolves.toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "timeout" },
    });
  });
});
