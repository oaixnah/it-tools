import type { HashRequest, HashResult } from "./types";
import type { SriRequest, SriResult } from "@/lib/tools/sri-integrity/types";
import type {
  DigitalSignatureRequest,
  DigitalSignatureResult,
} from "@/lib/tools/digital-signature/types";
import type {
  JoseVerificationRequest,
  JoseVerificationResult,
} from "@/lib/tools/jws-verification/types";
import type {
  JoseSigningRequest,
  JoseSigningResult,
} from "@/lib/tools/jws-signing/types";
import type { AesGcmRequest, AesGcmResult } from "@/lib/tools/aes-gcm/types";

export type HashCryptoWorkerInput =
  | { task: "hash-hmac"; request: HashRequest }
  | { task: "sri-integrity"; request: SriRequest }
  | { task: "digital-signature"; request: DigitalSignatureRequest }
  | { task: "jws-signing"; request: JoseSigningRequest }
  | { task: "jws-verification"; request: JoseVerificationRequest }
  | { task: "aes-gcm"; request: AesGcmRequest };

export type HashCryptoWorkerOutput =
  | HashResult
  | SriResult
  | DigitalSignatureResult
  | JoseSigningResult
  | JoseVerificationResult
  | AesGcmResult;
