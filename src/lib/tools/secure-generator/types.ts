export type SecureGeneratorKind =
  | "uuid-v4"
  | "uuid-v7"
  | "ulid"
  | "nanoid"
  | "random-string"
  | "password"
  | "passphrase"
  | "token"
  | "api-secret"
  | "csp-nonce";

export interface SecureCharacterOptions {
  lowercase: boolean;
  uppercase: boolean;
  numbers: boolean;
  symbols: boolean;
  excludeAmbiguous: boolean;
}

export type PassphraseSeparator = "space" | "hyphen" | "underscore" | "period";

interface SecureGeneratorRequestBase {
  count: number;
}

export type SecureGeneratorRequest =
  | (SecureGeneratorRequestBase & { kind: "uuid-v4" | "uuid-v7" | "ulid" })
  | (SecureGeneratorRequestBase & { kind: "nanoid"; length: number })
  | (SecureGeneratorRequestBase & {
      kind: "random-string" | "password";
      length: number;
      characters: SecureCharacterOptions;
    })
  | (SecureGeneratorRequestBase & {
      kind: "passphrase";
      wordCount: number;
      separator: PassphraseSeparator;
    })
  | (SecureGeneratorRequestBase & {
      kind: "token";
      byteLength: number;
      encoding: "hex" | "base64" | "base64url";
    })
  | (SecureGeneratorRequestBase & { kind: "api-secret" | "csp-nonce" });

export interface SecureGeneratorResult {
  kind: SecureGeneratorKind;
  values: string[];
  text: string;
  fileName: string;
  mimeType: "text/plain;charset=utf-8";
}

export interface SecureGeneratorDependencies {
  randomBytes?: (size: number) => Uint8Array;
  now?: () => number;
}
