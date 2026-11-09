import { Gunzip, inflateSync } from "fflate";

import { crc32 } from "@/lib/tools/checksums";
import type { ToolExecutionResult } from "@/lib/tools/types";
import { archivePathProblem, canonicalArchivePath } from "./path";
import {
  maximumArchiveExpandedBytes,
  maximumArchiveExtractionEntries,
  maximumArchiveExtractionInputBytes,
  maximumArchiveExtractionOutputBytes,
  type ArchiveExtractionEntry,
  type ArchiveExtractionFormat,
  type ArchiveExtractionListing,
  type ArchiveExtractionRequest,
  type ArchiveExtractionResult,
  type ExtractedArchiveEntry,
} from "./types";

const utf8Decoder = new TextDecoder("utf-8", { fatal: true });
const tarBlockBytes = 512;

interface ParsedEntry extends ArchiveExtractionEntry {
  dataOffset: number;
  compressedBytes: number;
  method: "stored" | "deflate" | "tar" | "gzip";
  crc32: number | null;
}

interface ParsedArchive {
  format: ArchiveExtractionFormat;
  archiveBytes: number;
  content: Uint8Array;
  entries: ParsedEntry[];
}

function fail(
  code:
    "EMPTY_INPUT" | "INVALID_INPUT" | "LIMIT_EXCEEDED" | "UNSUPPORTED_VALUE",
  message: string,
  path: string,
): ToolExecutionResult<never> {
  return { ok: false, error: { code, message, path } };
}

function u16(bytes: Uint8Array, offset: number) {
  return bytes[offset] | (bytes[offset + 1] << 8);
}

function u32(bytes: Uint8Array, offset: number) {
  return (
    (bytes[offset] |
      (bytes[offset + 1] << 8) |
      (bytes[offset + 2] << 16) |
      (bytes[offset + 3] << 24)) >>>
    0
  );
}

function signature(bytes: Uint8Array, offset: number, value: number) {
  return (
    offset >= 0 && offset + 4 <= bytes.length && u32(bytes, offset) === value
  );
}

function decodeUtf8(bytes: Uint8Array) {
  try {
    return utf8Decoder.decode(bytes);
  } catch {
    return null;
  }
}

function safePath(path: string, directory = false) {
  const candidate = directory && path.endsWith("/") ? path.slice(0, -1) : path;
  if (archivePathProblem(candidate)) return null;
  return canonicalArchivePath(candidate);
}

function findZipEocd(bytes: Uint8Array) {
  const minimum = Math.max(0, bytes.length - 65_557);
  for (let offset = bytes.length - 22; offset >= minimum; offset -= 1)
    if (signature(bytes, offset, 0x06054b50)) return offset;
  return -1;
}

function hasZip64Extra(extra: Uint8Array) {
  let offset = 0;
  while (offset + 4 <= extra.length) {
    const id = u16(extra, offset);
    const size = u16(extra, offset + 2);
    if (offset + 4 + size > extra.length) return true;
    if (id === 0x0001) return true;
    offset += 4 + size;
  }
  return offset !== extra.length;
}

