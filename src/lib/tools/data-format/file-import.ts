import { maxTextInputBytes } from "@/lib/tools/text/types";
import type { StructuredDataFormat } from "./types";

export const maximumStructuredDataFileBytes = maxTextInputBytes;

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

interface StructuredDataTextFile {
  readonly name: string;
  readonly type: string;
  readonly size: number;
  arrayBuffer(): Promise<ArrayBuffer>;
}

export function getStructuredDataFileAccept(format: StructuredDataFormat) {
  const metadata = structuredDataFileMetadata[format];
  return [...metadata.extensions, ...metadata.mimeTypes].join(",");
}

function matchesFormat(
  file: StructuredDataTextFile,
  format: StructuredDataFormat,
) {
  const metadata = structuredDataFileMetadata[format];
  const lowerName = file.name.toLowerCase();
  const extensionMatches = metadata.extensions.some((extension) =>
    lowerName.endsWith(extension),
  );
  if (!extensionMatches) return false;

  const mimeType = file.type.toLowerCase().split(";", 1)[0]?.trim() ?? "";
  return (
    !mimeType || (metadata.mimeTypes as readonly string[]).includes(mimeType)
  );
}

export async function readStructuredDataFile(
  files: readonly StructuredDataTextFile[],
  format: StructuredDataFormat,
  maximumBytes = maximumStructuredDataFileBytes,
): Promise<StructuredDataFileReadResult> {
  if (files.length !== 1) {
    return {
      ok: false,
      error: files.length > 1 ? "TOO_MANY_FILES" : "READ_FAILED",
    };
  }

  const file = files[0];
  if (!matchesFormat(file, format)) {
    return { ok: false, error: "UNSUPPORTED_FILE" };
  }
  if (file.size > maximumBytes) {
    return { ok: false, error: "FILE_TOO_LARGE" };
  }

  let bytes: ArrayBuffer;
  try {
    bytes = await file.arrayBuffer();
  } catch {
    return { ok: false, error: "READ_FAILED" };
  }

  if (bytes.byteLength > maximumBytes) {
    return { ok: false, error: "FILE_TOO_LARGE" };
  }

  try {
    return {
      ok: true,
      text: new TextDecoder("utf-8", { fatal: true }).decode(bytes),
    };
  } catch {
    return { ok: false, error: "INVALID_UTF8" };
  }
}
