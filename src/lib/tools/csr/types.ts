import type {
  CertificateExtendedKeyUsage,
  CertificateGeneralName,
  CertificateKeyUsage,
  CertificateNameAttribute,
  CertificateUnknownExtension,
} from "@/lib/tools/certificate/types";

export const csrInputByteLimit = 1024 * 1024;

export type CsrSource =
  | { kind: "text"; text: string }
  | {
      kind: "file";
      bytes: Uint8Array<ArrayBuffer>;
      fileName: string;
    };

export interface CsrInspectionRequest {
  source: CsrSource;
}

export type CsrSourceFormat = "pem" | "der";

export interface CsrAttribute {
  oid: string;
  name?: "extension-request" | "challenge-password";
  valueCount: number;
  byteLength: number;
  sensitive: boolean;
}

export interface CsrFinding {
  code:
    | "SIGNATURE_INVALID"
    | "SIGNATURE_INDETERMINATE"
    | "WEAK_SIGNATURE_HASH"
    | "UNKNOWN_SIGNATURE_ALGORITHM"
    | "WEAK_RSA_KEY"
    | "UNSUPPORTED_PUBLIC_KEY"
    | "UNKNOWN_CRITICAL_EXTENSION"
    | "DUPLICATE_EXTENSION"
    | "CA_CAPABILITY_REQUESTED"
    | "CHALLENGE_PASSWORD_PRESENT"
    | "CA_POLICY_NOT_EVALUATED";
  severity: "warning" | "info";
  path: string;
  details?: Record<string, string | number | boolean>;
}

export interface CsrReport {
  schemaVersion: 1;
  sourceFormat: CsrSourceFormat;
  subject: {
    displayName: string;
    attributes: CertificateNameAttribute[];
  };
  signature: {
    name: string;
    hash?: string;
    status: "valid" | "invalid" | "indeterminate";
  };
  publicKey: {
    kind: "rsa" | "ec" | "unknown";
    name: string;
    modulusLength?: number;
    namedCurve?: string;
  };
  fingerprints: {
    csrSha256: string;
    spkiSha256: string;
  };
  attributes: CsrAttribute[];
  challengePassword: {
    present: boolean;
    length?: number;
    redacted: true;
  };
  requestedExtensions: {
    subjectAlternativeNames: CertificateGeneralName[];
    keyUsage: CertificateKeyUsage[];
    extendedKeyUsage: CertificateExtendedKeyUsage[];
    basicConstraints?: {
      ca: boolean;
      pathLength?: number;
      critical: boolean;
    };
    unknown: CertificateUnknownExtension[];
  };
  findings: CsrFinding[];
}

export interface CsrInspectionResult {
  report: CsrReport;
  reportJson: string;
  normalizedPem: string;
}

export interface CsrInspectionOptions {
  crypto?: Crypto | null;
}
