export const maxEncodingInputBytes = 5 * 1024 * 1024;
export const maxEncodingOutputBytes = 50 * 1024 * 1024;
export const maxBase58InputBytes = 8 * 1024;

export type BaseCodec =
  "base64" | "base64url" | "base32" | "base58" | "hex" | "binary" | "ascii";
export type EncodingOperation = "encode" | "decode";
export type UrlMode = "uri" | "component";
export type EscapeFormat = "html" | "unicode" | "javascript";
export type MailEncodingFormat = "quoted-printable" | "mime-header";
export type MimeWordEncoding = "q" | "b";

export interface PunycodeLabelMapping {
  input: string;
  output: string;
  ace: boolean;
  asciiBytes: number;
}

export type JoseIssueSeverity = "error" | "warning" | "info";

export interface JoseIssue {
  severity: JoseIssueSeverity;
  code: string;
  message: string;
  path?: string;
}

export interface JoseHeader {
  location: string;
  protected: boolean;
  value: Record<string, unknown>;
}

export interface JosePayload {
  kind: "json" | "text" | "binary" | "detached" | "encrypted";
  json?: unknown;
  text?: string;
  byteLength?: number;
  hexPreview?: string;
}

export interface JoseSignature {
  index: number;
  signatureBytes: number;
  empty: boolean;
}

export interface JoseRecipient {
  index: number;
  encryptedKeyBytes: number;
}

export interface JoseClaim {
  name: "iss" | "sub" | "aud" | "jti" | "exp" | "nbf" | "iat";
  value: unknown;
  isoTime?: string;
  status?: "expired" | "not-yet-valid" | "future" | "current";
}

export interface QueryEntry {
  key: string;
  value: string;
}

export type EncodingRequest =
  | {
      kind: "base";
      operation: EncodingOperation;
      codec: BaseCodec;
      text?: string;
      bytes?: Uint8Array;
      sourceName?: string;
      includePadding?: boolean;
      compatible?: boolean;
    }
  | {
      kind: "url";
      operation: EncodingOperation;
      mode: UrlMode;
      text: string;
      compatible?: boolean;
    }
  | {
      kind: "query-parse";
      text: string;
      compatible?: boolean;
    }
  | {
      kind: "query-build";
      entries: QueryEntry[];
      includeQuestionMark: boolean;
    }
  | {
      kind: "escape";
      operation: "escape" | "unescape";
      format: EscapeFormat;
      text: string;
      htmlAllNonAscii?: boolean;
      unicodeAll?: boolean;
      unicodeSurrogatePairs?: boolean;
      quote?: "single" | "double" | "backtick";
      wrap?: boolean;
      javascriptEscapeNonAscii?: boolean;
    }
  | {
      kind: "mail";
      operation: EncodingOperation;
      format: MailEncodingFormat;
      text?: string;
      bytes?: Uint8Array;
      sourceName?: string;
      compatible?: boolean;
      mimeEncoding?: MimeWordEncoding;
    }
  | {
      kind: "punycode";
      operation: EncodingOperation;
      text: string;
    }
  | {
      kind: "jose-inspect";
      text: string;
      referenceTimeSeconds: number;
    };

export interface EncodingStats {
  inputBytes: number;
  outputBytes: number;
}

export type EncodingResponse =
  | {
      kind: "base";
      text: string;
      bytes?: Uint8Array;
      binary: boolean;
      fileName: string;
      mimeType: string;
      warnings: string[];
      stats: EncodingStats;
    }
  | {
      kind: "text";
      text: string;
      fileName: string;
      mimeType: "text/plain;charset=utf-8";
      warnings: string[];
      stats: EncodingStats;
    }
  | {
      kind: "query";
      entries: QueryEntry[];
      warnings: string[];
      stats: EncodingStats;
    }
  | {
      kind: "mail";
      format: MailEncodingFormat;
      text: string;
      bytes?: Uint8Array;
      binary: boolean;
      fileName: string;
      mimeType: string;
      warnings: string[];
      stats: EncodingStats;
    }
  | {
      kind: "punycode";
      operation: EncodingOperation;
      text: string;
      labels: PunycodeLabelMapping[];
      warnings: string[];
      stats: EncodingStats;
    }
  | {
      kind: "jose";
      family: "jws" | "jwe";
      serialization: "compact" | "flattened-json" | "general-json";
      validStructure: boolean;
      verified: false;
      decrypted: false;
      inspectedAt: string;
      headers: JoseHeader[];
      payload: JosePayload;
      signatures: JoseSignature[];
      recipients: JoseRecipient[];
      claims: JoseClaim[];
      issues: JoseIssue[];
      warnings: string[];
      stats: EncodingStats;
    };
