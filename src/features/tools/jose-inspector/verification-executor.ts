import type {
  CertificateInspectionRequest,
  CertificateInspectionResult,
} from "@/lib/tools/certificate/types";
import type { HashCryptoWorkerInput } from "@/lib/tools/hash-hmac/worker-protocol";
import type {
  JoseVerificationRequest,
  JoseVerificationResult,
} from "@/lib/tools/jws-verification/types";
import type {
  ToolExecutionOptions,
  ToolExecutionResult,
  ToolExecutor,
} from "@/lib/tools/types";
import { certificateWorkerExecutor } from "../certificate-inspector/worker-executor";
import type {
  WorkerToolRequest,
  WorkerToolResponse,
} from "../worker-tool-executor";

export const joseVerificationTimeoutMs = 30_000;

function cancelledFailure(): ToolExecutionResult<JoseVerificationResult> {
  return {
    ok: false,
    error: { code: "CANCELLED", message: "Processing cancelled." },
  };
}

function timeoutFailure(): ToolExecutionResult<JoseVerificationResult> {
  return {
    ok: false,
    error: {
      code: "LIMIT_EXCEEDED",
      message: "JWS verification exceeded the safe execution time.",
      path: "timeout",
    },
  };
}

function enrichCertificateResult(
  result: JoseVerificationResult,
  inspection: CertificateInspectionResult,
): JoseVerificationResult {
  const certificate = inspection.report;
  const keyUsageAllowsDigitalSignature = certificate.extensions.keyUsage.length
    ? certificate.extensions.keyUsage.includes("digital-signature")
    : undefined;
  const report = {
    ...result.report,
    verification: {
      ...result.report.verification,
      certificate: {
        subject: certificate.subject.displayName,
        serialNumber: certificate.serialNumber,
        fingerprintSha256: certificate.fingerprints.sha256,
        validity: certificate.validity,
        keyUsage: certificate.extensions.keyUsage,
        keyUsageAllowsDigitalSignature,
        trustEvaluation: certificate.trustEvaluation,
        findings: certificate.findings,
      },
    },
  };
  const firstJson = JSON.stringify(report, null, 2);
  const finalReport = {
    ...report,
    stats: {
      ...report.stats,
      outputBytes: new TextEncoder().encode(firstJson).byteLength,
    },
  };
  return {
    report: finalReport,
    reportJson: JSON.stringify(finalReport, null, 2),
  };
}

export class JoseVerificationWorkerExecutor implements ToolExecutor<
  JoseVerificationRequest,
  JoseVerificationResult
> {
  constructor(
    private readonly certificateExecutor: ToolExecutor<
      CertificateInspectionRequest,
      CertificateInspectionResult
    > = certificateWorkerExecutor,
  ) {}

  execute(
    input: JoseVerificationRequest,
    options: ToolExecutionOptions = {},
  ): Promise<ToolExecutionResult<JoseVerificationResult>> {
    return new Promise((resolve) => {
      if (options.signal?.aborted) {
        resolve(cancelledFailure());
        return;
      }
      const controller = new AbortController();
      let settled = false;
      let timedOut = false;
      const abort = () => controller.abort();
      const finish = (result: ToolExecutionResult<JoseVerificationResult>) => {
        if (settled) return;
        settled = true;
        globalThis.clearTimeout(timer);
        options.signal?.removeEventListener("abort", abort);
        resolve(
          timedOut
            ? timeoutFailure()
            : options.signal?.aborted
              ? cancelledFailure()
              : result,
        );
      };
      options.signal?.addEventListener("abort", abort, { once: true });
      controller.signal.addEventListener(
        "abort",
        () => {
          if (timedOut || options.signal?.aborted) {
            finish(timedOut ? timeoutFailure() : cancelledFailure());
          }
        },
        { once: true },
      );
      const timer = globalThis.setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, joseVerificationTimeoutMs);

      void this.executeWithinDeadline(input, {
        signal: controller.signal,
        onProgress: options.onProgress,
      })
        .then(finish)
        .catch((error: unknown) =>
          finish({
            ok: false,
            error: {
              code: "INTERNAL_ERROR",
              message:
                error instanceof Error
                  ? error.message
                  : "JWS verification could not complete.",
              path: "worker",
            },
          }),
        );
    });
  }

  private async executeWithinDeadline(
    input: JoseVerificationRequest,
    options: ToolExecutionOptions,
  ): Promise<ToolExecutionResult<JoseVerificationResult>> {
    if (input.key.kind !== "x509-certificate") {
      options.onProgress?.({ phase: "verification", completed: 0, total: 1 });
      return this.executeCrypto(input, options);
    }

    options.onProgress?.({ phase: "certificate", completed: 0, total: 2 });
    const inspection = await this.certificateExecutor.execute(
      {
        source: input.key.source,
        referenceTime: new Date(
          input.referenceTimeSeconds * 1000,
        ).toISOString(),
      },
      { signal: options.signal },
    );
    if (!inspection.ok) {
      return {
        ok: false,
        error: {
          ...inspection.error,
          path:
            inspection.error.path === "timeout" ||
            inspection.error.path === "worker"
              ? inspection.error.path
              : "key",
        },
      };
    }
    options.onProgress?.({ phase: "verification", completed: 1, total: 2 });
    const verified = await this.executeCrypto(
      {
        ...input,
        key: {
          kind: "public-key",
          source: {
            kind: "file",
            bytes: inspection.value.publicKeySpki,
            fileName: "certificate-public-key.der",
          },
        },
      },
      options,
    );
    if (!verified.ok) return verified;
    options.onProgress?.({ phase: "complete", completed: 2, total: 2 });
    return {
      ok: true,
      value: enrichCertificateResult(verified.value, inspection.value),
    };
  }

  private executeCrypto(
    input: JoseVerificationRequest,
    options: ToolExecutionOptions,
  ): Promise<ToolExecutionResult<JoseVerificationResult>> {
    return new Promise((resolve) => {
      if (options.signal?.aborted) {
        resolve(cancelledFailure());
        return;
      }
      const worker = new Worker("/workers/hash-hmac.worker.js", {
        type: "module",
      });
      const id = crypto.randomUUID();
      let settled = false;
      const finish = (result: ToolExecutionResult<JoseVerificationResult>) => {
        if (settled) return;
        settled = true;
        worker.terminate();
        options.signal?.removeEventListener("abort", abort);
        resolve(result);
      };
      const abort = () => finish(cancelledFailure());
      worker.onmessage = (
        event: MessageEvent<WorkerToolResponse<JoseVerificationResult>>,
      ) => {
        if (event.data.id === id) finish(event.data.result);
      };
      worker.onerror = (event) =>
        finish({
          ok: false,
          error: {
            code: "INTERNAL_ERROR",
            message:
              event.message ||
              "The JWS verification worker could not complete.",
            path: "worker",
          },
        });
      options.signal?.addEventListener("abort", abort, { once: true });
      const workerInput: HashCryptoWorkerInput = {
        task: "jws-verification",
        request: input,
      };
      const request: WorkerToolRequest<HashCryptoWorkerInput> = {
        id,
        input: workerInput,
      };
      const transfers = [
        ...(input.key.source.kind === "file"
          ? [input.key.source.bytes.buffer]
          : []),
        ...(input.detachedPayload?.kind === "file"
          ? [input.detachedPayload.bytes.buffer]
          : []),
      ];
      worker.postMessage(request, transfers);
    });
  }
}

export const joseVerificationWorkerExecutor =
  new JoseVerificationWorkerExecutor();
