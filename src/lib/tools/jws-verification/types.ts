import type { JoseReport } from "@/lib/tools/encoding/jose";

export type JoseVerificationSource =
  | { kind: "text"; text: string }
  | {
      kind: "file";
      bytes: Uint8Array<ArrayBuffer>;
      fileName: string;
    };

export type JoseVerificationKeySource =
  | { kind: "jwk-or-jwks"; source: JoseVerificationSource }
  | { kind: "public-key"; source: JoseVerificationSource }
  | { kind: "x509-certificate"; source: JoseVerificationSource };

export type JoseDetachedPayload =
  | { kind: "text"; text: string }
  | {
      kind: "file";
      bytes: Uint8Array<ArrayBuffer>;
      fileName: string;
    };

export interface JoseVerificationRequest {
  source: string;
  referenceTimeSeconds: number;
  key: JoseVerificationKeySource;
  detachedPayload?: JoseDetachedPayload;
}

export interface JoseVerificationResult {
  report: JoseReport;
  reportJson: string;
}

export interface JoseVerificationCryptoDependencies {
  subtle?: SubtleCrypto | null;
}
