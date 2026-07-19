import "reflect-metadata";

import type {
  WorkerToolRequest,
  WorkerToolResponse,
} from "../features/tools/worker-tool-executor";
import { inspectCertificate } from "../lib/tools/certificate/transform";
import type {
  CertificateInspectionRequest,
  CertificateInspectionResult,
} from "../lib/tools/certificate/types";

self.onmessage = async (
  event: MessageEvent<WorkerToolRequest<CertificateInspectionRequest>>,
) => {
  const response: WorkerToolResponse<CertificateInspectionResult> = {
    id: event.data.id,
    result: await inspectCertificate(event.data.input),
  };
  self.postMessage(response);
};

export {};
