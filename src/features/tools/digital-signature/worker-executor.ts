import type {
  CertificateInspectionRequest,
  CertificateInspectionResult,
} from "@/lib/tools/certificate/types";
import { createDigitalSignatureReportJson } from "@/lib/tools/digital-signature/transform";
import type {
  DigitalSignatureRequest,
  DigitalSignatureResult,
} from "@/lib/tools/digital-signature/types";
import type { HashCryptoWorkerInput } from "@/lib/tools/hash-hmac/worker-protocol";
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

export const digitalSignatureWorkerTimeoutMs = 30_000;

function timeoutFailure(): ToolExecutionResult<DigitalSignatureResult> {
  return {
    ok: false,
    error: {
      code: "LIMIT_EXCEEDED",
      message: "Signature operation exceeded the safe execution time.",
      path: "timeout",
    },
  };
}

function cancelledFailure(): ToolExecutionResult<DigitalSignatureResult> {
  return {
    ok: false,
    error: { code: "CANCELLED", message: "Processing cancelled." },
  };
}

function enrichCertificateResult(
  result: DigitalSignatureResult,
  inspection: CertificateInspectionResult,
): DigitalSignatureResult {
  const report = inspection.report;
  const keyUsageAllowsDigitalSignature = report.extensions.keyUsage.length
    ? report.extensions.keyUsage.includes("digital-signature")
    : undefined;
  const enriched: Omit<DigitalSignatureResult, "reportJson"> = {
    ...result,
    key: { ...result.key, source: "x509-certificate" },
    certificate: {
      subject: report.subject.displayName,
      serialNumber: report.serialNumber,
      fingerprintSha256: report.fingerprints.sha256,
      validity: report.validity,
      keyUsage: report.extensions.keyUsage,
      keyUsageAllowsDigitalSignature,
      findings: report.findings,
      trustEvaluation: report.trustEvaluation,
    },
    warnings: result.warnings,
  };
  return {
    ...enriched,
    reportJson: createDigitalSignatureReportJson(enriched),
  };
}

export class DigitalSignatureWorkerExecutor implements ToolExecutor<
  DigitalSignatureRequest,
  DigitalSignatureResult
> {
  constructor(
    private readonly certificateExecutor: ToolExecutor<
      CertificateInspectionRequest,
      CertificateInspectionResult
    > = certificateWorkerExecutor,
  ) {}

  execute(
    input: DigitalSignatureRequest,
    options: ToolExecutionOptions = {},
  ): Promise<ToolExecutionResult<DigitalSignatureResult>> {
    if (
      input.mode === "verify" &&
      input.verificationKeyKind === "x509-certificate"
    ) {
      return this.executeWithCertificate(input, options);
    }
    return this.executeCrypto(input, options);
  }

  private async executeWithCertificate(
    input: Extract<DigitalSignatureRequest, { mode: "verify" }>,
    options: ToolExecutionOptions,
  ): Promise<ToolExecutionResult<DigitalSignatureResult>> {
    if (options.signal?.aborted) return cancelledFailure();

    const controller = new AbortController();
    let timedOut = false;
    const abort = () => controller.abort();
    options.signal?.addEventListener("abort", abort, { once: true });
    const timer = globalThis.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, digitalSignatureWorkerTimeoutMs);

    try {
      options.onProgress?.({
        phase: "certificate",
        completed: 0,
        total: 2,
      });
      const inspection = await this.certificateExecutor.execute(
        { source: input.key },
        { signal: controller.signal },
      );
      if (!inspection.ok) {
        if (timedOut) return timeoutFailure();
        if (options.signal?.aborted) return cancelledFailure();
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

      options.onProgress?.({
        phase: "verification",
        completed: 1,
        total: 2,
      });
      const normalized: DigitalSignatureRequest = {
        ...input,
        verificationKeyKind: "public-key",
        key: {
          kind: "file",
          bytes: inspection.value.publicKeySpki,
          fileName: "certificate-public-key.der",
        },
      };
      const verified = await this.executeCrypto(normalized, {
        signal: controller.signal,
      });
      if (!verified.ok) {
        if (timedOut) return timeoutFailure();
        if (options.signal?.aborted) return cancelledFailure();
        return verified;
      }
      options.onProgress?.({ phase: "complete", completed: 2, total: 2 });
      return {
        ok: true,
        value: enrichCertificateResult(verified.value, inspection.value),
      };
    } finally {
      globalThis.clearTimeout(timer);
      options.signal?.removeEventListener("abort", abort);
    }
  }

  private executeCrypto(
    input: DigitalSignatureRequest,
    options: ToolExecutionOptions = {},
  ): Promise<ToolExecutionResult<DigitalSignatureResult>> {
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
      const finish = (result: ToolExecutionResult<DigitalSignatureResult>) => {
        if (settled) return;
        settled = true;
        globalThis.clearTimeout(timer);
        worker.terminate();
        options.signal?.removeEventListener("abort", abort);
        if (result.ok) {
          options.onProgress?.({ phase: "complete", completed: 1, total: 1 });
        }
        resolve(result);
      };
      const abort = () => finish(cancelledFailure());
      const timer = globalThis.setTimeout(
        () => finish(timeoutFailure()),
        digitalSignatureWorkerTimeoutMs,
      );
      worker.onmessage = (
        event: MessageEvent<WorkerToolResponse<DigitalSignatureResult>>,
      ) => {
        if (event.data.id === id) finish(event.data.result);
      };
      worker.onerror = (event) =>
        finish({
          ok: false,
          error: {
            code: "INTERNAL_ERROR",
            message:
              event.message || "The signature worker could not complete.",
            path: "worker",
          },
        });
      options.signal?.addEventListener("abort", abort, { once: true });
      options.onProgress?.({ phase: "processing", completed: 0, total: 1 });

      const workerInput: HashCryptoWorkerInput = {
        task: "digital-signature",
        request: input,
      };
      const message: WorkerToolRequest<HashCryptoWorkerInput> = {
        id,
        input: workerInput,
      };
      const transfers = [
        ...(input.data.kind === "file" ? [input.data.bytes.buffer] : []),
        ...(input.key.kind === "file" ? [input.key.bytes.buffer] : []),
      ];
      worker.postMessage(message, transfers);
    });
  }
}

export const digitalSignatureWorkerExecutor =
  new DigitalSignatureWorkerExecutor();
