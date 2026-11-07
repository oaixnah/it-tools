import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SriRequest, SriResult } from "@/lib/tools/sri-integrity/types";
import { SriWorkerExecutor, sriWorkerTimeoutMs } from "./worker-executor";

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

const result: SriResult = {
  mode: "generate",
  digests: [
    { algorithm: "sha384", digest: "digest", metadata: "sha384-digest" },
  ],
  text: "sha384-digest",
  byteLength: 3,
  downloadName: "sri-integrity.txt",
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

describe("SriWorkerExecutor", () => {
  it("routes requests through the shared SHA worker and transfers files", async () => {
    const bytes = new Uint8Array(new ArrayBuffer(3));
    const request: SriRequest = {
      mode: "generate",
      input: { kind: "file", bytes, fileName: "asset.js" },
      algorithms: ["sha384"],
    };
    const progress = vi.fn();
    const promise = new SriWorkerExecutor().execute(request, {
      onProgress: progress,
    });
    const worker = FakeWorker.instances[0]!;
    expect(worker.url).toBe("/workers/hash-hmac.worker.js");
    expect(worker.options).toEqual({ type: "module" });
    expect(worker.postMessage).toHaveBeenCalledWith(
      {
        id: "request-id",
        input: { task: "sri-integrity", request },
      },
      [bytes.buffer],
    );
    worker.onmessage?.({
      data: { id: "request-id", result: { ok: true, value: result } },
    } as MessageEvent);
    await expect(promise).resolves.toEqual({ ok: true, value: result });
    expect(progress).toHaveBeenNthCalledWith(1, {
      phase: "processing",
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

  it("cancels active work and rejects already-aborted requests", async () => {
    const request: SriRequest = {
      mode: "generate",
      input: { kind: "text", text: "abc" },
      algorithms: ["sha384"],
    };
    const controller = new AbortController();
    const promise = new SriWorkerExecutor().execute(request, {
      signal: controller.signal,
    });
    controller.abort();
    await expect(promise).resolves.toMatchObject({
      ok: false,
      error: { code: "CANCELLED" },
    });
    expect(FakeWorker.instances[0]!.terminate).toHaveBeenCalledOnce();

    const alreadyAborted = new AbortController();
    alreadyAborted.abort();
    await expect(
      new SriWorkerExecutor().execute(request, {
        signal: alreadyAborted.signal,
      }),
    ).resolves.toMatchObject({ ok: false, error: { code: "CANCELLED" } });
    expect(FakeWorker.instances).toHaveLength(1);
  });

  it("surfaces worker errors and the safe timeout", async () => {
    const request: SriRequest = {
      mode: "verify",
      input: { kind: "text", text: "abc" },
      metadata: "sha384-value",
    };
    const failure = new SriWorkerExecutor().execute(request);
    FakeWorker.instances[0]!.onerror?.({
      message: "worker failed",
    } as ErrorEvent);
    await expect(failure).resolves.toMatchObject({
      ok: false,
      error: { code: "INTERNAL_ERROR", path: "worker" },
    });

    vi.useFakeTimers();
    const timeout = new SriWorkerExecutor().execute(request);
    await vi.advanceTimersByTimeAsync(sriWorkerTimeoutMs);
    await expect(timeout).resolves.toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "timeout" },
    });
  });
});