function parseZip(bytes: Uint8Array): ToolExecutionResult<ParsedArchive> {
  const eocd = findZipEocd(bytes);
  if (eocd < 0)
    return fail(
      "INVALID_INPUT",
      "The ZIP directory is missing or truncated.",
      "file",
    );
  const commentBytes = u16(bytes, eocd + 20);
  if (eocd + 22 + commentBytes !== bytes.length)
    return fail(
      "INVALID_INPUT",
      "The ZIP trailer is not structurally complete.",
      "file",
    );
  const disk = u16(bytes, eocd + 4);
  const centralDisk = u16(bytes, eocd + 6);
  const diskEntries = u16(bytes, eocd + 8);
  const totalEntries = u16(bytes, eocd + 10);
  const centralBytes = u32(bytes, eocd + 12);
  const centralOffset = u32(bytes, eocd + 16);
  if (disk !== 0 || centralDisk !== 0 || diskEntries !== totalEntries)
    return fail(
      "UNSUPPORTED_VALUE",
      "Multi-disk ZIP archives are not supported.",
      "format",
    );
  if (
    totalEntries === 0xffff ||
    centralBytes === 0xffffffff ||
    centralOffset === 0xffffffff
  )
    return fail(
      "UNSUPPORTED_VALUE",
      "ZIP64 archives are not supported.",
      "format",
    );
  if (totalEntries > maximumArchiveExtractionEntries)
    return fail(
      "LIMIT_EXCEEDED",
      "Archives can contain at most 10,000 entries.",
      "entries",
    );
  if (centralOffset + centralBytes !== eocd)
    return fail(
      "INVALID_INPUT",
      "The ZIP directory offsets are inconsistent.",
      "file",
    );

  const entries: ParsedEntry[] = [];
  const seen = new Set<string>();
  let expandedBytes = 0;
  let offset = centralOffset;
  for (let index = 0; index < totalEntries; index += 1) {
    if (!signature(bytes, offset, 0x02014b50) || offset + 46 > eocd)
      return fail(
        "INVALID_INPUT",
        "The ZIP directory is malformed.",
        "entries",
      );
    const flags = u16(bytes, offset + 8);
    const method = u16(bytes, offset + 10);
    const crc = u32(bytes, offset + 16);
    const compressedBytes = u32(bytes, offset + 20);
    const outputBytes = u32(bytes, offset + 24);
    const nameBytes = u16(bytes, offset + 28);
    const extraBytes = u16(bytes, offset + 30);
    const entryCommentBytes = u16(bytes, offset + 32);
    const startDisk = u16(bytes, offset + 34);
    const externalAttributes = u32(bytes, offset + 38);
    const localOffset = u32(bytes, offset + 42);
    const end = offset + 46 + nameBytes + extraBytes + entryCommentBytes;
    if (end > eocd)
      return fail(
        "INVALID_INPUT",
        "A ZIP directory entry is truncated.",
        "entries",
      );
    if (
      compressedBytes === 0xffffffff ||
      outputBytes === 0xffffffff ||
      localOffset === 0xffffffff ||
      startDisk !== 0 ||
      hasZip64Extra(
        bytes.subarray(
          offset + 46 + nameBytes,
          offset + 46 + nameBytes + extraBytes,
        ),
      )
    )
      return fail(
        "UNSUPPORTED_VALUE",
        "ZIP64 archives are not supported.",
        "format",
      );
    if ((flags & 0x41) !== 0)
      return fail(
        "UNSUPPORTED_VALUE",
        "Encrypted ZIP entries are not supported.",
        "entries",
      );
    if (method !== 0 && method !== 8)
      return fail(
        "UNSUPPORTED_VALUE",
        "A ZIP entry uses an unsupported compression method.",
        "entries",
      );
    const rawName = bytes.subarray(offset + 46, offset + 46 + nameBytes);
    const decodedName = decodeUtf8(rawName);
    if (decodedName === null)
      return fail(
        "INVALID_INPUT",
        "ZIP entry paths must be valid UTF-8.",
        "entries",
      );
    const directory = decodedName.endsWith("/");
    const path = safePath(decodedName, directory);
    if (!path)
      return fail(
        "INVALID_INPUT",
        "An archive entry has an unsafe path.",
        "entries",
      );
    const canonical = path.normalize("NFC");
    if (seen.has(canonical))
      return fail(
        "INVALID_INPUT",
        "Archive entry paths must be unique.",
        "entries",
      );
    seen.add(canonical);

    const unixMode = externalAttributes >>> 16;
    const fileType = unixMode & 0o170000;
    if (fileType !== 0 && fileType !== 0o100000 && fileType !== 0o040000)
      return fail(
        "UNSUPPORTED_VALUE",
        "Linked or special ZIP entries are not supported.",
        "entries",
      );
    if (
      !signature(bytes, localOffset, 0x04034b50) ||
      localOffset + 30 > centralOffset
    )
      return fail(
        "INVALID_INPUT",
        "A ZIP local entry header is invalid.",
        "entries",
      );
    const localFlags = u16(bytes, localOffset + 6);
    const localMethod = u16(bytes, localOffset + 8);
    const localNameBytes = u16(bytes, localOffset + 26);
    const localExtraBytes = u16(bytes, localOffset + 28);
    const dataOffset = localOffset + 30 + localNameBytes + localExtraBytes;
    if (
      localFlags !== flags ||
      localMethod !== method ||
      dataOffset + compressedBytes > centralOffset ||
      localNameBytes !== rawName.length ||
      !bytes
        .subarray(localOffset + 30, localOffset + 30 + localNameBytes)
        .every((value, position) => value === rawName[position])
    )
      return fail(
        "INVALID_INPUT",
        "ZIP local and directory entries disagree.",
        "entries",
      );
    if (!directory) {
      if (outputBytes > maximumArchiveExtractionOutputBytes)
        return fail(
          "LIMIT_EXCEEDED",
          "An archive entry exceeds the 50 MiB extraction limit.",
          "entries",
        );
      expandedBytes += outputBytes;
      if (expandedBytes > maximumArchiveExpandedBytes)
        return fail(
          "LIMIT_EXCEEDED",
          "Archive entries exceed the 100 MiB expanded-data limit.",
          "entries",
        );
      entries.push({
        index,
        path,
        bytes: outputBytes,
        dataOffset,
        compressedBytes,
        method: method === 0 ? "stored" : "deflate",
        crc32: crc,
      });
    }
    offset = end;
  }
  if (offset !== eocd)
    return fail(
      "INVALID_INPUT",
      "The ZIP directory size is inconsistent.",
      "entries",
    );
  if (entries.length === 0)
    return fail(
      "EMPTY_INPUT",
      "The archive contains no regular files.",
      "entries",
    );
  return {
    ok: true,
    value: {
      format: "zip",
      archiveBytes: bytes.length,
      content: bytes,
      entries,
    },
  };
}

