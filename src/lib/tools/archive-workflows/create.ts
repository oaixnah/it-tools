import { gzipSync, zipSync, type Zippable } from "fflate";

import type { ToolExecutionResult } from "@/lib/tools/types";
import {
  maximumArchiveCreationFileBytes,
  maximumArchiveCreationFiles,
  maximumArchiveCreationInputBytes,
  maximumArchiveCreationOutputBytes,
  maximumArchivePathBytes,
  type ArchiveCreationFormat,
  type ArchiveCreationRequest,
  type ArchiveCreationSource,
  type CreatedArchive,
} from "./types";

const textEncoder = new TextEncoder();
const tarBlockBytes = 512;

function fail(
  code: "EMPTY_INPUT" | "INVALID_INPUT" | "LIMIT_EXCEEDED",
  message: string,
  path: string,
): ToolExecutionResult<never> {
  return { ok: false, error: { code, message, path } };
}

function archiveMetadata(format: ArchiveCreationFormat) {
  if (format === "zip")
    return {
      fileName: "archive.zip" as const,
      mimeType: "application/zip" as const,
    };
  if (format === "tar")
    return {
      fileName: "archive.tar" as const,
      mimeType: "application/x-tar" as const,
    };
  return {
    fileName: "archive.tar.gz" as const,
    mimeType: "application/gzip" as const,
  };
}

function validatePath(path: unknown, index: number) {
  const field = `files.${index}.path`;
  if (typeof path !== "string" || path === "")
    return fail("INVALID_INPUT", "Every file needs a non-empty path.", field);
  if (textEncoder.encode(path).byteLength > maximumArchivePathBytes)
    return fail(
      "LIMIT_EXCEEDED",
      "Archive paths cannot exceed 1,024 UTF-8 bytes.",
      field,
    );
  if (
    path.startsWith("/") ||
    /^[A-Za-z]:/.test(path) ||
    path.includes("\\") ||
    [...path].some((character) => {
      const point = character.codePointAt(0)!;
      return point <= 0x1f || point === 0x7f;
    })
  )
    return fail(
      "INVALID_INPUT",
      "Archive paths must be relative and cannot contain control characters or backslashes.",
      field,
    );
  const segments = path.split("/");
  if (
    segments.some(
      (segment) => segment === "" || segment === "." || segment === "..",
    )
  )
    return fail(
      "INVALID_INPUT",
      "Archive paths cannot contain empty, current-directory, or parent-directory segments.",
      field,
    );
  return { ok: true as const, value: path };
}

function splitUstarPath(path: string) {
  if (textEncoder.encode(path).byteLength <= 100)
    return { name: path, prefix: "" };
  for (
    let slash = path.lastIndexOf("/");
    slash > 0;
    slash = path.lastIndexOf("/", slash - 1)
  ) {
    const prefix = path.slice(0, slash);
    const name = path.slice(slash + 1);
    if (
      textEncoder.encode(prefix).byteLength <= 155 &&
      textEncoder.encode(name).byteLength <= 100
    )
      return { name, prefix };
  }
  return null;
}

function writeBytes(target: Uint8Array, offset: number, value: string) {
  target.set(textEncoder.encode(value), offset);
}

function writeOctal(
  target: Uint8Array,
  offset: number,
  length: number,
  value: number,
) {
  const encoded = value.toString(8).padStart(length - 1, "0");
  writeBytes(target, offset, encoded);
  target[offset + length - 1] = 0;
}

function createTarHeader(path: string, size: number) {
  const fields = splitUstarPath(path);
  if (!fields) return null;
  const header = new Uint8Array(tarBlockBytes);
  writeBytes(header, 0, fields.name);
  writeOctal(header, 100, 8, 0o644);
  writeOctal(header, 108, 8, 0);
  writeOctal(header, 116, 8, 0);
  writeOctal(header, 124, 12, size);
  writeOctal(header, 136, 12, 0);
  header.fill(0x20, 148, 156);
  header[156] = 0x30;
  writeBytes(header, 257, "ustar\0");
  writeBytes(header, 263, "00");
  writeBytes(header, 345, fields.prefix);
  const checksum = header.reduce((sum, byte) => sum + byte, 0);
  writeBytes(header, 148, checksum.toString(8).padStart(6, "0"));
  header[154] = 0;
  header[155] = 0x20;
  return header;
}

