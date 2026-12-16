import { registerWorkerHandler } from "../lib/workers/handler";
import type { WorkerToolRequest } from "../lib/workers/protocol";
import {
  aesGcmResultTransferables,
  executeAesGcmRequest,
} from "../lib/tools/aes-gcm/transform";
import { executeDigitalSignatureRequest } from "../lib/tools/digital-signature/transform";
import { executeHashRequest } from "../lib/tools/hash-hmac/transform";
import type {
  HashCryptoWorkerInput,
  HashCryptoWorkerOutput,
} from "../lib/tools/hash-hmac/worker-protocol";
import { executeJoseSigningRequest } from "../lib/tools/jws-signing/transform";
import { executeJoseVerificationRequest } from "../lib/tools/jws-verification/transform";
import { executeSriRequest } from "../lib/tools/sri-integrity/transform";
import type { ToolExecutionResult } from "../lib/tools/types";

registerWorkerHandler(
  "hash-hmac",
  async (
    { input }: WorkerToolRequest<HashCryptoWorkerInput>,
    { postResponse },
  ) => {
    if (input.task === "aes-gcm") {
      const result = await executeAesGcmRequest(input.request);
      postResponse(result, aesGcmResultTransferables(result));
      return;
    }
    let result: ToolExecutionResult<HashCryptoWorkerOutput>;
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
    postResponse(result, []);
  },
);

export {};
