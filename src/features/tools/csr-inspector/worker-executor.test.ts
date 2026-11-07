import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { CsrInspectionResult } from "@/lib/tools/csr/types";
import { CsrWorkerExecutor, csrWorkerTimeoutMs } from "./worker-executor";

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

const request = { source: { kind: "text" as const, text: "csr" } };
const value = {
  report: { schemaVersion: 1 },
  reportJson: "{}",
  normalizedPem: "pem",
} as unknown as CsrInspectionResult;

beforeEach(() => {
  FakeWorker.instances = [];
  vi.stubGlobal("Worker", FakeWorker);
  vi.stubGlobal("crypto", { randomUUID: () => "request-id" });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("CsrWorkerExecutor", () => {
  it("routes requests through the shared on-demand PKI worker", async () => {
    const progress = vi.fn();
    const promise = new CsrWorkerExecutor().execute(request, {
      onProgress: progress,
    });
    const worker = FakeWorker.instances[0]!;
    expect(worker.url).toBe("/workers/certificate.worker.js");
    expect(worker.options).toEqual({ type: "module" });
    expect(worker.postMessage).toHaveBeenCalledWith({
      id: "request-id",
      operation: "csr",
      input: request,
    });
    worker.onmessage?.({
      data: { id: "request-id", result: { ok: true, value } },
    } as MessageEvent);
    await expect(promise).resolves.toEqual({ ok: true, value });
    expect(progress).toHaveBeenCalledTimes(2);
    expect(worker.terminate).toHaveBeenCalledOnce();
  });

  it("cancels and terminates parsing", async () => {
    const controller = new AbortController();
    const promise = new CsrWorkerExecutor().execute(request, {
      signal: controller.signal,
    });
    controller.abort();
    await expect(promise).resolves.toMatchObject({
      ok: false,
      error: { code: "CANCELLED" },
    });
    expect(FakeWorker.instances[0]!.terminate).toHaveBeenCalledOnce();
  });

  it("returns an offline warm-up error", async () => {
    const promise = new CsrWorkerExecutor().execute(request);
    FakeWorker.instances[0]!.onerror?.({ message: "" } as ErrorEvent);
    await expect(promise).resolves.toMatchObject({
      ok: false,
      error: {
        message: expect.stringContaining("online once"),
        path: "worker",
      },
    });
  });

  it("stops parsing after the safe timeout", async () => {
    vi.useFakeTimers();
    const promise = new CsrWorkerExecutor().execute(request);
    await vi.advanceTimersByTimeAsync(csrWorkerTimeoutMs);
    await expect(promise).resolves.toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "timeout" },
    });
  });
});
