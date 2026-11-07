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
import {
  aesGcmResultTransferables,
  executeAesGcmRequest,
} from "../lib/tools/aes-gcm/transform";

function postResponse<Output>(
  response: WorkerToolResponse<Output>,
  transfer: Transferable[] = [],
) {
  self.postMessage(response, transfer);
}

self.onmessage = async (
  event: MessageEvent<WorkerToolRequest<HashCryptoWorkerInput>>,
) => {
  const input = event.data.input;
  if (input.task === "aes-gcm") {
    const result = await executeAesGcmRequest(input.request);
    postResponse(
      { id: event.data.id, result },
      aesGcmResultTransferables(result),
    );
    return;
  }
  let result;
  switch (input.task) {
    case "hash-hmac":
      result = await executeHashRequest(input.request);
      break;
    case "digital-signature":
      result = await executeDigitalSignatureRequest(input.request);
      break;
    case "jws-signing":
      result = await executeJoseSigningRequest(input.request);
      break;
    case "jws-verification":
      result = await executeJoseVerificationRequest(input.request);
      break;
    case "sri-integrity":
      result = await executeSriRequest(input.request);
      break;
  }
  const response: WorkerToolResponse<HashCryptoWorkerOutput> = {
    id: event.data.id,
    result,
  };
  postResponse(response);
};

export {};
