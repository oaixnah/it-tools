import type { HashRequest, HashResult } from "./types";
import type { SriRequest, SriResult } from "@/lib/tools/sri-integrity/types";
import type {
  DigitalSignatureRequest,
  DigitalSignatureResult,
} from "@/lib/tools/digital-signature/types";

export type HashCryptoWorkerInput =
  | { task: "hash-hmac"; request: HashRequest }
  | { task: "sri-integrity"; request: SriRequest }
  | { task: "digital-signature"; request: DigitalSignatureRequest };

export type HashCryptoWorkerOutput =
  HashResult | SriResult | DigitalSignatureResult;
