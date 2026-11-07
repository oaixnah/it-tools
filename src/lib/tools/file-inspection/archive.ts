import type { ToolExecutionResult } from "../types";
import { readFileSlice } from "./source";
import type { SliceableFileSource } from "./types";
import {
  maximumArchiveEntries,
  maximumArchiveMetadataBytes,
  type ArchiveDiagnostic,
  type ArchiveEntry,
  type ArchiveFormat,
  type ArchiveInspectionReport,
  type ArchiveInspectionResult,
} from "./archive-types";

const zipTailBytes = 65_557;
const tarBlockBytes = 512;
const metadataChunkBytes = 64 * 1024;

interface ReadBudget {
  inspectedBytes: number;
}

function failure(message: string, path: string): ToolExecutionResult<never> {
  return {
    ok: false,
    error: { code: "INVALID_INPUT", message, path },
  };
}

async function readTracked(
  file: SliceableFileSource,
  budget: ReadBudget,
  offset: number,
  length: number,
): Promise<ToolExecutionResult<Uint8Array>> {
  if (budget.inspectedBytes + length > maximumArchiveMetadataBytes)
    return {
      ok: false,
      error: {
        code: "LIMIT_EXCEEDED",
        message: "Archive metadata exceeds the 8 MiB inspection limit.",
        path: "metadata",
      },
    };
  const result = await readFileSlice(file, offset, length);
  if (result.ok) budget.inspectedBytes += result.value.byteLength;
  return result;
}

async function readTrackedRange(
  file: SliceableFileSource,
  budget: ReadBudget,
  offset: number,
  length: number,
): Promise<ToolExecutionResult<Uint8Array>> {
  const output = new Uint8Array(length);
  let written = 0;
  while (written < length) {
    const size = Math.min(1024 * 1024, length - written);
    const result = await readTracked(file, budget, offset + written, size);
    if (!result.ok) return result;
    output.set(result.value, written);
    written += result.value.byteLength;
  }
  return { ok: true, value: output };
}

function diagnostic(
  code: ArchiveDiagnostic["code"],
  path: ArchiveDiagnostic["path"],
  severity: ArchiveDiagnostic["severity"] = "warning",
  entryIndex?: number,
): ArchiveDiagnostic {
  return {
    code,
    severity,
    path,
    ...(entryIndex === undefined ? {} : { entryIndex }),
  };
}

function baseReport(
  format: ArchiveFormat,
  fileSize: number,
): ArchiveInspectionReport {
  return {
    version: 1,
    format,
    fileSize,
    inspectedBytes: 0,
    declaredEntryCount: null,
    listedEntryCount: 0,
    encryptedEntryCount: 0,
    entriesTruncated: false,
    entries: [],
    diagnostics: [],
  };
}

function finish(
  report: ArchiveInspectionReport,
  budget: ReadBudget,
): ToolExecutionResult<ArchiveInspectionResult> {
  report.inspectedBytes = budget.inspectedBytes;
  report.listedEntryCount = report.entries.length;
  report.encryptedEntryCount = report.entries.filter(
    (entry) => entry.encrypted,
  ).length;
  return {
    ok: true,
    value: { report, reportJson: JSON.stringify(report, null, 2) },
  };
}

function startsWith(bytes: Uint8Array, signature: readonly number[]) {
  return signature.every((value, index) => bytes[index] === value);
}

function uint16(bytes: Uint8Array, offset: number) {
  return new DataView(
    bytes.buffer,
    bytes.byteOffset,
    bytes.byteLength,
  ).getUint16(offset, true);
}

function uint32(bytes: Uint8Array, offset: number) {
  return new DataView(
    bytes.buffer,
    bytes.byteOffset,
    bytes.byteLength,
  ).getUint32(offset, true);
}

function decodeBytes(bytes: Uint8Array) {
  return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
}

function decodeNullTerminated(bytes: Uint8Array) {
  const end = bytes.indexOf(0);
  return decodeBytes(end < 0 ? bytes : bytes.subarray(0, end));
}

function dosDateTime(date: number, time: number) {
  if (date === 0) return null;
  const year = 1980 + ((date >> 9) & 0x7f);
  const month = (date >> 5) & 0x0f;
  const day = date & 0x1f;
  const hour = (time >> 11) & 0x1f;
  const minute = (time >> 5) & 0x3f;
  const second = (time & 0x1f) * 2;
  if (
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31 ||
    hour > 23 ||
    minute > 59 ||
    second > 59
  )
    return null;
  return new Date(
    Date.UTC(year, month - 1, day, hour, minute, second),
  ).toISOString();
}

