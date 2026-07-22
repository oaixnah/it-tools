export const certificateInputByteLimit = 1024 * 1024;

export type CertificateSource =
  | { kind: "text"; text: string }
  | {
      kind: "file";
      bytes: Uint8Array<ArrayBuffer>;
      fileName: string;
    };

export interface CertificateInspectionRequest {
  source: CertificateSource;
  referenceTime?: string;
}

export type CertificateSourceFormat = "pem" | "der";

export interface CertificateNameAttribute {
  type: string;
  oid?: string;
  values: string[];
}

export interface CertificateGeneralName {
  type: "dns" | "dn" | "email" | "guid" | "ip" | "url" | "upn" | "id";
  value: string;
}

export type CertificateKeyUsage =
  | "digital-signature"
  | "content-commitment"
  | "key-encipherment"
  | "data-encipherment"
  | "key-agreement"
  | "certificate-signing"
  | "crl-signing"
  | "encipher-only"
  | "decipher-only";

export interface CertificateExtendedKeyUsage {
  oid: string;
  name?: string;
}

export interface CertificateUnknownExtension {
  oid: string;
  critical: boolean;
  byteLength: number;
}

export interface CertificateFinding {
  code:
    | "EXPIRED"
    | "NOT_YET_VALID"
    | "EXPIRING_SOON"
    | "WEAK_SIGNATURE_HASH"
    | "UNKNOWN_SIGNATURE_ALGORITHM"
    | "WEAK_RSA_KEY"
    | "UNSUPPORTED_PUBLIC_KEY"
    | "UNKNOWN_CRITICAL_EXTENSION"
    | "DUPLICATE_EXTENSION"
    | "KEY_USAGE_BASIC_CONSTRAINTS_MISMATCH"
    | "SELF_SIGNED"
    | "SELF_ISSUED_SIGNATURE_INVALID"
    | "SELF_SIGNED_INDETERMINATE"
    | "TRUST_NOT_EVALUATED";
  severity: "warning" | "info";
  path: string;
  details?: Record<string, string | number | boolean>;
}

export interface CertificateReport {
  schemaVersion: 1;
  sourceFormat: CertificateSourceFormat;
  serialNumber: string;
  subject: {
    displayName: string;
    attributes: CertificateNameAttribute[];
  };
  issuer: {
    displayName: string;
    attributes: CertificateNameAttribute[];
  };
  validity: {
    notBefore: string;
    notAfter: string;
    status: "current" | "expired" | "not-yet-valid";
  };
  signature: {
    name: string;
    hash?: string;
  };
  publicKey: {
    kind: "rsa" | "ec" | "unknown";
    name: string;
    modulusLength?: number;
    namedCurve?: string;
  };
  fingerprints: {
    sha256: string;
    sha1: string;
  };
  extensions: {
    subjectAlternativeNames: CertificateGeneralName[];
    keyUsage: CertificateKeyUsage[];
    extendedKeyUsage: CertificateExtendedKeyUsage[];
    basicConstraints?: {
      ca: boolean;
      pathLength?: number;
      critical: boolean;
    };
    subjectKeyIdentifier?: string;
    authorityKeyIdentifier?: string;
    unknown: CertificateUnknownExtension[];
  };
  selfSigned:
    "verified" | "not-self-issued" | "signature-invalid" | "indeterminate";
  trustEvaluation: "not-evaluated";
  findings: CertificateFinding[];
}

export interface CertificateInspectionResult {
  report: CertificateReport;
  reportJson: string;
  normalizedPem: string;
  publicKeySpki: Uint8Array<ArrayBuffer>;
}

export interface CertificateInspectionOptions {
  crypto?: Crypto | null;
  now?: Date;
}
