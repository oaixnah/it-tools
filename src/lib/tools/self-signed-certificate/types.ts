import type { CertificateReport } from "@/lib/tools/certificate/types";
import type {
  CsrGeneratedKeyMaterial,
  CsrGeneratorKeyAlgorithm,
  CsrGeneratorSanEntry,
  CsrGeneratorSubject,
} from "@/lib/tools/csr-generator/types";
import type {
  EcCurve,
  KeyHash,
  KeyImportSource,
  RsaKeySize,
} from "@/lib/tools/key-pair/types";

export const selfSignedCertificateKeyInputByteLimit = 1024 * 1024;
export const selfSignedCertificateMaxSanEntries = 100;
export const selfSignedCertificateMinValidityDays = 1;
export const selfSignedCertificateMaxValidityDays = 3650;

export type SelfSignedCertificateProfile =
  "tls-server" | "tls-client" | "tls-server-client";

interface SelfSignedCertificateGenerationRequestBase {
  profile: SelfSignedCertificateProfile;
  keyAlgorithm: CsrGeneratorKeyAlgorithm;
  hash: KeyHash;
  curve: EcCurve;
  subject: CsrGeneratorSubject;
  subjectAlternativeNames: CsrGeneratorSanEntry[];
  validityDays: number;
}

export interface SelfSignedCertificateGenerateNewKeyRequest extends SelfSignedCertificateGenerationRequestBase {
  mode: "generate";
  rsaKeySize: RsaKeySize;
}

export interface SelfSignedCertificateImportPrivateKeyRequest extends SelfSignedCertificateGenerationRequestBase {
  mode: "import";
  source: KeyImportSource;
}

export type SelfSignedCertificateGenerationRequest =
  | SelfSignedCertificateGenerateNewKeyRequest
  | SelfSignedCertificateImportPrivateKeyRequest;

export interface SelfSignedCertificateGenerationResult {
  certificatePem: string;
  certificateDer: Uint8Array<ArrayBuffer>;
  report: CertificateReport;
  reportJson: string;
  generatedKey?: CsrGeneratedKeyMaterial;
}

export interface SelfSignedCertificateGenerationOptions {
  crypto?: Crypto | null;
  now?: Date;
}
