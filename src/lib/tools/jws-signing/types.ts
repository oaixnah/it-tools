import type { JoseReport } from "@/lib/tools/encoding/jose";
import type { EcCurve } from "@/lib/tools/key-pair/types";
import type { SupportedJoseAlgorithm } from "@/lib/tools/jws-verification/algorithms";

export type JoseSigningSerialization = "compact" | "flattened-json";

export type JoseSigningPayload =
  | { kind: "text"; text: string }
  | {
      kind: "file";
      bytes: Uint8Array<ArrayBuffer>;
      fileName: string;
    };

export type JoseSigningKeySource =
  | { kind: "text"; text: string }
  | {
      kind: "file";
      bytes: Uint8Array<ArrayBuffer>;
      fileName: string;
    };

export interface JoseSigningProtectedHeader {
  kid?: string;
  typ?: string;
  cty?: string;
  advancedJson?: string;
}

export interface JoseSigningRequest {
  algorithm: SupportedJoseAlgorithm;
  serialization: JoseSigningSerialization;
  payload: JoseSigningPayload;
  key: JoseSigningKeySource;
  protectedHeader: JoseSigningProtectedHeader;
  detached: boolean;
  unencodedPayload: boolean;
  referenceTimeSeconds: number;
}

export interface JoseSigningKeyReport {
  keyType: "oct" | "RSA" | "EC";
  sourceFormat: "jwk" | "pkcs8-pem" | "pkcs8-der";
  modulusLength?: number;
  curve?: EcCurve;
  thumbprint?: string;
}

export interface JoseSigningResult {
  serialized: string;
  serialization: JoseSigningSerialization;
  algorithm: SupportedJoseAlgorithm;
  detached: boolean;
  unencodedPayload: boolean;
  payloadByteLength: number;
  fileName?: string;
  key: JoseSigningKeyReport;
  warnings: string[];
  report: JoseReport;
  reportJson: string;
}

export interface JoseSigningCryptoDependencies {
  subtle?: SubtleCrypto | null;
}