function zipMethod(method: number) {
  const names: Record<number, string> = {
    0: "stored",
    8: "deflate",
    12: "bzip2",
    14: "lzma",
    93: "zstd",
  };
  return names[method] ?? `method-${method}`;
}

function zipEntryKind(
  path: string,
  versionMadeBy: number,
  externalAttributes: number,
): ArchiveEntry["kind"] {
  if (path.endsWith("/")) return "directory";
  const platform = versionMadeBy >> 8;
  const unixType = (externalAttributes >>> 16) & 0xf000;
  if (platform === 3 && unixType === 0xa000) return "symlink";
  return "file";
}

async function inspectZip(
  file: SliceableFileSource,
  budget: ReadBudget,
): Promise<ToolExecutionResult<ArchiveInspectionResult>> {
  const report = baseReport("zip", file.size);
  const tailLength = Math.min(file.size, zipTailBytes);
  const tail = await readTracked(
    file,
    budget,
    file.size - tailLength,
    tailLength,
  );
  if (!tail.ok) return tail;

  let eocd = -1;
  for (let index = tail.value.length - 22; index >= 0; index -= 1) {
    if (
      tail.value[index] === 0x50 &&
      tail.value[index + 1] === 0x4b &&
      tail.value[index + 2] === 0x05 &&
      tail.value[index + 3] === 0x06
    ) {
      const commentLength = uint16(tail.value, index + 20);
      if (index + 22 + commentLength <= tail.value.length) {
        eocd = index;
        break;
      }
    }
  }
  if (eocd < 0) {
    report.diagnostics.push(
      diagnostic("TRUNCATED_ARCHIVE", "metadata"),
      diagnostic("CORRUPT_STRUCTURE", "format"),
    );
    return finish(report, budget);
  }

  const disk = uint16(tail.value, eocd + 4);
  const centralDisk = uint16(tail.value, eocd + 6);
  const diskEntries = uint16(tail.value, eocd + 8);
  const totalEntries = uint16(tail.value, eocd + 10);
  const centralSize = uint32(tail.value, eocd + 12);
  const centralOffset = uint32(tail.value, eocd + 16);
  report.declaredEntryCount = totalEntries;

  if (disk !== 0 || centralDisk !== 0 || diskEntries !== totalEntries) {
    report.diagnostics.push(diagnostic("UNSUPPORTED_MULTIDISK", "format"));
    return finish(report, budget);
  }
  if (
    totalEntries === 0xffff ||
    centralSize === 0xffffffff ||
    centralOffset === 0xffffffff
  ) {
    report.diagnostics.push(diagnostic("UNSUPPORTED_ZIP64", "format"));
    return finish(report, budget);
  }
  if (
    !Number.isSafeInteger(centralOffset + centralSize) ||
    centralOffset + centralSize > file.size
  ) {
    report.diagnostics.push(
      diagnostic("TRUNCATED_ARCHIVE", "metadata"),
      diagnostic("CORRUPT_STRUCTURE", "format"),
    );
    return finish(report, budget);
  }

  const remainingBudget = maximumArchiveMetadataBytes - budget.inspectedBytes;
  const readableSize = Math.min(centralSize, remainingBudget);
  if (readableSize < centralSize) {
    report.entriesTruncated = true;
    report.diagnostics.push(diagnostic("RESOURCE_LIMIT", "metadata"));
  }
  const central = await readTrackedRange(
    file,
    budget,
    centralOffset,
    readableSize,
  );
  if (!central.ok) return central;

  let offset = 0;
  let fallbackReported = false;
  let encryptedReported = false;
  while (
    offset < central.value.length &&
    report.entries.length < Math.min(totalEntries, maximumArchiveEntries)
  ) {
    if (offset + 46 > central.value.length) {
      report.entriesTruncated = true;
      report.diagnostics.push(
        diagnostic(
          readableSize < centralSize ? "RESOURCE_LIMIT" : "TRUNCATED_ARCHIVE",
          "metadata",
        ),
      );
      break;
    }
    if (
      central.value[offset] !== 0x50 ||
      central.value[offset + 1] !== 0x4b ||
      central.value[offset + 2] !== 0x01 ||
      central.value[offset + 3] !== 0x02
    ) {
      report.diagnostics.push(diagnostic("CORRUPT_STRUCTURE", "metadata"));
      break;
    }

    const versionMadeBy = uint16(central.value, offset + 4);
    const flags = uint16(central.value, offset + 8);
    const method = uint16(central.value, offset + 10);
    const time = uint16(central.value, offset + 12);
    const date = uint16(central.value, offset + 14);
    const compressed = uint32(central.value, offset + 20);
    const uncompressed = uint32(central.value, offset + 24);
    const nameLength = uint16(central.value, offset + 28);
    const extraLength = uint16(central.value, offset + 30);
    const commentLength = uint16(central.value, offset + 32);
    const externalAttributes = uint32(central.value, offset + 38);
    const recordLength = 46 + nameLength + extraLength + commentLength;
    if (offset + recordLength > central.value.length) {
      report.entriesTruncated = true;
      report.diagnostics.push(
        diagnostic(
          readableSize < centralSize ? "RESOURCE_LIMIT" : "TRUNCATED_ARCHIVE",
          "metadata",
        ),
      );
      break;
    }

    const nameBytes = central.value.subarray(
      offset + 46,
      offset + 46 + nameLength,
    );
    const path = decodeBytes(nameBytes);
    if (
      !fallbackReported &&
      (flags & 0x0800) === 0 &&
      nameBytes.some((x) => x > 0x7f)
    ) {
      fallbackReported = true;
      report.diagnostics.push(
        diagnostic("NAME_ENCODING_FALLBACK", "entries", "info"),
      );
    }
    const encrypted = (flags & 1) !== 0;
    if (encrypted && !encryptedReported) {
      encryptedReported = true;
      report.diagnostics.push(
        diagnostic(
          "ENCRYPTED_ENTRY",
          "entries",
          "warning",
          report.entries.length,
        ),
      );
    }
    const zip64 = compressed === 0xffffffff || uncompressed === 0xffffffff;
    if (
      zip64 &&
      !report.diagnostics.some((item) => item.code === "UNSUPPORTED_ZIP64")
    )
      report.diagnostics.push(diagnostic("UNSUPPORTED_ZIP64", "entries"));
    report.entries.push({
      index: report.entries.length,
      path,
      kind: zipEntryKind(path, versionMadeBy, externalAttributes),
      compressedSize: zip64 ? null : compressed,
      uncompressedSize: zip64 ? null : uncompressed,
      modifiedAt: dosDateTime(date, time),
      method: zipMethod(method),
      encrypted,
    });
    offset += recordLength;
  }

  if (totalEntries > maximumArchiveEntries) {
    report.entriesTruncated = true;
    report.diagnostics.push(diagnostic("RESOURCE_LIMIT", "entries"));
  } else if (
    report.entries.length !== totalEntries &&
    !report.entriesTruncated &&
    !report.diagnostics.some((item) => item.code === "CORRUPT_STRUCTURE")
  ) {
    report.diagnostics.push(diagnostic("CORRUPT_STRUCTURE", "entries"));
  }
  return finish(report, budget);
}

