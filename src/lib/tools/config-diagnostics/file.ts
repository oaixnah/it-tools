export const maximumConfigInputBytes = 512 * 1024;

export type ConfigTextFileReadError =
  "FILE_TOO_LARGE" | "INVALID_UTF8" | "READ_FAILED";

export type ConfigTextFileReadResult =
  { ok: true; text: string } | { ok: false; error: ConfigTextFileReadError };

interface ConfigTextFile {
  readonly size: number;
  arrayBuffer(): Promise<ArrayBuffer>;
}

export async function readStrictUtf8ConfigFile(
  file: ConfigTextFile,
  maximumBytes = maximumConfigInputBytes,
): Promise<ConfigTextFileReadResult> {
  if (file.size > maximumBytes) {
    return { ok: false, error: "FILE_TOO_LARGE" };
  }

  let bytes: ArrayBuffer;
  try {
    bytes = await file.arrayBuffer();
  } catch {
    return { ok: false, error: "READ_FAILED" };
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
