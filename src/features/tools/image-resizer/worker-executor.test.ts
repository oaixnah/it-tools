import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  imageTransformationWorkerTimeoutMs,
  imageTransformationWorkerUrl,
  type ImageResizeResult,
  type ImageResizeWorkerRequest,
} from "@/lib/tools/image-transformation/types";
import { ImageTransformationWorkerExecutor } from "../image-transformation-worker-executor";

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

const request: ImageResizeWorkerRequest = {
  task: "resize",
  file: new File(["image"], "private.png", { type: "image/png" }),
  options: {
    width: 100,
    height: 100,
    mode: "contain",
    outputFormat: "source",
    quality: 85,
  },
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

describe("ImageTransformationWorkerExecutor", () => {
  it("posts the File, reports progress, and forwards its result", async () => {
    const progress = vi.fn();
    const promise =
      new ImageTransformationWorkerExecutor<ImageResizeResult>().execute(
        request,
        { onProgress: progress },
      );
    const worker = FakeWorker.instances[0]!;
    expect(worker.url).toBe(imageTransformationWorkerUrl);
    expect(worker.options).toEqual({ type: "module" });
    expect(worker.postMessage).toHaveBeenCalledWith({
      id: "request-id",
      input: request,
    });
    worker.onmessage?.({
      data: {
        id: "request-id",
        result: {
          ok: false,
          error: { code: "INVALID_INPUT", message: "example" },
        },
      },
    } as MessageEvent);
    await expect(promise).resolves.toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT" },
    });
    expect(progress).toHaveBeenCalledWith({
      phase: "processing",
      completed: 0,
      total: 1,
    });
    expect(worker.terminate).toHaveBeenCalledOnce();
  });

  it("cancels active and already-aborted work", async () => {
    const controller = new AbortController();
    const promise =
      new ImageTransformationWorkerExecutor<ImageResizeResult>().execute(
        request,
        { signal: controller.signal },
      );
    controller.abort();
    await expect(promise).resolves.toMatchObject({
      ok: false,
      error: { code: "CANCELLED" },
    });
    expect(FakeWorker.instances[0]!.terminate).toHaveBeenCalledOnce();

    const stopped = new AbortController();
    stopped.abort();
    await expect(
      new ImageTransformationWorkerExecutor<ImageResizeResult>().execute(
        request,
        { signal: stopped.signal },
      ),
    ).resolves.toMatchObject({
      ok: false,
      error: { code: "CANCELLED" },
    });
  });

  it("returns stable worker and timeout errors", async () => {
    const failed =
      new ImageTransformationWorkerExecutor<ImageResizeResult>().execute(
        request,
      );
    FakeWorker.instances[0]!.onerror?.({ message: "failed" } as ErrorEvent);
    await expect(failed).resolves.toMatchObject({
      ok: false,
      error: { code: "INTERNAL_ERROR", path: "worker" },
    });

    vi.useFakeTimers();
    const timeout =
      new ImageTransformationWorkerExecutor<ImageResizeResult>().execute(
        request,
      );
    await vi.advanceTimersByTimeAsync(imageTransformationWorkerTimeoutMs);
    await expect(timeout).resolves.toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "timeout" },
    });
  });
});