function tarNumber(bytes: Uint8Array) {
  if (bytes.length === 0) return null;
  if ((bytes[0] & 0x80) !== 0) {
    if ((bytes[0] & 0x40) !== 0) return null;
    let value = BigInt(bytes[0] & 0x3f);
    for (const byte of bytes.subarray(1)) value = (value << 8n) | BigInt(byte);
    return value <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(value) : null;
  }
  const text = new TextDecoder().decode(bytes).replaceAll("\0", "").trim();
  if (!text) return 0;
  return /^[0-7]+$/u.test(text) ? Number.parseInt(text, 8) : null;
}

function tarChecksum(header: Uint8Array) {
  const expected = tarNumber(header.subarray(148, 156));
  if (expected === null) return false;
  let sum = 0;
  for (let index = 0; index < header.length; index += 1)
    sum += index >= 148 && index < 156 ? 0x20 : header[index];
  return sum === expected;
}

function zeroBlock(header: Uint8Array) {
  return header.every((value) => value === 0);
}

function tarKind(flag: number): ArchiveEntry["kind"] {
  if (flag === 0x35) return "directory";
  if (flag === 0x32) return "symlink";
  if (flag === 0x78 || flag === 0x67 || flag === 0x4c) return "metadata";
  if (flag === 0 || flag === 0x30 || flag === 0x37) return "file";
  return "unknown";
}

function tarModifiedAt(seconds: number | null) {
  if (seconds === null || seconds < 0 || seconds > 8_640_000_000_000)
    return null;
  return new Date(seconds * 1000).toISOString();
}

