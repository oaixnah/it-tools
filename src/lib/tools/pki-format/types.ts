export const pkiFormatInputByteLimit = 1024 * 1024;

export type PkiArtifactType =
  "x509-certificate" | "pkcs10-csr" | "spki-public-key" | "pkcs8-private-key";

export type PkiFormatSource =
  | { kind: "text"; text: string }
  | {
      kind: "file";
      bytes: Uint8Array<ArrayBuffer>;
      fileName: string;
    };

export interface PkiFormatRequest {
  source: PkiFormatSource;
  artifactHint?: PkiArtifactType;
}

export interface PkiFormatAlgorithm {
  role: "signature" | "public-key" | "private-key";
  oid: string;
}

export interface PkiFormatReport {
  schemaVersion: 1;
  artifactType: PkiArtifactType;
  sourceFormat: "pem" | "der";
  pemLabel:
    "CERTIFICATE" | "CERTIFICATE REQUEST" | "PUBLIC KEY" | "PRIVATE KEY";
  byteLength: number;
  algorithms: PkiFormatAlgorithm[];
  sha256: string;
  privateMaterial: boolean;
}

export type PkiFormatResult =
  | {
      status: "ambiguous";
      candidates: PkiArtifactType[];
    }
  | {
      status: "converted";
      report: PkiFormatReport;
      reportJson: string;
      normalizedPem: string;
      der: Uint8Array<ArrayBuffer>;
    };

export interface PkiFormatDependencies {
  crypto?: Crypto | null;
}
