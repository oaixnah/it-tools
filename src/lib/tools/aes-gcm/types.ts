export type AesGcmKeyLength = 128 | 192 | 256;
export type AesGcmEncoding = "hex" | "base64" | "base64url";
export type AesGcmOutputKind = "text" | "file";

export interface AesGcmEncodedValue {
  encoding: AesGcmEncoding;
  value: string;
}

export type AesGcmKeySource =
  | { kind: "encoded"; encoded: AesGcmEncodedValue }
  | { kind: "jwk"; json: string };

export type AesGcmPlaintext =
  | { kind: "text"; text: string }
  | {
      kind: "file";
      bytes: Uint8Array<ArrayBuffer>;
      fileName: string;
    };

export type AesGcmAdditionalData =
  | { kind: "text"; text: string }
  | { kind: "encoded"; encoded: AesGcmEncodedValue };

export type AesGcmCiphertextSource =
  | { kind: "encoded"; encoded: AesGcmEncodedValue }
  | {
      kind: "file";
      bytes: Uint8Array<ArrayBuffer>;
      fileName: string;
    };

export interface AesGcmRawFields {
  kind: "fields";
  iv: AesGcmEncodedValue;
  additionalData?: AesGcmAdditionalData;
  ciphertext: AesGcmCiphertextSource;
  tag: AesGcmEncodedValue;
}

export interface AesGcmEnvelopeSource {
  kind: "envelope";
  json: string;
}

export type AesGcmDecryptSource = AesGcmRawFields | AesGcmEnvelopeSource;

export interface AesGcmGenerateKeyRequest {
  operation: "generate-key";
  keyLength?: AesGcmKeyLength;
}

export interface AesGcmEncryptRequest {
  operation: "encrypt";
  key: AesGcmKeySource;
  plaintext: AesGcmPlaintext;
  iv?: AesGcmEncodedValue;
  additionalData?: AesGcmAdditionalData;
}

export interface AesGcmDecryptRequest {
  operation: "decrypt";
  key: AesGcmKeySource;
  source: AesGcmDecryptSource;
  outputKind: AesGcmOutputKind;
}

export type AesGcmRequest =
  AesGcmGenerateKeyRequest | AesGcmEncryptRequest | AesGcmDecryptRequest;

interface AesGcmResultBase {
  operation: AesGcmRequest["operation"];
  algorithm: "AES-GCM";
  keyLength: AesGcmKeyLength;
  warnings: string[];
  reportJson: string;
}

export interface AesGcmGenerateKeyResult extends AesGcmResultBase {
  operation: "generate-key";
  keyBytes: Uint8Array<ArrayBuffer>;
  jwk: JsonWebKey;
}

export interface AesGcmEncryptResult extends AesGcmResultBase {
  operation: "encrypt";
  inputKind: AesGcmPlaintext["kind"];
  inputByteLength: number;
  fileName?: string;
  ivBytes: Uint8Array<ArrayBuffer>;
  additionalDataBytes: Uint8Array<ArrayBuffer>;
  ciphertextBytes: Uint8Array<ArrayBuffer>;
  tagBytes: Uint8Array<ArrayBuffer>;
  authentication: "created";
}

export interface AesGcmDecryptResult extends AesGcmResultBase {
  operation: "decrypt";
  outputKind: AesGcmOutputKind;
  outputByteLength: number;
  plaintextBytes: Uint8Array<ArrayBuffer>;
  text?: string;
  authentication: "valid";
}

export type AesGcmResult =
  AesGcmGenerateKeyResult | AesGcmEncryptResult | AesGcmDecryptResult;

export interface AesGcmEnvelopeV1 {
  format: "it-tools-aes-gcm";
  version: 1;
  algorithm: "AES-GCM";
  keyLength: AesGcmKeyLength;
  iv: string;
  additionalData?: string;
  ciphertext: string;
  tag: string;
  tagLength: 128;
}

export interface AesGcmCryptoDependencies {
  subtle?: SubtleCrypto | null;
  randomBytes?: ((length: number) => Uint8Array<ArrayBuffer>) | null;
}
