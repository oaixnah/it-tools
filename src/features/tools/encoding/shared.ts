import type { EncodingResponse } from "@/lib/tools/encoding/types";
import {
  bytesFromSnapshot,
  bytesToSnapshot,
} from "@/lib/tools/encoding/transform";

export function downloadEncodingResult(
  result: Extract<EncodingResponse, { kind: "base" | "text" | "mail" }>,
) {
  const blob = new Blob(
    (result.kind === "base" || result.kind === "mail") && result.bytes
      ? [new Uint8Array(result.bytes)]
      : [result.text],
    { type: result.mimeType },
  );
  const anchor = document.createElement("a");
  anchor.href = URL.createObjectURL(blob);
  anchor.download = result.fileName;
  anchor.click();
  URL.revokeObjectURL(anchor.href);
}

export function serializeResponse(result: EncodingResponse | null) {
  if (
    !result ||
    (result.kind !== "base" && result.kind !== "mail") ||
    !result.bytes
  )
    return result;
  return {
    ...result,
    bytes: undefined,
    snapshotBytes: bytesToSnapshot(result.bytes),
  };
}

export function restoreResponse(value: unknown): EncodingResponse | null {
  if (!value || typeof value !== "object") return null;
  const candidate = value as Record<string, unknown>;
  if (
    (candidate.kind === "base" || candidate.kind === "mail") &&
    typeof candidate.snapshotBytes === "string"
  ) {
    return {
      ...(candidate as unknown as Extract<
        EncodingResponse,
        { kind: "base" | "mail" }
      >),
      bytes: bytesFromSnapshot(candidate.snapshotBytes),
    };
  }
  if (["base", "text", "query", "mail"].includes(String(candidate.kind)))
    return candidate as unknown as EncodingResponse;
  return null;
}

export function formatBytes(value: number) {
  if (value < 1024) return `${value} B`;
  return `${(value / 1024).toFixed(1)} KiB`;
}
