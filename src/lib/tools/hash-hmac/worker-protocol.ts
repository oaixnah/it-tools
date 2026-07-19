import type { HashRequest, HashResult } from "./types";
import type { SriRequest, SriResult } from "@/lib/tools/sri-integrity/types";

export type HashCryptoWorkerInput =
  | { task: "hash-hmac"; request: HashRequest }
  | { task: "sri-integrity"; request: SriRequest };

export type HashCryptoWorkerOutput = HashResult | SriResult;