function parseTarOctal(bytes: Uint8Array, offset: number, length: number) {
  const text = new TextDecoder("ascii")
    .decode(bytes.subarray(offset, offset + length))
    .replaceAll("\0", "")
    .trim();
  return text === "" || !/^[0-7]+$/.test(text)
    ? null
    : Number.parseInt(text, 8);
}

function tarChecksum(bytes: Uint8Array, offset: number) {
  let sum = 0;
  for (let index = 0; index < tarBlockBytes; index += 1)
    sum += index >= 148 && index < 156 ? 0x20 : bytes[offset + index];
  return sum;
}

function tarString(bytes: Uint8Array, offset: number, length: number) {
  const field = bytes.subarray(offset, offset + length);
  const zero = field.indexOf(0);
  return decodeUtf8(zero < 0 ? field : field.subarray(0, zero));
}

function isZeroBlock(bytes: Uint8Array, offset: number) {
  return bytes
    .subarray(offset, offset + tarBlockBytes)
    .every((byte) => byte === 0);
}

function looksLikeTar(bytes: Uint8Array) {
  if (bytes.length < tarBlockBytes) return false;
  const magic = new TextDecoder("ascii").decode(bytes.subarray(257, 262));
  return (
    magic === "ustar" || tarChecksum(bytes, 0) === parseTarOctal(bytes, 148, 8)
  );
}

function parseTar(
  bytes: Uint8Array,
  format: "tar" | "tar-gzip",
  archiveBytes: number,
): ToolExecutionResult<ParsedArchive> {
  if (bytes.length > maximumArchiveExpandedBytes)
    return fail(
      "LIMIT_EXCEEDED",
      "The expanded TAR exceeds the 100 MiB safety limit.",
      "file",
    );
  const entries: ParsedEntry[] = [];
  const seen = new Set<string>();
  let offset = 0;
  let headerIndex = 0;
  while (offset + tarBlockBytes <= bytes.length) {
    if (isZeroBlock(bytes, offset)) break;
    const expectedChecksum = parseTarOctal(bytes, offset + 148, 8);
    if (
      expectedChecksum === null ||
      tarChecksum(bytes, offset) !== expectedChecksum
    )
      return fail(
        "INVALID_INPUT",
        "A TAR header checksum is invalid.",
        "entries",
      );
    const name = tarString(bytes, offset, 100);
    const prefix = tarString(bytes, offset + 345, 155);
    if (name === null || prefix === null || name === "")
      return fail(
        "INVALID_INPUT",
        "TAR entry paths must be valid UTF-8.",
        "entries",
      );
    const rawPath = prefix ? `${prefix}/${name}` : name;
    const type = bytes[offset + 156];
    const size = parseTarOctal(bytes, offset + 124, 12);
    if (size === null || !Number.isSafeInteger(size))
      return fail("INVALID_INPUT", "A TAR entry size is invalid.", "entries");
    const dataOffset = offset + tarBlockBytes;
    const paddedBytes = Math.ceil(size / tarBlockBytes) * tarBlockBytes;
    if (dataOffset + paddedBytes > bytes.length)
      return fail("INVALID_INPUT", "A TAR entry is truncated.", "entries");
    const directory = type === 0x35;
    if (type !== 0 && type !== 0x30 && !directory)
      return fail(
        "UNSUPPORTED_VALUE",
        "Linked, special, sparse, or extended TAR entries are not supported.",
        "entries",
      );
    const path = safePath(rawPath, directory);
    if (!path)
      return fail(
        "INVALID_INPUT",
        "An archive entry has an unsafe path.",
        "entries",
      );
    if (seen.has(path))
      return fail(
        "INVALID_INPUT",
        "Archive entry paths must be unique.",
        "entries",
      );
    seen.add(path);
    if (!directory) {
      if (size > maximumArchiveExtractionOutputBytes)
        return fail(
          "LIMIT_EXCEEDED",
          "An archive entry exceeds the 50 MiB extraction limit.",
          "entries",
        );
      entries.push({
        index: headerIndex,
        path,
        bytes: size,
        dataOffset,
        compressedBytes: size,
        method: "tar",
        crc32: null,
      });
    }
    offset = dataOffset + paddedBytes;
    headerIndex += 1;
    if (headerIndex > maximumArchiveExtractionEntries)
      return fail(
        "LIMIT_EXCEEDED",
        "Archives can contain at most 10,000 entries.",
        "entries",
      );
  }
  if (entries.length === 0)
    return fail(
      "EMPTY_INPUT",
      "The archive contains no regular files.",
      "entries",
    );
  return { ok: true, value: { format, archiveBytes, content: bytes, entries } };
}

