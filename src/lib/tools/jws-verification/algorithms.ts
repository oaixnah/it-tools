import type { EcCurve, KeyHash, KeyPurpose } from "@/lib/tools/key-pair/types";

export type SupportedJoseAlgorithm =
  | "HS256"
  | "HS384"
  | "HS512"
  | "RS256"
  | "RS384"
  | "RS512"
  | "PS256"
  | "PS384"
  | "PS512"
  | "ES256"
  | "ES384"
  | "ES512";

export interface JoseAlgorithmDetails {
  family: "hmac" | "rsa-pkcs1" | "rsa-pss" | "ecdsa";
  hash: KeyHash;
  hashBytes: number;
  keyType: "oct" | "RSA" | "EC";
  curve: EcCurve;
  purpose?: KeyPurpose;
  saltLength?: number;
}

export const supportedJoseAlgorithms = [
  "HS256",
  "HS384",
  "HS512",
  "RS256",
  "RS384",
  "RS512",
  "PS256",
  "PS384",
  "PS512",
  "ES256",
  "ES384",
  "ES512",
] as const satisfies readonly SupportedJoseAlgorithm[];

export const joseAlgorithmDetails: Record<
  SupportedJoseAlgorithm,
  JoseAlgorithmDetails
> = {
  HS256: {
    family: "hmac",
    hash: "SHA-256",
    hashBytes: 32,
    keyType: "oct",
    curve: "P-256",
  },
  HS384: {
    family: "hmac",
    hash: "SHA-384",
    hashBytes: 48,
    keyType: "oct",
    curve: "P-384",
  },
  HS512: {
    family: "hmac",
    hash: "SHA-512",
    hashBytes: 64,
    keyType: "oct",
    curve: "P-521",
  },
  RS256: {
    family: "rsa-pkcs1",
    hash: "SHA-256",
    hashBytes: 32,
    keyType: "RSA",
    curve: "P-256",
    purpose: "rsa-pkcs1",
  },
  RS384: {
    family: "rsa-pkcs1",
    hash: "SHA-384",
    hashBytes: 48,
    keyType: "RSA",
    curve: "P-384",
    purpose: "rsa-pkcs1",
  },
  RS512: {
    family: "rsa-pkcs1",
    hash: "SHA-512",
    hashBytes: 64,
    keyType: "RSA",
    curve: "P-521",
    purpose: "rsa-pkcs1",
  },
  PS256: {
    family: "rsa-pss",
    hash: "SHA-256",
    hashBytes: 32,
    keyType: "RSA",
    curve: "P-256",
    purpose: "rsa-pss",
    saltLength: 32,
  },
  PS384: {
    family: "rsa-pss",
    hash: "SHA-384",
    hashBytes: 48,
    keyType: "RSA",
    curve: "P-384",
    purpose: "rsa-pss",
    saltLength: 48,
  },
  PS512: {
    family: "rsa-pss",
    hash: "SHA-512",
    hashBytes: 64,
    keyType: "RSA",
    curve: "P-521",
    purpose: "rsa-pss",
    saltLength: 64,
  },
  ES256: {
    family: "ecdsa",
    hash: "SHA-256",
    hashBytes: 32,
    keyType: "EC",
    curve: "P-256",
    purpose: "ecdsa",
  },
  ES384: {
    family: "ecdsa",
    hash: "SHA-384",
    hashBytes: 48,
    keyType: "EC",
    curve: "P-384",
    purpose: "ecdsa",
  },
  ES512: {
    family: "ecdsa",
    hash: "SHA-512",
    hashBytes: 64,
    keyType: "EC",
    curve: "P-521",
    purpose: "ecdsa",
  },
};

export function isSupportedJoseAlgorithm(
  value?: string,
): value is SupportedJoseAlgorithm {
  return supportedJoseAlgorithms.some((algorithm) => algorithm === value);
}

export function joseImportAlgorithm(details: JoseAlgorithmDetails) {
  if (details.family === "hmac") {
    return { name: "HMAC", hash: details.hash } as const;
  }
  if (details.family === "ecdsa") {
    return { name: "ECDSA", namedCurve: details.curve } as const;
  }
  if (details.family === "rsa-pss") {
    return { name: "RSA-PSS", hash: details.hash } as const;
  }
  return { name: "RSASSA-PKCS1-v1_5", hash: details.hash } as const;
}

export function joseOperationAlgorithm(details: JoseAlgorithmDetails) {
  if (details.family === "hmac") return "HMAC" as const;
  if (details.family === "ecdsa") {
    return { name: "ECDSA", hash: details.hash } as EcdsaParams;
  }
  if (details.family === "rsa-pss") {
    return {
      name: "RSA-PSS",
      saltLength: details.saltLength!,
    } as RsaPssParams;
  }
  return { name: "RSASSA-PKCS1-v1_5" } as AlgorithmIdentifier;
}
