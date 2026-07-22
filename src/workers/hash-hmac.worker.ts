import type {
  WorkerToolRequest,
  WorkerToolResponse,
} from "../features/tools/worker-tool-executor";
import { executeHashRequest } from "../lib/tools/hash-hmac/transform";
import type {
  HashCryptoWorkerInput,
  HashCryptoWorkerOutput,
} from "../lib/tools/hash-hmac/worker-protocol";
import { executeDigitalSignatureRequest } from "../lib/tools/digital-signature/transform";
import { executeJoseVerificationRequest } from "../lib/tools/jws-verification/transform";
import { executeJoseSigningRequest } from "../lib/tools/jws-signing/transform";
import { executeSriRequest } from "../lib/tools/sri-integrity/transform";

self.onmessage = async (
  event: MessageEvent<WorkerToolRequest<HashCryptoWorkerInput>>,
) => {
  const input = event.data.input;
  const response: WorkerToolResponse<HashCryptoWorkerOutput> = {
    id: event.data.id,
    result:
      input.task === "hash-hmac"
        ? await executeHashRequest(input.request)
        : input.task === "digital-signature"
          ? await executeDigitalSignatureRequest(input.request)
          : input.task === "jws-signing"
            ? await executeJoseSigningRequest(input.request)
            : input.task === "jws-verification"
              ? await executeJoseVerificationRequest(input.request)
              : await executeSriRequest(input.request),
  };
  self.postMessage(response);
};

export {};
