import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { CertificateInspectionResult } from "@/lib/tools/certificate/types";
import {
  CertificateWorkerExecutor,
  certificateWorkerTimeoutMs,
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

const request = { source: { kind: "text" as const, text: "certificate" } };
const value = {
  report: { schemaVersion: 1 },
  reportJson: "{}",
  normalizedPem: "pem",
} as unknown as CertificateInspectionResult;

beforeEach(() => {
  FakeWorker.instances = [];
  vi.stubGlobal("Worker", FakeWorker);
  vi.stubGlobal("crypto", { randomUUID: () => "request-id" });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("CertificateWorkerExecutor", () => {
  it("runs the on-demand certificate worker and reports completion", async () => {
    const progress = vi.fn();
    const promise = new CertificateWorkerExecutor().execute(request, {
      onProgress: progress,
    });
    const worker = FakeWorker.instances[0]!;
    expect(worker.url).toBe("/workers/certificate.worker.js");
    expect(worker.options).toEqual({ type: "module" });
    expect(worker.postMessage).toHaveBeenCalledWith(
      {
        id: "request-id",
        operation: "certificate",
        input: request,
      },
      [],
    );
    worker.onmessage?.({
      data: { id: "request-id", result: { ok: true, value } },
    } as MessageEvent);
    await expect(promise).resolves.toEqual({ ok: true, value });
    expect(progress).toHaveBeenCalledTimes(2);
    expect(worker.terminate).toHaveBeenCalledOnce();
  });

  it("cancels and terminates the worker", async () => {
    const controller = new AbortController();
    const promise = new CertificateWorkerExecutor().execute(request, {
      signal: controller.signal,
    });
    controller.abort();
    await expect(promise).resolves.toMatchObject({
      ok: false,
      error: { code: "CANCELLED" },
    });
    expect(FakeWorker.instances[0]!.terminate).toHaveBeenCalledOnce();
  });

  it("rejects already-cancelled requests", async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(
      new CertificateWorkerExecutor().execute(request, {
        signal: controller.signal,
      }),
    ).resolves.toMatchObject({ ok: false, error: { code: "CANCELLED" } });
    expect(FakeWorker.instances).toHaveLength(0);
  });

  it("explains that an unavailable worker may need online warm-up", async () => {
    const promise = new CertificateWorkerExecutor().execute(request);
    FakeWorker.instances[0]!.onerror?.({ message: "" } as ErrorEvent);
    await expect(promise).resolves.toMatchObject({
      ok: false,
      error: {
        message: expect.stringContaining("online once"),
        path: "worker",
      },
    });
  });

  it("returns structured parser errors and still terminates the worker", async () => {
    const promise = new CertificateWorkerExecutor().execute(request);
    const worker = FakeWorker.instances[0]!;
    worker.onmessage?.({
      data: {
        id: "request-id",
        result: {
          ok: false,
          error: {
            code: "INVALID_INPUT",
            message: "Malformed ASN.1 certificate.",
            path: "certificate",
          },
        },
      },
    } as MessageEvent);

    await expect(promise).resolves.toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "certificate" },
    });
    expect(worker.terminate).toHaveBeenCalledOnce();
  });

  it("stops parsing after the safe timeout", async () => {
    vi.useFakeTimers();
    const promise = new CertificateWorkerExecutor().execute(request);
    await vi.advanceTimersByTimeAsync(certificateWorkerTimeoutMs);
    await expect(promise).resolves.toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "timeout" },
    });
  });
});
