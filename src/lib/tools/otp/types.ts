export type OtpMode = "totp" | "hotp";

export type OtpAlgorithm = "SHA-1" | "SHA-256" | "SHA-512";

export type OtpDigits = 6 | 8;

export interface OtpConfig {
  mode: OtpMode;
  secret: string;
  algorithm: OtpAlgorithm;
  digits: OtpDigits;
  issuer: string;
  account: string;
  period: number;
  counter: string;
}

export interface OtpGenerationResult {
  code: string;
  counter: string;
  validFrom: number | null;
  validUntil: number | null;
}

export interface OtpVerificationResult {
  matches: boolean;
  matchedCounter: string | null;
  offset: number | null;
}

export interface OtpUriParseResult {
  config: OtpConfig;
  warnings: string[];
}

export interface OtpCryptoDependencies {
  subtle?: SubtleCrypto | null;
  getRandomValues?:
    ((array: Uint8Array<ArrayBuffer>) => Uint8Array<ArrayBuffer>) | null;
}
