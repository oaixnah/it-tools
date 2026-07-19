export type ShaHashAlgorithm = "SHA-1" | "SHA-256" | "SHA-384" | "SHA-512";

export type ChecksumAlgorithm =
  "MD5" | "CRC-32" | "CRC-32C" | "BLAKE2b-512" | "BLAKE2s-256" | "BLAKE3-256";

export type HashAlgorithm = ShaHashAlgorithm | ChecksumAlgorithm;

export type HashMode = "hash" | "hmac";

export type HashOutputEncoding = "hex" | "base64" | "base64url";

export type HashKeyEncoding = "text" | "hex" | "base64";

export type HashInput =
  | { kind: "text"; text: string }
  | {
      kind: "file";
      bytes: Uint8Array<ArrayBuffer>;
      fileName: string;
    };

export interface HashKey {
  encoding: HashKeyEncoding;
  value: string;
}

export interface HashRequest {
  mode: HashMode;
  algorithm: HashAlgorithm;
  input: HashInput;
  outputEncoding: HashOutputEncoding;
  key?: HashKey;
  expected?: string;
}

export interface HashResult {
  mode: HashMode;
  algorithm: HashAlgorithm;
  outputEncoding: HashOutputEncoding;
  digest: string;
  text: string;
  byteLength: number;
  fileName?: string;
  downloadName: string;
  match: boolean | null;
}

export interface HashCryptoDependencies {
  subtle?: SubtleCrypto | null;
  digest?: (
    algorithm: ChecksumAlgorithm,
    input: Uint8Array<ArrayBuffer>,
  ) => Promise<Uint8Array>;
}
