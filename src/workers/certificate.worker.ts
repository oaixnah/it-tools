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
import { generateCsr } from "../lib/tools/csr-generator/transform";
import type {
  CsrGenerationRequest,
  CsrGenerationResult,
} from "../lib/tools/csr-generator/types";
import { convertPkiFormat } from "../lib/tools/pki-format/transform";
import type {
  PkiFormatRequest,
  PkiFormatResult,
} from "../lib/tools/pki-format/types";
import { generateSelfSignedCertificate } from "../lib/tools/self-signed-certificate/transform";
import type {
  SelfSignedCertificateGenerationRequest,
  SelfSignedCertificateGenerationResult,
} from "../lib/tools/self-signed-certificate/types";

type PkiInput =
  | CertificateInspectionRequest
  | CsrInspectionRequest
  | CsrGenerationRequest
  | SelfSignedCertificateGenerationRequest
  | PkiFormatRequest;
type PkiResult =
  | CertificateInspectionResult
  | CsrInspectionResult
  | CsrGenerationResult
  | SelfSignedCertificateGenerationResult
  | PkiFormatResult;

self.onmessage = async (event: MessageEvent<PkiWorkerRequest<PkiInput>>) => {
  const result =
    event.data.operation === "pem-der-convert"
      ? await convertPkiFormat(event.data.input as PkiFormatRequest)
      : event.data.operation === "certificate-generate"
        ? await generateSelfSignedCertificate(
            event.data.input as SelfSignedCertificateGenerationRequest,
          )
        : event.data.operation === "csr-generate"
          ? await generateCsr(event.data.input as CsrGenerationRequest)
          : event.data.operation === "csr"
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
