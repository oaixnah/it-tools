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
    };
