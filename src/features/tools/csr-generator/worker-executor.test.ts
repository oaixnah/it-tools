import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type {
  CsrGenerationRequest,
  CsrGenerationResult,
} from "@/lib/tools/csr-generator/types";
import {
  CsrGeneratorWorkerExecutor,
  csrGeneratorWorkerTimeoutMs,
} from "./worker-executor";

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

const request: CsrGenerationRequest = {
  mode: "generate",
  keyAlgorithm: "ecdsa",
  rsaKeySize: 3072,
  hash: "SHA-256",
  curve: "P-256",
  subject: {
    commonName: "example.test",
    organization: "",
    organizationalUnit: "",
    locality: "",
    stateOrProvince: "",
    country: "",
  },
  subjectAlternativeNames: [],
};
const value = {
  csrPem: "pem",
  csrDer: Uint8Array.from([1, 2, 3]),
  report: { schemaVersion: 1 },
  reportJson: "{}",
} as unknown as CsrGenerationResult;

beforeEach(() => {
  FakeWorker.instances = [];
  vi.stubGlobal("Worker", FakeWorker);
  vi.stubGlobal("crypto", { randomUUID: () => "request-id" });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("CsrGeneratorWorkerExecutor", () => {
  it("routes generation through the shared on-demand PKI worker", async () => {
    const progress = vi.fn();
    const promise = new CsrGeneratorWorkerExecutor().execute(request, {
      onProgress: progress,
    });
    const worker = FakeWorker.instances[0]!;
    expect(worker.url).toBe("/workers/certificate.worker.js");
    expect(worker.postMessage).toHaveBeenCalledWith({
      id: "request-id",
      operation: "csr-generate",
      input: request,
    });
    worker.onmessage?.({
      data: { id: "request-id", result: { ok: true, value } },
    } as MessageEvent);
    await expect(promise).resolves.toEqual({ ok: true, value });
    expect(progress).toHaveBeenCalledTimes(2);
    expect(worker.terminate).toHaveBeenCalledOnce();
  });

  it("cancels and terminates generation", async () => {
    const controller = new AbortController();
    const promise = new CsrGeneratorWorkerExecutor().execute(request, {
      signal: controller.signal,
    });
    controller.abort();
    await expect(promise).resolves.toMatchObject({
      ok: false,
      error: { code: "CANCELLED" },
    });
    expect(FakeWorker.instances[0]!.terminate).toHaveBeenCalledOnce();
  });

  it("reports offline warm-up failures", async () => {
    const promise = new CsrGeneratorWorkerExecutor().execute(request);
    FakeWorker.instances[0]!.onerror?.({ message: "" } as ErrorEvent);
    await expect(promise).resolves.toMatchObject({
      ok: false,
      error: {
        message: expect.stringContaining("online once"),
        path: "worker",
      },
    });
  });

  it("stops generation after the safe timeout", async () => {
    vi.useFakeTimers();
    const promise = new CsrGeneratorWorkerExecutor().execute(request);
    await vi.advanceTimersByTimeAsync(csrGeneratorWorkerTimeoutMs);
    await expect(promise).resolves.toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "timeout" },
    });
  });
});