function parsePaxPath(bytes: Uint8Array) {
  const text = decodeBytes(bytes);
  for (const line of text.split("\n")) {
    const separator = line.indexOf(" ");
    if (separator < 0) continue;
    const record = line.slice(separator + 1);
    if (record.startsWith("path=")) return record.slice(5);
  }
  return null;
}

async function inspectTar(
  file: SliceableFileSource,
  budget: ReadBudget,
): Promise<ToolExecutionResult<ArchiveInspectionResult>> {
  const report = baseReport("tar", file.size);
  let offset = 0;
  let pendingPath: string | null = null;
  let ended = false;

  while (offset < file.size) {
    if (offset + tarBlockBytes > file.size) {
      report.diagnostics.push(diagnostic("TRUNCATED_ARCHIVE", "metadata"));
      break;
    }
    const header = await readTracked(file, budget, offset, tarBlockBytes);
    if (!header.ok) {
      if (header.error.path === "metadata") {
        report.entriesTruncated = true;
        report.diagnostics.push(diagnostic("RESOURCE_LIMIT", "metadata"));
        break;
      }
      return header;
    }
    if (zeroBlock(header.value)) {
      ended = true;
      break;
    }
    if (!tarChecksum(header.value)) {
      report.diagnostics.push(diagnostic("CORRUPT_STRUCTURE", "metadata"));
      break;
    }

    const name = decodeNullTerminated(header.value.subarray(0, 100));
    const prefix = decodeNullTerminated(header.value.subarray(345, 500));
    const size = tarNumber(header.value.subarray(124, 136));
    const modified = tarNumber(header.value.subarray(136, 148));
    const flag = header.value[156];
    if (size === null) {
      report.diagnostics.push(diagnostic("CORRUPT_STRUCTURE", "metadata"));
      break;
    }
    const paddedSize = Math.ceil(size / tarBlockBytes) * tarBlockBytes;
    const nextOffset = offset + tarBlockBytes + paddedSize;
    if (!Number.isSafeInteger(nextOffset) || nextOffset > file.size) {
      report.diagnostics.push(diagnostic("TRUNCATED_ARCHIVE", "metadata"));
      break;
    }

    const kind = tarKind(flag);
    if (kind === "metadata") {
      const readable = Math.min(
        size,
        maximumArchiveMetadataBytes - budget.inspectedBytes,
      );
      if (readable < size) {
        report.entriesTruncated = true;
        report.diagnostics.push(diagnostic("RESOURCE_LIMIT", "metadata"));
        break;
      }
      const payload = await readTrackedRange(
        file,
        budget,
        offset + tarBlockBytes,
        readable,
      );
      if (!payload.ok) return payload;
      pendingPath =
        flag === 0x4c
          ? decodeNullTerminated(payload.value)
          : (parsePaxPath(payload.value) ?? pendingPath);
    } else {
      if (report.entries.length >= maximumArchiveEntries) {
        report.entriesTruncated = true;
        report.diagnostics.push(diagnostic("RESOURCE_LIMIT", "entries"));
        break;
      }
      const path = pendingPath ?? (prefix ? `${prefix}/${name}` : name);
      pendingPath = null;
      report.entries.push({
        index: report.entries.length,
        path,
        kind,
        compressedSize: null,
        uncompressedSize: size,
        modifiedAt: tarModifiedAt(modified),
        method: "stored",
        encrypted: false,
      });
    }
    offset = nextOffset;
  }

  report.declaredEntryCount = ended ? report.entries.length : null;
  if (!ended && offset >= file.size) {
    report.diagnostics.push(diagnostic("TRUNCATED_ARCHIVE", "metadata"));
  }
  return finish(report, budget);
}

interface GzipHeader {
  length: number;
  name: string | null;
  modifiedAt: string | null;
}

