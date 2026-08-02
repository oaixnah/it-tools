import {
  getStrictTextFileAccept,
  maximumTextFileBytes,
  readStrictTextFile,
  type StrictTextFile,
} from "@/lib/tools/text/file-import";
import type { StructuredDataFormat } from "./types";

export const maximumStructuredDataFileBytes = maximumTextFileBytes;

interface StructuredDataFileMetadata {
  extensions: readonly string[];
  mimeTypes: readonly string[];
}

export const structuredDataFileMetadata = {
  json: {
    extensions: [".json"],
    mimeTypes: ["application/json", "text/json"],
  },
  yaml: {
    extensions: [".yaml", ".yml"],
    mimeTypes: [
      "application/yaml",
      "application/x-yaml",
      "text/yaml",
      "text/x-yaml",
    ],
  },
  xml: {
    extensions: [".xml"],
    mimeTypes: ["application/xml", "text/xml"],
  },
  toml: {
    extensions: [".toml"],
    mimeTypes: ["application/toml", "text/toml", "text/plain"],
  },
  ini: {
    extensions: [".ini"],
    mimeTypes: ["application/ini", "text/ini", "text/plain"],
  },
  properties: {
    extensions: [".properties"],
    mimeTypes: ["text/x-java-properties", "text/plain"],
  },
} as const satisfies Record<StructuredDataFormat, StructuredDataFileMetadata>;

export type StructuredDataFileReadError =
  | "TOO_MANY_FILES"
  | "UNSUPPORTED_FILE"
  | "FILE_TOO_LARGE"
  | "INVALID_UTF8"
  | "READ_FAILED";

export type StructuredDataFileReadResult =
  | { ok: true; text: string }
  | { ok: false; error: StructuredDataFileReadError };

export function getStructuredDataFileAccept(format: StructuredDataFormat) {
  return getStrictTextFileAccept(structuredDataFileMetadata[format]);
}

export async function readStructuredDataFile(
  files: readonly StrictTextFile[],
  format: StructuredDataFormat,
  maximumBytes = maximumStructuredDataFileBytes,
): Promise<StructuredDataFileReadResult> {
  const result = await readStrictTextFile(
    files,
    structuredDataFileMetadata[format],
    maximumBytes,
  );
  if (result.ok) return result;
  if (result.error === "BINARY_TEXT") {
    return { ok: false, error: "INVALID_UTF8" };
  }
  return { ok: false, error: result.error };
}
