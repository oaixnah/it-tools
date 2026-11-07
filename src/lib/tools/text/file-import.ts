import { maxTextInputBytes } from "./types";

export const maximumTextFileBytes = maxTextInputBytes;

export interface StrictTextFilePolicy {
  extensions: readonly string[];
  fileNames?: readonly string[];
  mimeTypes: readonly string[];
  mimePrefixes?: readonly string[];
}

export type StrictTextFileReadError =
  | "TOO_MANY_FILES"
  | "UNSUPPORTED_FILE"
  | "FILE_TOO_LARGE"
  | "INVALID_UTF8"
  | "BINARY_TEXT"
  | "READ_FAILED";

export type StrictTextFileReadResult =
  { ok: true; text: string } | { ok: false; error: StrictTextFileReadError };

export interface StrictTextFile {
  readonly name: string;
  readonly type: string;
  readonly size: number;
  arrayBuffer(): Promise<ArrayBuffer>;
}

export function getStrictTextFileAccept(policy: StrictTextFilePolicy) {
  const pickerMimePrefixes = (policy.mimePrefixes ?? [])
    .filter((value) => value.endsWith("/"))
    .map((value) => `${value}*`);
  return [
    ...policy.extensions,
    ...policy.mimeTypes,
    ...pickerMimePrefixes,
  ].join(",");
}

function matchesPolicy(file: StrictTextFile, policy: StrictTextFilePolicy) {
  const lowerName = file.name.toLowerCase();
  const matchesFileName = (policy.fileNames ?? []).some(
    (fileName) => lowerName === fileName.toLowerCase(),
  );
  if (
    !matchesFileName &&
    !policy.extensions.some((extension) =>
      lowerName.endsWith(extension.toLowerCase()),
    )
  ) {
    return false;
  }

  const mimeType = file.type.toLowerCase().split(";", 1)[0]?.trim() ?? "";
  if (!mimeType) return true;
  return (
    policy.mimeTypes.includes(mimeType) ||
    (policy.mimePrefixes ?? []).some((prefix) => mimeType.startsWith(prefix))
  );
}

export async function readStrictTextFile(
  files: readonly StrictTextFile[],
  policy: StrictTextFilePolicy,
  maximumBytes = maximumTextFileBytes,
): Promise<StrictTextFileReadResult> {
  if (files.length !== 1) {
    return {
      ok: false,
      error: files.length > 1 ? "TOO_MANY_FILES" : "READ_FAILED",
    };
  }

  const file = files[0];
  if (!matchesPolicy(file, policy)) {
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
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return text.includes("\0")
      ? { ok: false, error: "BINARY_TEXT" }
      : { ok: true, text };
  } catch {
    return { ok: false, error: "INVALID_UTF8" };
  }
}