function concatChunks(chunks: Uint8Array[], total: number) {
  const output = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    output.set(chunk, offset);
    offset += chunk.length;
  }
  return output;
}

function gunzipAll(bytes: Uint8Array, maximumBytes: number) {
  const chunks: Uint8Array[] = [];
  let total = 0;
  let exceeded = false;
  const stream = new Gunzip((chunk) => {
    if (exceeded) return;
    total += chunk.length;
    if (total > maximumBytes) {
      exceeded = true;
      return;
    }
    chunks.push(chunk);
  });
  try {
    stream.push(bytes, true);
  } catch {
    return null;
  }
  if (exceeded) return "limit" as const;
  return concatChunks(chunks, total);
}

function parseGzip(bytes: Uint8Array): ToolExecutionResult<ParsedArchive> {
  if (
    bytes.length < 18 ||
    bytes[0] !== 0x1f ||
    bytes[1] !== 0x8b ||
    bytes[2] !== 8
  )
    return fail("INVALID_INPUT", "The Gzip stream is malformed.", "file");
  if ((bytes[3] & 0xe0) !== 0)
    return fail(
      "UNSUPPORTED_VALUE",
      "The Gzip header uses reserved flags.",
      "format",
    );
  const declaredBytes = u32(bytes, bytes.length - 4);
  if (declaredBytes > maximumArchiveExpandedBytes)
    return fail(
      "LIMIT_EXCEEDED",
      "The Gzip output exceeds the 100 MiB expanded-data limit.",
      "file",
    );
  const output = gunzipAll(bytes, maximumArchiveExpandedBytes);
  if (output === "limit")
    return fail(
      "LIMIT_EXCEEDED",
      "The Gzip output exceeds the 100 MiB expanded-data limit.",
      "file",
    );
  if (!output)
    return fail(
      "INVALID_INPUT",
      "The Gzip stream failed integrity validation.",
      "file",
    );
  const lastMember =
    output.byteLength >= declaredBytes
      ? output.subarray(output.byteLength - declaredBytes)
      : null;
  if (!lastMember || crc32(lastMember) !== u32(bytes, bytes.length - 8))
    return fail(
      "INVALID_INPUT",
      "The Gzip stream failed integrity validation.",
      "file",
    );
  if (looksLikeTar(output)) return parseTar(output, "tar-gzip", bytes.length);
  if (output.byteLength > maximumArchiveExtractionOutputBytes)
    return fail(
      "LIMIT_EXCEEDED",
      "The Gzip payload exceeds the 50 MiB extraction limit.",
      "entries",
    );
  return {
    ok: true,
    value: {
      format: "gzip",
      archiveBytes: bytes.length,
      content: output,
      entries: [
        {
          index: 0,
          path: null,
          bytes: output.length,
          dataOffset: 0,
          compressedBytes: bytes.length,
          method: "gzip",
          crc32: crc32(output),
        },
      ],
    },
  };
}

