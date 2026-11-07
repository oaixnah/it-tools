import type { EcCurve, KeyHash } from "@/lib/tools/key-pair/types";
import type {
  CertificateFinding,
  CertificateKeyUsage,
  CertificateReport,
} from "@/lib/tools/certificate/types";

export type DigitalSignatureMode = "sign" | "verify";
export type DigitalSignatureAlgorithm = "ecdsa" | "rsa-pss" | "rsa-pkcs1";
export type DigitalSignatureEncoding = "base64" | "base64url" | "hex";
export type EcdsaSignatureFormat = "der" | "ieee-p1363";
export type EcdsaVerificationFormat = EcdsaSignatureFormat | "auto";
export type DigitalSignatureVerificationKeyKind =
  "public-key" | "x509-certificate";

export type DigitalSignatureData =
  | { kind: "text"; text: string }
  | {
      kind: "file";
      bytes: Uint8Array<ArrayBuffer>;
      fileName: string;
    };

export type DigitalSignatureKeySource =
  | { kind: "text"; text: string }
  | {
      kind: "file";
      bytes: Uint8Array<ArrayBuffer>;
      fileName: string;
    };

interface DigitalSignatureRequestBase {
  algorithm: DigitalSignatureAlgorithm;
  hash: KeyHash;
  curve: EcCurve;
  data: DigitalSignatureData;
  key: DigitalSignatureKeySource;
  encoding: DigitalSignatureEncoding;
  pssSaltLength?: number;
}

export interface DigitalSignatureSignRequest extends DigitalSignatureRequestBase {
  mode: "sign";
  ecdsaFormat: EcdsaSignatureFormat;
}

export interface DigitalSignatureVerifyRequest extends DigitalSignatureRequestBase {
  mode: "verify";
  signature: string;
  ecdsaFormat: EcdsaVerificationFormat;
  verificationKeyKind?: DigitalSignatureVerificationKeyKind;
}

export type DigitalSignatureRequest =
  DigitalSignatureSignRequest | DigitalSignatureVerifyRequest;

export interface DigitalSignatureKeyReport {
  keyType: "RSA" | "EC";
  modulusLength?: number;
  curve?: EcCurve;
  thumbprint: string;
  source: "private-key" | "public-key" | "x509-certificate";
}

export interface DigitalSignatureCertificateContext {
  subject: string;
  serialNumber: string;
  fingerprintSha256: string;
  validity: CertificateReport["validity"];
  keyUsage: CertificateKeyUsage[];
  keyUsageAllowsDigitalSignature?: boolean;
  findings: CertificateFinding[];
  trustEvaluation: "not-evaluated";
}

export interface DigitalSignatureResult {
  mode: DigitalSignatureMode;
  algorithm: DigitalSignatureAlgorithm;
  hash: KeyHash;
  curve?: EcCurve;
  pssSaltLength?: number;
  dataByteLength: number;
  fileName?: string;
  encoding: DigitalSignatureEncoding;
  signatureFormat: EcdsaSignatureFormat | "raw";
  signatureText: string;
  signatureBytes: Uint8Array<ArrayBuffer>;
  verification: "valid" | "invalid";
  key: DigitalSignatureKeyReport;
  certificate?: DigitalSignatureCertificateContext;
  warnings: string[];
  reportJson: string;
}

export interface DigitalSignatureCryptoDependencies {
  subtle?: SubtleCrypto | null;
}
