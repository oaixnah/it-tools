export const maxCompressionInputBytes = 5 * 1024 * 1024;
export const maxCompressionOutputBytes = 50 * 1024 * 1024;

export type CompressionFormat = "gzip" | "zlib" | "deflate-raw" | "brotli";
export type CompressionOperation = "compress" | "decompress";
export type CompressionInputMode = "text" | "file";
export type CompressionBinaryEncoding = "hex" | "base64" | "file";

export type CompressionRequest =
  | {
      operation: "compress";
      format: CompressionFormat;
      level: number;
      inputMode: CompressionInputMode;
      text?: string;
      bytes?: Uint8Array;
      sourceName?: string;
    }
  | {
      operation: "decompress";
      format: CompressionFormat;
      encoding: CompressionBinaryEncoding;
      binaryText?: string;
      bytes?: Uint8Array;
      sourceName?: string;
    };

export interface CompressionStats {
  inputBytes: number;
  outputBytes: number;
  ratio: number | null;
}

export interface CompressionResponse {
  operation: CompressionOperation;
  format: CompressionFormat;
  bytes: Uint8Array;
  text?: string;
  isUtf8: boolean;
  hex: string;
  base64: string;
  fileName: string;
  mimeType: string;
  warnings: string[];
  stats: CompressionStats;
}
