export type KeyPurpose =
  "rsa-oaep" | "rsa-pss" | "rsa-pkcs1" | "ecdsa" | "ecdh";

export type RsaKeySize = 2048 | 3072 | 4096;
export type KeyHash = "SHA-256" | "SHA-384" | "SHA-512";
export type EcCurve = "P-256" | "P-384" | "P-521";
export type DerKeyKind = "public" | "private";
export type KeySourceFormat =
  "generated" | "jwk" | "spki-pem" | "pkcs8-pem" | "spki-der" | "pkcs8-der";

export interface KeyGenerationRequest {
  purpose: KeyPurpose;
  rsaKeySize: RsaKeySize;
  hash: KeyHash;
  curve: EcCurve;
}

export type KeyImportSource =
  | { kind: "text"; text: string }
  | {
      kind: "file";
      bytes: Uint8Array<ArrayBuffer>;
      fileName: string;
    };

export interface KeyImportRequest {
  purpose: KeyPurpose;
  hash: KeyHash;
  curve: EcCurve;
  derKeyKind: DerKeyKind;
  source: KeyImportSource;
}

export interface ExportedKeyMaterial {
  jwk: JsonWebKey;
  jwkText: string;
  pem: string;
  der: Uint8Array<ArrayBuffer>;
}

export interface KeyInspectionReport {
  keyType: "RSA" | "EC";
  purpose: KeyPurpose;
  sourceFormat: KeySourceFormat;
  modulusLength?: number;
  curve?: EcCurve;
  hash?: KeyHash;
  publicUsages: KeyUsage[];
  privateUsages: KeyUsage[];
  extractable: true;
  thumbprint: string;
}

export interface KeyPairResult {
  publicKey: ExportedKeyMaterial;
  privateKey?: ExportedKeyMaterial;
  report: KeyInspectionReport;
  publicText: string;
}

export interface KeyPairCryptoDependencies {
  subtle?: SubtleCrypto | null;
}
