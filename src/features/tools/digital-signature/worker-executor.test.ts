import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type {
  DigitalSignatureRequest,
  DigitalSignatureResult,
} from "@/lib/tools/digital-signature/types";
import {
  DigitalSignatureWorkerExecutor,
  digitalSignatureWorkerTimeoutMs,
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

const textRequest: DigitalSignatureRequest = {
  mode: "sign",
  algorithm: "ecdsa",
  hash: "SHA-256",
  curve: "P-256",
  encoding: "base64",
  ecdsaFormat: "der",
  data: { kind: "text", text: "hello" },
  key: { kind: "text", text: "PRIVATE" },
};

const result: DigitalSignatureResult = {
  mode: "sign",
  algorithm: "ecdsa",
  hash: "SHA-256",
  curve: "P-256",
  dataByteLength: 5,
  encoding: "base64",
  signatureFormat: "der",
  signatureText: "MEUCIQ",
  signatureBytes: new Uint8Array([1, 2, 3]),
  verification: "valid",
  key: { keyType: "EC", curve: "P-256", thumbprint: "thumbprint" },
  warnings: [],
  reportJson: "{}",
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

describe("DigitalSignatureWorkerExecutor", () => {
  it("routes through the shared crypto worker and transfers both file buffers", async () => {
    const data = new Uint8Array(new ArrayBuffer(4));
    const key = new Uint8Array(new ArrayBuffer(3));
    const request: DigitalSignatureRequest = {
      ...textRequest,
      data: { kind: "file", bytes: data, fileName: "message.bin" },
      key: { kind: "file", bytes: key, fileName: "private.der" },
    };
    const progress = vi.fn();
    const promise = new DigitalSignatureWorkerExecutor().execute(request, {
      onProgress: progress,
    });
    const worker = FakeWorker.instances[0]!;
    expect(worker.url).toBe("/workers/hash-hmac.worker.js");
    expect(worker.options).toEqual({ type: "module" });
    expect(worker.postMessage).toHaveBeenCalledWith(
      {
        id: "request-id",
        input: { task: "digital-signature", request },
      },
      [data.buffer, key.buffer],
    );
    worker.onmessage?.({
      data: { id: "request-id", result: { ok: true, value: result } },
    } as MessageEvent);
    await expect(promise).resolves.toEqual({ ok: true, value: result });
    expect(progress).toHaveBeenCalledTimes(2);
    expect(worker.terminate).toHaveBeenCalledOnce();
  });

  it("cancels active and already-aborted requests", async () => {
    const controller = new AbortController();
    const promise = new DigitalSignatureWorkerExecutor().execute(textRequest, {
      signal: controller.signal,
    });
    controller.abort();
    await expect(promise).resolves.toMatchObject({
      ok: false,
      error: { code: "CANCELLED" },
    });
    expect(FakeWorker.instances[0]!.terminate).toHaveBeenCalledOnce();

    const aborted = new AbortController();
    aborted.abort();
    await expect(
      new DigitalSignatureWorkerExecutor().execute(textRequest, {
        signal: aborted.signal,
      }),
    ).resolves.toMatchObject({ ok: false, error: { code: "CANCELLED" } });
    expect(FakeWorker.instances).toHaveLength(1);
  });

  it("surfaces worker errors and the safe timeout", async () => {
    const failed = new DigitalSignatureWorkerExecutor().execute(textRequest);
    FakeWorker.instances[0]!.onerror?.({
      message: "worker failed",
    } as ErrorEvent);
    await expect(failed).resolves.toMatchObject({
      ok: false,
      error: { code: "INTERNAL_ERROR", path: "worker" },
    });

    vi.useFakeTimers();
    const timedOut = new DigitalSignatureWorkerExecutor().execute(textRequest);
    await vi.advanceTimersByTimeAsync(digitalSignatureWorkerTimeoutMs);
    await expect(timedOut).resolves.toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "timeout" },
    });
  });
});
