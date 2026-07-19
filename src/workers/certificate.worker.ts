import "reflect-metadata";

import type { PkiWorkerRequest } from "../features/tools/pki-worker-protocol";
import type { WorkerToolResponse } from "../features/tools/worker-tool-executor";
import { inspectCertificate } from "../lib/tools/certificate/transform";
import type {
  CertificateInspectionRequest,
  CertificateInspectionResult,
} from "../lib/tools/certificate/types";
import { inspectCsr } from "../lib/tools/csr/transform";
import type {
  CsrInspectionRequest,
  CsrInspectionResult,
} from "../lib/tools/csr/types";

type PkiInput = CertificateInspectionRequest | CsrInspectionRequest;
type PkiResult = CertificateInspectionResult | CsrInspectionResult;

self.onmessage = async (event: MessageEvent<PkiWorkerRequest<PkiInput>>) => {
  const result =
    event.data.operation === "csr"
      ? await inspectCsr(event.data.input as CsrInspectionRequest)
      : await inspectCertificate(
          event.data.input as CertificateInspectionRequest,
        );
  const response: WorkerToolResponse<PkiResult> = {
    id: event.data.id,
    result,
  };
  self.postMessage(response);
};

export {};
