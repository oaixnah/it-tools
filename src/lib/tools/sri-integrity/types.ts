import type { HashInput } from "@/lib/tools/hash-hmac/types";

export const sriAlgorithms = ["sha256", "sha384", "sha512"] as const;

export type SriAlgorithm = (typeof sriAlgorithms)[number];
export type SriMode = "generate" | "verify";

export type SriRequest =
  | {
      mode: "generate";
      input: HashInput;
      algorithms: readonly SriAlgorithm[];
    }
  | {
      mode: "verify";
      input: HashInput;
      metadata: string;
    };

export interface SriDigest {
  algorithm: SriAlgorithm;
  digest: string;
  metadata: string;
}

export type SriVerificationStatus = "matched" | "mismatched" | "unverifiable";

export interface SriVerification {
  status: SriVerificationStatus;
  strongestAlgorithm?: SriAlgorithm;
  candidateCount: number;
  ignoredTokenCount: number;
}

export interface SriResult {
  mode: SriMode;
  digests: SriDigest[];
  text: string;
  byteLength: number;
  fileName?: string;
  downloadName: string;
  verification?: SriVerification;
}

export interface SriCryptoDependencies {
  subtle?: SubtleCrypto | null;
}