async function readArchive(
  file: File,
): Promise<ToolExecutionResult<Uint8Array>> {
  if (!file || typeof file.arrayBuffer !== "function")
    return fail("INVALID_INPUT", "Choose a readable archive file.", "file");
  if (file.size === 0)
    return fail("EMPTY_INPUT", "The archive file is empty.", "file");
  if (file.size > maximumArchiveExtractionInputBytes)
    return fail(
      "LIMIT_EXCEEDED",
      "Archive files are limited to 100 MiB.",
      "file",
    );
  let bytes: Uint8Array;
  try {
    bytes = new Uint8Array(await file.arrayBuffer());
  } catch {
    return fail("INVALID_INPUT", "The archive file could not be read.", "file");
  }
  return bytes.byteLength === file.size
    ? { ok: true, value: bytes }
    : fail(
        "INVALID_INPUT",
        "The archive changed while it was being read.",
        "file",
      );
}

async function parseArchive(
  file: File,
): Promise<ToolExecutionResult<ParsedArchive>> {
  const read = await readArchive(file);
  if (!read.ok) return read;
  const bytes = read.value;
  if (signature(bytes, 0, 0x04034b50) || signature(bytes, 0, 0x06054b50))
    return parseZip(bytes);
  if (bytes[0] === 0x1f && bytes[1] === 0x8b) return parseGzip(bytes);
  if (looksLikeTar(bytes)) return parseTar(bytes, "tar", bytes.length);
  return fail(
    "UNSUPPORTED_VALUE",
    "Choose a ZIP, TAR, Gzip, or TAR.GZ archive.",
    "format",
  );
}

function listing(parsed: ParsedArchive): ArchiveExtractionListing {
  return {
    schemaVersion: 1,
    kind: "listing",
    format: parsed.format,
    archiveBytes: parsed.archiveBytes,
    entryCount: parsed.entries.length,
    entries: parsed.entries.map(({ index, path, bytes }) => ({
      index,
      path,
      bytes,
    })),
  };
}

function blob(bytes: Uint8Array) {
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  return new Blob([buffer], { type: "application/octet-stream" });
}

function extractEntry(
  parsed: ParsedArchive,
  entryIndex: number,
): ToolExecutionResult<ExtractedArchiveEntry> {
  const entry = parsed.entries.find(
    (candidate) => candidate.index === entryIndex,
  );
  if (!entry)
    return fail(
      "INVALID_INPUT",
      "Choose an available regular file entry.",
      "entryIndex",
    );
  let output: Uint8Array;
  try {
    const compressed = parsed.content.subarray(
      entry.dataOffset,
      entry.dataOffset + entry.compressedBytes,
    );
    if (entry.method === "deflate")
      output = inflateSync(compressed, { out: new Uint8Array(entry.bytes) });
    else if (entry.method === "gzip") output = parsed.content.slice();
    else output = compressed.slice();
  } catch {
    return fail(
      "INVALID_INPUT",
      "The selected entry could not be decompressed safely.",
      "entryIndex",
    );
  }
  if (output.byteLength !== entry.bytes)
    return fail(
      "INVALID_INPUT",
      "The selected entry size failed validation.",
      "entryIndex",
    );
  if (entry.crc32 !== null && crc32(output) !== entry.crc32)
    return fail(
      "INVALID_INPUT",
      "The selected entry failed CRC validation.",
      "entryIndex",
    );
  return {
    ok: true,
    value: {
      schemaVersion: 1,
      kind: "extracted",
      format: parsed.format,
      entryIndex,
      sourcePath: entry.path,
      blob: blob(output),
      fileName: "extracted-entry.bin",
      mimeType: "application/octet-stream",
      archiveBytes: parsed.archiveBytes,
      outputBytes: output.byteLength,
    },
  };
}

export async function executeArchiveExtraction(
  request: ArchiveExtractionRequest,
): Promise<ToolExecutionResult<ArchiveExtractionResult>> {
  if (request?.action !== "list" && request?.action !== "extract")
    return fail(
      "INVALID_INPUT",
      "Choose an archive extraction action.",
      "action",
    );
  const parsed = await parseArchive(request.file);
  if (!parsed.ok) return parsed;
  if (request.action === "list")
    return { ok: true, value: listing(parsed.value) };
  if (!Number.isSafeInteger(request.entryIndex) || request.entryIndex < 0)
    return fail(
      "INVALID_INPUT",
      "Choose an available regular file entry.",
      "entryIndex",
    );
  return extractEntry(parsed.value, request.entryIndex);
}
