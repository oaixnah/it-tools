import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type {
  CertificateInspectionRequest,
  CertificateInspectionResult,
} from "@/lib/tools/certificate/types";
import type {
  DigitalSignatureRequest,
  DigitalSignatureResult,
} from "@/lib/tools/digital-signature/types";
import {
  DigitalSignatureWorkerExecutor,
  digitalSignatureWorkerTimeoutMs,
} from "./worker-executor";
import type {
  ToolExecutionOptions,
  ToolExecutionResult,
  ToolExecutor,
} from "@/lib/tools/types";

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
  key: {
    keyType: "EC",
    curve: "P-256",
    thumbprint: "thumbprint",
    source: "private-key",
  },
  warnings: [],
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
    signature: { name: "ECDSA", hash: "SHA-256" },
    publicKey: { kind: "ec", name: "ECDSA", namedCurve: "P-256" },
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

  it("extracts an SPKI with the certificate worker before verifying", async () => {
    const inspect = vi.fn(async () => ({
      ok: true as const,
      value: certificateResult,
    }));
    const request: DigitalSignatureRequest = {
      ...textRequest,
      mode: "verify",
      ecdsaFormat: "auto",
      signature: "MEUCIQ",
      verificationKeyKind: "x509-certificate",
      key: { kind: "text", text: "CERTIFICATE" },
    };
    const promise = new DigitalSignatureWorkerExecutor(
      certificateExecutor(inspect),
    ).execute(request);

    await vi.waitFor(() => expect(FakeWorker.instances).toHaveLength(1));
    expect(inspect).toHaveBeenCalledWith(
      { source: request.key },
      { signal: expect.any(AbortSignal) },
    );
    const worker = FakeWorker.instances[0]!;
    const posted = worker.postMessage.mock.calls[0]![0];
    expect(posted.input.request).toMatchObject({
      mode: "verify",
      verificationKeyKind: "public-key",
      key: {
        kind: "file",
        fileName: "certificate-public-key.der",
      },
    });
    expect(posted.input.request.key.bytes).toEqual(
      certificateResult.publicKeySpki,
    );
    const verified: DigitalSignatureResult = {
      ...result,
      mode: "verify",
      signatureText: "MEUCIQ",
      key: { ...result.key, source: "public-key" },
    };
    worker.onmessage?.({
      data: { id: "request-id", result: { ok: true, value: verified } },
    } as MessageEvent);

    const completed = await promise;
    expect(completed).toMatchObject({
      ok: true,
      value: {
        key: { source: "x509-certificate" },
        certificate: {
          subject: "CN=certificate.example",
          keyUsageAllowsDigitalSignature: false,
          trustEvaluation: "not-evaluated",
        },
      },
    });
    if (completed.ok) {
      expect(JSON.parse(completed.value.reportJson)).toMatchObject({
        key: { source: "x509-certificate" },
        certificate: { fingerprintSha256: "aa:bb" },
      });
      expect(completed.value.reportJson).not.toContain("CERTIFICATE");
    }
  });

  it("surfaces certificate parser failures without starting crypto", async () => {
    const inspect = vi.fn(async () => ({
      ok: false as const,
      error: {
        code: "INTERNAL_ERROR" as const,
        message:
          "The certificate parser is unavailable. Open this tool online once before using it offline.",
        path: "worker",
      },
    }));
    const request: DigitalSignatureRequest = {
      ...textRequest,
      mode: "verify",
      ecdsaFormat: "auto",
      signature: "MEUCIQ",
      verificationKeyKind: "x509-certificate",
    };
    await expect(
      new DigitalSignatureWorkerExecutor(certificateExecutor(inspect)).execute(
        request,
      ),
    ).resolves.toMatchObject({
      ok: false,
      error: { code: "INTERNAL_ERROR", path: "worker" },
    });
    expect(FakeWorker.instances).toHaveLength(0);
  });

  it("applies one overall timeout while certificate parsing is pending", async () => {
    vi.useFakeTimers();
    const inspect = vi.fn(
      (
        _request: CertificateInspectionRequest,
        options: ToolExecutionOptions = {},
      ) =>
        new Promise<ToolExecutionResult<CertificateInspectionResult>>(
          (resolve) => {
            options.signal?.addEventListener(
              "abort",
              () =>
                resolve({
                  ok: false,
                  error: { code: "CANCELLED", message: "cancelled" },
                }),
              { once: true },
            );
          },
        ),
    );
    const request: DigitalSignatureRequest = {
      ...textRequest,
      mode: "verify",
      ecdsaFormat: "auto",
      signature: "MEUCIQ",
      verificationKeyKind: "x509-certificate",
    };
    const promise = new DigitalSignatureWorkerExecutor(
      certificateExecutor(inspect),
    ).execute(request);
    await vi.advanceTimersByTimeAsync(digitalSignatureWorkerTimeoutMs);
    await expect(promise).resolves.toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "timeout" },
    });
    expect(FakeWorker.instances).toHaveLength(0);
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
