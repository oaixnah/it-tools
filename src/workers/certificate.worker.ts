import "reflect-metadata";

import { registerWorkerHandler } from "../lib/workers/handler";
import { inspectCertificate } from "../lib/tools/certificate/transform";
import type { CertificateInspectionRequest } from "../lib/tools/certificate/types";
import { inspectCsr } from "../lib/tools/csr/transform";
import type { CsrInspectionRequest } from "../lib/tools/csr/types";
import { generateCsr } from "../lib/tools/csr-generator/transform";
import type { CsrGenerationRequest } from "../lib/tools/csr-generator/types";
import { convertPkiFormat } from "../lib/tools/pki-format/transform";
import type { PkiFormatRequest } from "../lib/tools/pki-format/types";
import type { PkiWorkerRequest } from "../lib/tools/pki/worker-protocol";
import { generateSelfSignedCertificate } from "../lib/tools/self-signed-certificate/transform";
import type { SelfSignedCertificateGenerationRequest } from "../lib/tools/self-signed-certificate/types";

type PkiInput =
  | CertificateInspectionRequest
  | CsrInspectionRequest
  | CsrGenerationRequest
  | SelfSignedCertificateGenerationRequest
  | PkiFormatRequest;

registerWorkerHandler(
  "certificate",
  async (request: PkiWorkerRequest<PkiInput>, { postResponse }) => {
    const result =
      request.operation === "pem-der-convert"
        ? await convertPkiFormat(request.input as PkiFormatRequest)
        : request.operation === "certificate-generate"
          ? await generateSelfSignedCertificate(
              request.input as SelfSignedCertificateGenerationRequest,
            )
          : request.operation === "csr-generate"
            ? await generateCsr(request.input as CsrGenerationRequest)
            : request.operation === "csr"
              ? await inspectCsr(request.input as CsrInspectionRequest)
              : await inspectCertificate(
                  request.input as CertificateInspectionRequest,
                );
    postResponse(result);
  },
);

export {};