function parseGzipHeader(bytes: Uint8Array): GzipHeader | "more" | "corrupt" {
  if (bytes.length < 10) return "more";
  if (!startsWith(bytes, [0x1f, 0x8b]) || bytes[2] !== 8) return "corrupt";
  const flags = bytes[3];
  if ((flags & 0xe0) !== 0) return "corrupt";
  const timestamp = uint32(bytes, 4);
  let offset = 10;
  if ((flags & 0x04) !== 0) {
    if (offset + 2 > bytes.length) return "more";
    const length = uint16(bytes, offset);
    offset += 2;
    if (offset + length > bytes.length) return "more";
    offset += length;
  }
  let name: string | null = null;
  if ((flags & 0x08) !== 0) {
    const end = bytes.indexOf(0, offset);
    if (end < 0) return "more";
    name = decodeBytes(bytes.subarray(offset, end));
    offset = end + 1;
  }
  if ((flags & 0x10) !== 0) {
    const end = bytes.indexOf(0, offset);
    if (end < 0) return "more";
    offset = end + 1;
  }
  if ((flags & 0x02) !== 0) {
    if (offset + 2 > bytes.length) return "more";
    offset += 2;
  }
  return {
    length: offset,
    name,
    modifiedAt: timestamp ? new Date(timestamp * 1000).toISOString() : null,
  };
}

function appendBytes(left: Uint8Array, right: Uint8Array) {
  const output = new Uint8Array(left.length + right.length);
  output.set(left);
  output.set(right, left.length);
  return output;
}

async function inspectGzip(
  file: SliceableFileSource,
  budget: ReadBudget,
  initial: Uint8Array,
): Promise<ToolExecutionResult<ArchiveInspectionResult>> {
  const report = baseReport("gzip", file.size);
  report.declaredEntryCount = 1;
  let headerBytes = initial;
  let header = parseGzipHeader(headerBytes);
  while (header === "more" && headerBytes.length < file.size) {
    const remainingBudget = maximumArchiveMetadataBytes - budget.inspectedBytes;
    if (remainingBudget <= 0) {
      report.entriesTruncated = true;
      report.diagnostics.push(diagnostic("RESOURCE_LIMIT", "metadata"));
      return finish(report, budget);
    }
    const length = Math.min(
      metadataChunkBytes,
      file.size - headerBytes.length,
      remainingBudget,
    );
    const next = await readTracked(file, budget, headerBytes.length, length);
    if (!next.ok) return next;
    headerBytes = appendBytes(headerBytes, next.value);
    header = parseGzipHeader(headerBytes);
  }
  if (header === "more") {
    report.diagnostics.push(diagnostic("TRUNCATED_ARCHIVE", "metadata"));
    return finish(report, budget);
  }
  if (header === "corrupt") {
    report.diagnostics.push(diagnostic("CORRUPT_STRUCTURE", "metadata"));
    return finish(report, budget);
  }
  if (file.size < header.length + 8) {
    report.diagnostics.push(diagnostic("TRUNCATED_ARCHIVE", "metadata"));
    return finish(report, budget);
  }
  const trailer = await readTracked(file, budget, file.size - 8, 8);
  if (!trailer.ok) return trailer;
  const uncompressedSize = uint32(trailer.value, 4);
  report.entries.push({
    index: 0,
    path: header.name,
    kind: "file",
    compressedSize: file.size - header.length - 8,
    uncompressedSize,
    modifiedAt: header.modifiedAt,
    method: "deflate",
    encrypted: false,
  });
  return finish(report, budget);
}

export async function executeArchiveInspection(
  file: SliceableFileSource,
): Promise<ToolExecutionResult<ArchiveInspectionResult>> {
  if (!Number.isSafeInteger(file.size) || file.size < 0)
    return failure(
      "The file size must be a non-negative safe integer.",
      "file",
    );
  const budget: ReadBudget = { inspectedBytes: 0 };
  if (file.size === 0) {
    const report = baseReport("unknown", 0);
    report.diagnostics.push(diagnostic("EMPTY_FILE", "file", "info"));
    return finish(report, budget);
  }

  const initial = await readTracked(
    file,
    budget,
    0,
    Math.min(file.size, tarBlockBytes),
  );
  if (!initial.ok) return initial;
  if (
    startsWith(initial.value, [0x50, 0x4b, 0x03, 0x04]) ||
    startsWith(initial.value, [0x50, 0x4b, 0x05, 0x06]) ||
    startsWith(initial.value, [0x50, 0x4b, 0x07, 0x08])
  )
    return inspectZip(file, budget);
  if (startsWith(initial.value, [0x1f, 0x8b]))
    return inspectGzip(file, budget, initial.value);
  if (
    (initial.value.length === tarBlockBytes &&
      decodeBytes(initial.value.subarray(257, 262)) === "ustar") ||
    (initial.value.length === tarBlockBytes && tarChecksum(initial.value))
  )
    return inspectTar(file, budget);

  const report = baseReport("unknown", file.size);
  report.diagnostics.push(diagnostic("UNSUPPORTED_FORMAT", "format"));
  return finish(report, budget);
}
