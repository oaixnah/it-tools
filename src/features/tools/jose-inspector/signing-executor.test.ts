import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type {
  JoseSigningRequest,
  JoseSigningResult,
} from "@/lib/tools/jws-signing/types";
import { JoseSigningWorkerExecutor } from "./signing-executor";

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

const request: JoseSigningRequest = {
  algorithm: "HS256",
  serialization: "compact",
  payload: {
    kind: "file",
    bytes: new Uint8Array(new ArrayBuffer(4)),
    fileName: "payload.bin",
  },
  key: {
    kind: "file",
    bytes: new Uint8Array(new ArrayBuffer(3)),
    fileName: "key.jwk",
  },
  protectedHeader: {},
  detached: true,
  unencodedPayload: false,
  referenceTimeSeconds: 1_700_000_000,
};

const result = {
  serialized: "eyJhbGciOiJIUzI1NiJ9..c2ln",
  serialization: "compact",
  algorithm: "HS256",
  detached: true,
  unencodedPayload: false,
  payloadByteLength: 4,
  fileName: "payload.bin",
  key: { keyType: "oct", sourceFormat: "jwk" },
  warnings: [],
  report: {
    kind: "jose",
    family: "jws",
    serialization: "compact",
    validStructure: true,
    verification: {
      status: "complete",
      attempted: 1,
      valid: 1,
      invalid: 0,
      unresolved: 0,
    },
    decrypted: false,
    headers: [],
    payload: { kind: "detached" },
    signatures: [],
    recipients: [],
    claims: [],
    issues: [],
    warnings: [],
    inspectedAt: "2023-11-14T22:13:20.000Z",
    stats: { inputBytes: 1, outputBytes: 1 },
  },
  reportJson: "{}",
} satisfies JoseSigningResult;

beforeEach(() => {
  FakeWorker.instances = [];
  vi.stubGlobal("Worker", FakeWorker);
  vi.stubGlobal("crypto", { randomUUID: () => "request-id" });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("JoseSigningWorkerExecutor", () => {
  it("routes payload and key bytes through the existing crypto worker", async () => {
    const promise = new JoseSigningWorkerExecutor().execute(request);
    const worker = FakeWorker.instances[0]!;
    expect(worker.url).toBe("/workers/hash-hmac.worker.js");
    expect(worker.postMessage).toHaveBeenCalledWith(
      {
        id: "request-id",
        input: { task: "jws-signing", request },
      },
      [
        request.payload.kind === "file" ? request.payload.bytes.buffer : null,
        request.key.kind === "file" ? request.key.bytes.buffer : null,
      ],
    );
    worker.onmessage?.({
      data: { id: "request-id", result: { ok: true, value: result } },
    } as MessageEvent);
    await expect(promise).resolves.toEqual({ ok: true, value: result });
    expect(worker.terminate).toHaveBeenCalledOnce();
  });

  it("cancels and times out active signing tasks", async () => {
    const controller = new AbortController();
    const cancelled = new JoseSigningWorkerExecutor().execute(request, {
      signal: controller.signal,
    });
    controller.abort();
    await expect(cancelled).resolves.toMatchObject({
      ok: false,
      error: { code: "CANCELLED" },
    });
    expect(FakeWorker.instances[0]?.terminate).toHaveBeenCalledOnce();

    vi.useFakeTimers();
    const timedOut = new JoseSigningWorkerExecutor().execute(request);
    await vi.advanceTimersByTimeAsync(30_000);
    await expect(timedOut).resolves.toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "timeout" },
    });
    expect(FakeWorker.instances[1]?.terminate).toHaveBeenCalledOnce();
  });
});
