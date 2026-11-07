import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type {
  PkiFormatRequest,
  PkiFormatResult,
} from "@/lib/tools/pki-format/types";
import { PemDerWorkerExecutor, pemDerWorkerTimeoutMs } from "./worker-executor";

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

const request: PkiFormatRequest = {
  source: { kind: "text", text: "pem" },
};
const value: PkiFormatResult = {
  status: "ambiguous",
  candidates: ["spki-public-key", "pkcs8-private-key"],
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

describe("PemDerWorkerExecutor", () => {
  it("routes requests through the shared on-demand PKI worker", async () => {
    const progress = vi.fn();
    const promise = new PemDerWorkerExecutor().execute(request, {
      onProgress: progress,
    });
    const worker = FakeWorker.instances[0]!;
    expect(worker.url).toBe("/workers/certificate.worker.js");
    expect(worker.postMessage).toHaveBeenCalledWith({
      id: "request-id",
      operation: "pem-der-convert",
      input: request,
    });
    worker.onmessage?.({
      data: { id: "request-id", result: { ok: true, value } },
    } as MessageEvent);
    await expect(promise).resolves.toEqual({ ok: true, value });
    expect(progress).toHaveBeenCalledTimes(2);
    expect(worker.terminate).toHaveBeenCalledOnce();
  });

  it("cancels active work and rejects already-aborted requests", async () => {
    const controller = new AbortController();
    const promise = new PemDerWorkerExecutor().execute(request, {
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
      new PemDerWorkerExecutor().execute(request, {
        signal: alreadyAborted.signal,
      }),
    ).resolves.toMatchObject({ ok: false, error: { code: "CANCELLED" } });
    expect(FakeWorker.instances).toHaveLength(1);
  });

  it("surfaces offline errors and the safe timeout", async () => {
    const failure = new PemDerWorkerExecutor().execute(request);
    FakeWorker.instances[0]!.onerror?.({ message: "" } as ErrorEvent);
    await expect(failure).resolves.toMatchObject({
      ok: false,
      error: {
        path: "worker",
        message: expect.stringContaining("online once"),
      },
    });

    vi.useFakeTimers();
    const timeout = new PemDerWorkerExecutor().execute(request);
    await vi.advanceTimersByTimeAsync(pemDerWorkerTimeoutMs);
    await expect(timeout).resolves.toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "timeout" },
    });
  });
});
