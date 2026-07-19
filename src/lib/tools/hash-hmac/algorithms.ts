import type {
  ChecksumAlgorithm,
  HashAlgorithm,
  HashMode,
  ShaHashAlgorithm,
} from "./types";

export const shaHashAlgorithms = [
  "SHA-1",
  "SHA-256",
  "SHA-384",
  "SHA-512",
] as const satisfies readonly ShaHashAlgorithm[];

export const checksumAlgorithms = [
  "MD5",
  "CRC-32",
  "CRC-32C",
  "BLAKE2b-512",
  "BLAKE2s-256",
  "BLAKE3-256",
] as const satisfies readonly ChecksumAlgorithm[];

export const hashAlgorithms = [
  "SHA-256",
  "SHA-384",
  "SHA-512",
  "BLAKE3-256",
  "BLAKE2b-512",
  "BLAKE2s-256",
  "SHA-1",
  "MD5",
  "CRC-32",
  "CRC-32C",
] as const satisfies readonly HashAlgorithm[];

export type HashAlgorithmWarning = "compatibility" | "corruption" | null;

export interface HashAlgorithmCapability {
  engine: "web-crypto" | "wasm";
  digestBytes: number;
  modes: readonly HashMode[];
  warning: HashAlgorithmWarning;
}

export const hashAlgorithmCapabilities: Record<
  HashAlgorithm,
  HashAlgorithmCapability
> = {
  "SHA-1": {
    engine: "web-crypto",
    digestBytes: 20,
    modes: ["hash", "hmac"],
    warning: "compatibility",
  },
  "SHA-256": {
    engine: "web-crypto",
    digestBytes: 32,
    modes: ["hash", "hmac"],
    warning: null,
  },
  "SHA-384": {
    engine: "web-crypto",
    digestBytes: 48,
    modes: ["hash", "hmac"],
    warning: null,
  },
  "SHA-512": {
    engine: "web-crypto",
    digestBytes: 64,
    modes: ["hash", "hmac"],
    warning: null,
  },
  MD5: {
    engine: "wasm",
    digestBytes: 16,
    modes: ["hash"],
    warning: "compatibility",
  },
  "CRC-32": {
    engine: "wasm",
    digestBytes: 4,
    modes: ["hash"],
    warning: "corruption",
  },
  "CRC-32C": {
    engine: "wasm",
    digestBytes: 4,
    modes: ["hash"],
    warning: "corruption",
  },
  "BLAKE2b-512": {
    engine: "wasm",
    digestBytes: 64,
    modes: ["hash"],
    warning: null,
  },
  "BLAKE2s-256": {
    engine: "wasm",
    digestBytes: 32,
    modes: ["hash"],
    warning: null,
  },
  "BLAKE3-256": {
    engine: "wasm",
    digestBytes: 32,
    modes: ["hash"],
    warning: null,
  },
};

export function isHashAlgorithm(value: unknown): value is HashAlgorithm {
  return (
    typeof value === "string" && Object.hasOwn(hashAlgorithmCapabilities, value)
  );
}

export function isShaHashAlgorithm(
  value: HashAlgorithm,
): value is ShaHashAlgorithm {
  return hashAlgorithmCapabilities[value].engine === "web-crypto";
}

export function isChecksumAlgorithm(
  value: HashAlgorithm,
): value is ChecksumAlgorithm {
  return hashAlgorithmCapabilities[value].engine === "wasm";
}

export function supportsHashMode(algorithm: HashAlgorithm, mode: HashMode) {
  return hashAlgorithmCapabilities[algorithm].modes.includes(mode);
}
