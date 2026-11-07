import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type {
  CertificateInspectionRequest,
  CertificateInspectionResult,
} from "@/lib/tools/certificate/types";
import { executeEncoding } from "@/lib/tools/encoding/transform";
import type {
  JoseVerificationRequest,
  JoseVerificationResult,
} from "@/lib/tools/jws-verification/types";
import type { ToolExecutor } from "@/lib/tools/types";
import { JoseVerificationWorkerExecutor } from "./verification-executor";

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

const token = "eyJhbGciOiJSUzI1NiJ9.e30.c2ln";
const inspected = executeEncoding({
  kind: "jose-inspect",
  text: token,
  referenceTimeSeconds: 1_700_000_000,
});
if (!inspected.ok || inspected.value.kind !== "jose") {
  throw new Error("JOSE test fixture could not be inspected.");
}
const verificationResult: JoseVerificationResult = {
  report: {
    ...inspected.value,
    signatures: inspected.value.signatures.map((signature) => ({
      ...signature,
      verification: { status: "valid", keyType: "RSA" },
    })),
    verification: {
      status: "complete",
      attempted: 1,
      valid: 1,
      invalid: 0,
      unresolved: 0,
    },
  },
  reportJson: "{}",
};

const certificateResult = {
  publicKeySpki: new Uint8Array([4, 5, 6]),
  normalizedPem: "-----BEGIN CERTIFICATE-----\nCERT\n-----END CERTIFICATE-----",
  reportJson: "{}",
  report: {
    schemaVersion: 1,
    sourceFormat: "pem",
    serialNumber: "01:02",
    subject: { displayName: "CN=certificate.example", attributes: [] },
    issuer: { displayName: "CN=issuer.example", attributes: [] },
    validity: {
      notBefore: "2026-01-01T00:00:00.000Z",
      notAfter: "2026-12-31T00:00:00.000Z",
      status: "current",
    },
    signature: { name: "RSA", hash: "SHA-256" },
    publicKey: { kind: "rsa", name: "RSA", modulusLength: 2048 },
    fingerprints: { sha256: "aa:bb", sha1: "cc:dd" },
    extensions: {
      subjectAlternativeNames: [],
      keyUsage: ["key-encipherment"],
      extendedKeyUsage: [],
      unknown: [],
    },
    selfSigned: "not-self-issued",
    trustEvaluation: "not-evaluated",
    findings: [
      {
        code: "TRUST_NOT_EVALUATED",
        severity: "info",
        path: "trustEvaluation",
      },
    ],
  },
} satisfies CertificateInspectionResult;

function certificateExecutor(
  execute: ToolExecutor<
    CertificateInspectionRequest,
    CertificateInspectionResult
  >["execute"],
) {
  return { execute } satisfies ToolExecutor<
    CertificateInspectionRequest,
    CertificateInspectionResult
  >;
}

function request(
  key: JoseVerificationRequest["key"],
  detachedPayload?: JoseVerificationRequest["detachedPayload"],
): JoseVerificationRequest {
  return {
    source: token,
    referenceTimeSeconds: 1_700_000_000,
    key,
    detachedPayload,
  };
}

beforeEach(() => {
  FakeWorker.instances = [];
  vi.stubGlobal("Worker", FakeWorker);
  vi.stubGlobal("crypto", { randomUUID: () => "request-id" });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("JoseVerificationWorkerExecutor", () => {
  it("routes key and detached bytes through the existing crypto worker", async () => {
    const key = new Uint8Array(new ArrayBuffer(3));
    const payload = new Uint8Array(new ArrayBuffer(4));
    const input = request(
      {
        kind: "public-key",
        source: { kind: "file", bytes: key, fileName: "public.der" },
      },
      { kind: "file", bytes: payload, fileName: "payload.bin" },
    );
    const promise = new JoseVerificationWorkerExecutor().execute(input);
    const worker = FakeWorker.instances[0]!;
    expect(worker.url).toBe("/workers/hash-hmac.worker.js");
    expect(worker.postMessage).toHaveBeenCalledWith(
      {
        id: "request-id",
        input: { task: "jws-verification", request: input },
      },
      [key.buffer, payload.buffer],
    );
    worker.onmessage?.({
      data: {
        id: "request-id",
        result: { ok: true, value: verificationResult },
      },
    } as MessageEvent);
    await expect(promise).resolves.toEqual({
      ok: true,
      value: verificationResult,
    });
    expect(worker.terminate).toHaveBeenCalledOnce();
  });

  it("extracts certificate SPKI and keeps trust separate from validity", async () => {
    const inspect = vi.fn(async () => ({
      ok: true as const,
      value: certificateResult,
    }));
    const input = request({
      kind: "x509-certificate",
      source: { kind: "text", text: "CERTIFICATE SECRET MARKER" },
    });
    const promise = new JoseVerificationWorkerExecutor(
      certificateExecutor(inspect),
    ).execute(input);
    await vi.waitFor(() => expect(FakeWorker.instances).toHaveLength(1));
    expect(inspect).toHaveBeenCalledWith(
      {
        source: input.key.source,
        referenceTime: "2023-11-14T22:13:20.000Z",
      },
      { signal: expect.any(AbortSignal) },
    );
    const worker = FakeWorker.instances[0]!;
    const posted = worker.postMessage.mock.calls[0]![0];
    expect(posted.input.request.key).toMatchObject({
      kind: "public-key",
      source: { kind: "file", fileName: "certificate-public-key.der" },
    });
    worker.onmessage?.({
      data: {
        id: "request-id",
        result: { ok: true, value: verificationResult },
      },
    } as MessageEvent);

    const completed = await promise;
    expect(completed).toMatchObject({
      ok: true,
      value: {
        report: {
          verification: {
            valid: 1,
            certificate: {
              subject: "CN=certificate.example",
              keyUsageAllowsDigitalSignature: false,
              trustEvaluation: "not-evaluated",
            },
          },
        },
      },
    });
    if (completed.ok) {
      expect(completed.value.reportJson).not.toContain("SECRET MARKER");
      expect(completed.value.reportJson).not.toContain("PUBLIC KEY");
    }
  });

  it("cancels an active verification and terminates the worker", async () => {
    const controller = new AbortController();
    const promise = new JoseVerificationWorkerExecutor().execute(
      request({
        kind: "jwk-or-jwks",
        source: { kind: "text", text: "{}" },
      }),
      { signal: controller.signal },
    );
    const worker = FakeWorker.instances[0]!;
    controller.abort();
    await expect(promise).resolves.toMatchObject({
      ok: false,
      error: { code: "CANCELLED" },
    });
    expect(worker.terminate).toHaveBeenCalledOnce();
  });

  it("applies one 30 second deadline to an active verification", async () => {
    vi.useFakeTimers();
    const promise = new JoseVerificationWorkerExecutor().execute(
      request({
        kind: "jwk-or-jwks",
        source: { kind: "text", text: "{}" },
      }),
    );
    const worker = FakeWorker.instances[0]!;

    await vi.advanceTimersByTimeAsync(30_000);

    await expect(promise).resolves.toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "timeout" },
    });
    expect(worker.terminate).toHaveBeenCalledOnce();
  });
});
