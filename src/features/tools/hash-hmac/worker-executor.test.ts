import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { HashRequest, HashResult } from "@/lib/tools/hash-hmac/types";
import { HashWorkerExecutor, hashWorkerTimeoutMs } from "./worker-executor";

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

function request(
  input: HashRequest["input"],
  algorithm: HashRequest["algorithm"] = "SHA-256",
): HashRequest {
  return {
    mode: "hash",
    algorithm,
    input,
    outputEncoding: "hex",
  };
}

const result: HashResult = {
  mode: "hash",
  algorithm: "SHA-256",
  outputEncoding: "hex",
  digest: "abc",
  text: "abc",
  byteLength: 3,
  downloadName: "sha256.txt",
  match: null,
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

describe("HashWorkerExecutor", () => {
  it("transfers file bytes and reports processing progress", async () => {
    const executor = new HashWorkerExecutor();
    const progress = vi.fn();
    const bytes = new Uint8Array(new ArrayBuffer(3));
    const promise = executor.execute(
      request({ kind: "file", bytes, fileName: "sample.bin" }),
      { onProgress: progress },
    );
    const worker = FakeWorker.instances[0]!;
    expect(worker.url).toBe("/workers/hash-hmac.worker.js");
    expect(worker.postMessage).toHaveBeenCalledWith(
      {
        id: "request-id",
        input: { task: "hash-hmac", request: expect.any(Object) },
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

  it("cancels by terminating the worker", async () => {
    const executor = new HashWorkerExecutor();
    const controller = new AbortController();
    const promise = executor.execute(request({ kind: "text", text: "abc" }), {
      signal: controller.signal,
    });
    controller.abort();
    await expect(promise).resolves.toMatchObject({
      ok: false,
      error: { code: "CANCELLED" },
    });
    expect(FakeWorker.instances[0]!.terminate).toHaveBeenCalledOnce();
  });

  it("routes non-native algorithms to the on-demand checksum worker", async () => {
    const promise = new HashWorkerExecutor().execute(
      request({ kind: "text", text: "abc" }, "BLAKE3-256"),
    );
    const worker = FakeWorker.instances[0]!;
    expect(worker.url).toBe("/workers/checksum.worker.js");
    worker.onmessage?.({
      data: { id: "request-id", result: { ok: true, value: result } },
    } as MessageEvent);
    await expect(promise).resolves.toEqual({ ok: true, value: result });
  });

  it("rejects already-cancelled requests without creating a worker", async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(
      new HashWorkerExecutor().execute(request({ kind: "text", text: "abc" }), {
        signal: controller.signal,
      }),
    ).resolves.toMatchObject({ ok: false, error: { code: "CANCELLED" } });
    expect(FakeWorker.instances).toHaveLength(0);
  });

  it("surfaces worker execution errors", async () => {
    const promise = new HashWorkerExecutor().execute(
      request({ kind: "text", text: "abc" }, "CRC-32"),
    );
    const worker = FakeWorker.instances[0]!;
    worker.onerror?.({ message: "checksum failed" } as ErrorEvent);
    await expect(promise).resolves.toMatchObject({
      ok: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "checksum failed",
        path: "worker",
      },
    });
    expect(worker.terminate).toHaveBeenCalledOnce();
  });

  it("stops calculations after the safe timeout", async () => {
    vi.useFakeTimers();
    const promise = new HashWorkerExecutor().execute(
      request({ kind: "text", text: "abc" }),
    );
    await vi.advanceTimersByTimeAsync(hashWorkerTimeoutMs);
    await expect(promise).resolves.toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "timeout" },
    });
    expect(FakeWorker.instances[0]!.terminate).toHaveBeenCalledOnce();
  });
});
