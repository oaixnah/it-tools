import type { CsrReport } from "@/lib/tools/csr/types";
import type {
  EcCurve,
  KeyHash,
  KeyImportSource,
  RsaKeySize,
} from "@/lib/tools/key-pair/types";

export const csrGeneratorKeyInputByteLimit = 1024 * 1024;
export const csrGeneratorMaxSanEntries = 100;

export type CsrGeneratorKeyAlgorithm = "rsa" | "ecdsa";
export type CsrGeneratorSanType = "dns" | "ip" | "email" | "url";

export interface CsrGeneratorSubject {
  commonName: string;
  organization: string;
  organizationalUnit: string;
  locality: string;
  stateOrProvince: string;
  country: string;
}

export interface CsrGeneratorSanEntry {
  type: CsrGeneratorSanType;
  value: string;
}

interface CsrGenerationRequestBase {
  keyAlgorithm: CsrGeneratorKeyAlgorithm;
  hash: KeyHash;
  curve: EcCurve;
  subject: CsrGeneratorSubject;
  subjectAlternativeNames: CsrGeneratorSanEntry[];
}

export interface CsrGenerateNewKeyRequest extends CsrGenerationRequestBase {
  mode: "generate";
  rsaKeySize: RsaKeySize;
}

export interface CsrImportPrivateKeyRequest extends CsrGenerationRequestBase {
  mode: "import";
  source: KeyImportSource;
}

export type CsrGenerationRequest =
  CsrGenerateNewKeyRequest | CsrImportPrivateKeyRequest;

export interface CsrGeneratedKeyMaterial {
  privateKeyPem: string;
  privateKeyDer: Uint8Array<ArrayBuffer>;
  publicKeyPem: string;
  publicKeyDer: Uint8Array<ArrayBuffer>;
}

export interface CsrGenerationResult {
  csrPem: string;
  csrDer: Uint8Array<ArrayBuffer>;
  report: CsrReport;
  reportJson: string;
  generatedKey?: CsrGeneratedKeyMaterial;
}

export interface CsrGenerationOptions {
  crypto?: Crypto | null;
}