export function createDeterministicTar(
  entries: ReadonlyArray<{ path: string; bytes: Uint8Array }>,
): ToolExecutionResult<Uint8Array> {
  let outputBytes = tarBlockBytes * 2;
  const headers: Uint8Array[] = [];
  for (let index = 0; index < entries.length; index += 1) {
    const entry = entries[index];
    const header = createTarHeader(entry.path, entry.bytes.byteLength);
    if (!header)
      return fail(
        "INVALID_INPUT",
        "TAR paths must fit the USTAR name and prefix fields.",
        `files.${index}.path`,
      );
    headers.push(header);
    outputBytes +=
      tarBlockBytes +
      Math.ceil(entry.bytes.byteLength / tarBlockBytes) * tarBlockBytes;
    if (outputBytes > maximumArchiveCreationOutputBytes)
      return fail(
        "LIMIT_EXCEEDED",
        "The created archive exceeds the 100 MiB output limit.",
        "output",
      );
  }
  const output = new Uint8Array(outputBytes);
  let offset = 0;
  for (let index = 0; index < entries.length; index += 1) {
    output.set(headers[index], offset);
    offset += tarBlockBytes;
    output.set(entries[index].bytes, offset);
    offset +=
      Math.ceil(entries[index].bytes.byteLength / tarBlockBytes) *
      tarBlockBytes;
  }
  return { ok: true, value: output };
}

async function readSources(
  sources: ArchiveCreationSource[],
): Promise<
  ToolExecutionResult<
    Array<{ path: string; bytes: Uint8Array; sourceBytes: number }>
  >
> {
  if (sources.length === 0)
    return fail("EMPTY_INPUT", "Choose at least one file to archive.", "files");
  if (sources.length > maximumArchiveCreationFiles)
    return fail(
      "LIMIT_EXCEEDED",
      "An archive can contain at most 100 input files.",
      "files",
    );
  const seen = new Set<string>();
  let totalBytes = 0;
  const entries: Array<{
    path: string;
    bytes: Uint8Array;
    sourceBytes: number;
  }> = [];
  for (let index = 0; index < sources.length; index += 1) {
    const source = sources[index];
    const path = validatePath(source?.path, index);
    if (!path.ok) return path;
    if (!source.file || typeof source.file.arrayBuffer !== "function")
      return fail(
        "INVALID_INPUT",
        "Every archive entry must contain a readable file.",
        `files.${index}.file`,
      );
    if (source.file.size > maximumArchiveCreationFileBytes)
      return fail(
        "LIMIT_EXCEEDED",
        "Each input file is limited to 25 MiB.",
        `files.${index}.file`,
      );
    if (seen.has(path.value))
      return fail(
        "INVALID_INPUT",
        "Archive entry paths must be unique.",
        `files.${index}.path`,
      );
    seen.add(path.value);
    totalBytes += source.file.size;
    if (totalBytes > maximumArchiveCreationInputBytes)
      return fail(
        "LIMIT_EXCEEDED",
        "Archive inputs are limited to 100 MiB in total.",
        "files",
      );
    const bytes = new Uint8Array(await source.file.arrayBuffer());
    if (bytes.byteLength !== source.file.size)
      return fail(
        "INVALID_INPUT",
        "An input file changed while it was being read.",
        `files.${index}.file`,
      );
    entries.push({ path: path.value, bytes, sourceBytes: source.file.size });
  }
  entries.sort((left, right) =>
    left.path < right.path ? -1 : left.path > right.path ? 1 : 0,
  );
  return { ok: true, value: entries };
}

function asBlob(bytes: Uint8Array, mimeType: string) {
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  return new Blob([buffer], { type: mimeType });
}

export async function createArchive(
  request: ArchiveCreationRequest,
): Promise<ToolExecutionResult<CreatedArchive>> {
  if (
    request?.format !== "zip" &&
    request?.format !== "tar" &&
    request?.format !== "tar-gzip"
  )
    return fail(
      "INVALID_INPUT",
      "Choose ZIP, TAR, or TAR.GZ output.",
      "format",
    );
  const read = await readSources(request.files ?? []);
  if (!read.ok) return read;
  let output: Uint8Array;
  try {
    if (request.format === "zip") {
      const zippable: Zippable = Object.create(null) as Zippable;
      for (const entry of read.value) zippable[entry.path] = entry.bytes;
      output = zipSync(zippable, {
        level: 6,
        mtime: new Date(1980, 0, 1, 0, 0, 0),
      });
    } else {
      const tar = createDeterministicTar(read.value);
      if (!tar.ok) return tar;
      output =
        request.format === "tar"
          ? tar.value
          : gzipSync(tar.value, { level: 6, mtime: 0 });
    }
  } catch {
    return fail(
      "INVALID_INPUT",
      "The selected files could not be encoded safely.",
      "files",
    );
  }
  if (output.byteLength > maximumArchiveCreationOutputBytes)
    return fail(
      "LIMIT_EXCEEDED",
      "The created archive exceeds the 100 MiB output limit.",
      "output",
    );
  const metadata = archiveMetadata(request.format);
  const inputBytes = read.value.reduce(
    (sum, entry) => sum + entry.sourceBytes,
    0,
  );
  return {
    ok: true,
    value: {
      schemaVersion: 1,
      format: request.format,
      blob: asBlob(output, metadata.mimeType),
      ...metadata,
      entryCount: read.value.length,
      inputBytes,
      outputBytes: output.byteLength,
      entries: read.value.map(({ path, sourceBytes }) => ({
        path,
        bytes: sourceBytes,
      })),
    },
  };
}
