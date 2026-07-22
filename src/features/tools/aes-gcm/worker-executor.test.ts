import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { AesGcmRequest, AesGcmResult } from "@/lib/tools/aes-gcm/types";
import { AesGcmWorkerExecutor, aesGcmWorkerTimeoutMs } from "./worker-executor";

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

const textRequest: AesGcmRequest = {
  operation: "encrypt",
  key: {
    kind: "encoded",
    encoded: { encoding: "base64url", value: "key" },
  },
  plaintext: { kind: "text", text: "hello" },
};

const result: AesGcmResult = {
  operation: "encrypt",
  algorithm: "AES-GCM",
  keyLength: 256,
  inputKind: "text",
  inputByteLength: 5,
  ivBytes: new Uint8Array(12),
  additionalDataBytes: new Uint8Array(),
  ciphertextBytes: new Uint8Array([1, 2, 3]),
  tagBytes: new Uint8Array(16),
  authentication: "created",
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

describe("AesGcmWorkerExecutor", () => {
  it("routes through the shared crypto worker and reports progress", async () => {
    const progress = vi.fn();
    const promise = new AesGcmWorkerExecutor().execute(textRequest, {
      onProgress: progress,
    });
    const worker = FakeWorker.instances[0]!;

    expect(worker.url).toBe("/workers/hash-hmac.worker.js");
    expect(worker.options).toEqual({ type: "module" });
    expect(worker.postMessage).toHaveBeenCalledWith(
      {
        id: "request-id",
        input: { task: "aes-gcm", request: textRequest },
      },
      [],
    );
    worker.onmessage?.({
      data: { id: "other-id", result: { ok: true, value: result } },
    } as MessageEvent);
    expect(worker.terminate).not.toHaveBeenCalled();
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

  it("transfers plaintext and ciphertext file buffers", () => {
    const plaintext = new Uint8Array(new ArrayBuffer(4));
    const encryptRequest: AesGcmRequest = {
      ...textRequest,
      plaintext: { kind: "file", bytes: plaintext, fileName: "plain.bin" },
    };
    void new AesGcmWorkerExecutor().execute(encryptRequest);
    expect(FakeWorker.instances[0]!.postMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        input: { task: "aes-gcm", request: encryptRequest },
      }),
      [plaintext.buffer],
    );

    const ciphertext = new Uint8Array(new ArrayBuffer(3));
    const decryptRequest: AesGcmRequest = {
      operation: "decrypt",
      key: textRequest.key,
      source: {
        kind: "fields",
        iv: { encoding: "hex", value: "00".repeat(12) },
        ciphertext: {
          kind: "file",
          bytes: ciphertext,
          fileName: "cipher.bin",
        },
        tag: { encoding: "hex", value: "00".repeat(16) },
      },
      outputKind: "file",
    };
    void new AesGcmWorkerExecutor().execute(decryptRequest);
    expect(FakeWorker.instances[1]!.postMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        input: { task: "aes-gcm", request: decryptRequest },
      }),
      [ciphertext.buffer],
    );
  });

  it("cancels active and already-aborted requests", async () => {
    const controller = new AbortController();
    const promise = new AesGcmWorkerExecutor().execute(textRequest, {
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
      new AesGcmWorkerExecutor().execute(textRequest, {
        signal: alreadyAborted.signal,
      }),
    ).resolves.toMatchObject({ ok: false, error: { code: "CANCELLED" } });
    expect(FakeWorker.instances).toHaveLength(1);
  });

  it("surfaces worker errors and the safe timeout", async () => {
    const failure = new AesGcmWorkerExecutor().execute(textRequest);
    FakeWorker.instances[0]!.onerror?.({
      message: "worker failed",
    } as ErrorEvent);
    await expect(failure).resolves.toMatchObject({
      ok: false,
      error: { code: "INTERNAL_ERROR", path: "worker" },
    });

    vi.useFakeTimers();
    const timeout = new AesGcmWorkerExecutor().execute(textRequest);
    await vi.advanceTimersByTimeAsync(aesGcmWorkerTimeoutMs);
    await expect(timeout).resolves.toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "timeout" },
    });
  });
});
