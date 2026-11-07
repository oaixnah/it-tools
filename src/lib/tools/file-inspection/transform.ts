import type { ToolExecutionResult } from "../types";
import type {
  FileTypeClaim,
  FileTypeConfidence,
  FileTypeDiagnostic,
  FileTypeId,
  FileTypeInspectionInput,
  FileTypeInspectionReport,
  FileTypeInspectionResult,
  FileTypeMagicMatch,
} from "./types";
import { maximumMagicBytes } from "./types";

interface TypeDefinition {
  label: string;
  mime: string;
}

const definitions: Record<FileTypeId, TypeDefinition> = {
  png: { label: "PNG image", mime: "image/png" },
  jpeg: { label: "JPEG image", mime: "image/jpeg" },
  gif: { label: "GIF image", mime: "image/gif" },
  webp: { label: "WebP image", mime: "image/webp" },
  bmp: { label: "BMP image", mime: "image/bmp" },
  tiff: { label: "TIFF image", mime: "image/tiff" },
  ico: { label: "ICO image", mime: "image/x-icon" },
  avif: { label: "AVIF image", mime: "image/avif" },
  heic: { label: "HEIC image", mime: "image/heic" },
  pdf: { label: "PDF document", mime: "application/pdf" },
  zip: { label: "ZIP archive", mime: "application/zip" },
  gzip: { label: "Gzip stream", mime: "application/gzip" },
  "7z": { label: "7-Zip archive", mime: "application/x-7z-compressed" },
  rar: { label: "RAR archive", mime: "application/vnd.rar" },
  tar: { label: "TAR archive", mime: "application/x-tar" },
  riff: { label: "RIFF container", mime: "application/x-riff" },
  wav: { label: "WAVE audio", mime: "audio/wav" },
  avi: { label: "AVI video", mime: "video/x-msvideo" },
  mp3: { label: "MP3 audio", mime: "audio/mpeg" },
  flac: { label: "FLAC audio", mime: "audio/flac" },
  ogg: { label: "Ogg container", mime: "application/ogg" },
  midi: { label: "MIDI audio", mime: "audio/midi" },
  "iso-bmff": { label: "ISO Base Media container", mime: "application/mp4" },
  mp4: { label: "MP4 media", mime: "video/mp4" },
  mov: { label: "QuickTime media", mime: "video/quicktime" },
  m4a: { label: "M4A audio", mime: "audio/mp4" },
  ebml: { label: "EBML container", mime: "application/x-ebml" },
  webm: { label: "WebM media", mime: "video/webm" },
  matroska: { label: "Matroska media", mime: "video/x-matroska" },
  woff: { label: "WOFF font", mime: "font/woff" },
  woff2: { label: "WOFF2 font", mime: "font/woff2" },
  ttf: { label: "TrueType font", mime: "font/ttf" },
  otf: { label: "OpenType font", mime: "font/otf" },
  elf: { label: "ELF executable", mime: "application/x-elf" },
  pe: {
    label: "Portable Executable",
    mime: "application/vnd.microsoft.portable-executable",
  },
  "mach-o": { label: "Mach-O executable", mime: "application/x-mach-binary" },
  sqlite: { label: "SQLite database", mime: "application/vnd.sqlite3" },
  wasm: { label: "WebAssembly module", mime: "application/wasm" },
};

const extensionTypes: Record<string, FileTypeId> = {
  ".png": "png",
  ".jpg": "jpeg",
  ".jpeg": "jpeg",
  ".gif": "gif",
  ".webp": "webp",
  ".bmp": "bmp",
  ".tif": "tiff",
  ".tiff": "tiff",
  ".ico": "ico",
  ".avif": "avif",
  ".heic": "heic",
  ".heif": "heic",
  ".pdf": "pdf",
  ".zip": "zip",
  ".gz": "gzip",
  ".gzip": "gzip",
  ".7z": "7z",
  ".rar": "rar",
  ".tar": "tar",
  ".wav": "wav",
  ".avi": "avi",
  ".mp3": "mp3",
  ".flac": "flac",
  ".ogg": "ogg",
  ".oga": "ogg",
  ".ogv": "ogg",
  ".mid": "midi",
  ".midi": "midi",
  ".mp4": "mp4",
  ".m4v": "mp4",
  ".mov": "mov",
  ".m4a": "m4a",
  ".webm": "webm",
  ".mkv": "matroska",
  ".woff": "woff",
  ".woff2": "woff2",
  ".ttf": "ttf",
  ".otf": "otf",
  ".elf": "elf",
  ".exe": "pe",
  ".dll": "pe",
  ".sqlite": "sqlite",
  ".sqlite3": "sqlite",
  ".db": "sqlite",
  ".wasm": "wasm",
};

const mimeTypes: Record<string, FileTypeId> = Object.fromEntries(
  Object.entries(definitions).map(([id, definition]) => [definition.mime, id]),
) as Record<string, FileTypeId>;
Object.assign(mimeTypes, {
  "image/jpg": "jpeg",
  "image/vnd.microsoft.icon": "ico",
  "application/x-gzip": "gzip",
  "application/x-rar-compressed": "rar",
  "audio/x-wav": "wav",
  "audio/x-midi": "midi",
  "audio/ogg": "ogg",
  "video/ogg": "ogg",
  "application/x-sqlite3": "sqlite",
});

const encoder = new TextEncoder();

function bytes(value: string) {
  return encoder.encode(value);
}

function equalsAt(input: Uint8Array, offset: number, expected: Uint8Array) {
  if (offset + expected.length > input.length) return false;
  return expected.every((value, index) => input[offset + index] === value);
}

function matchesBytes(
  input: Uint8Array,
  expected: readonly number[],
  offset = 0,
) {
  return (
    offset + expected.length <= input.length &&
    expected.every((value, index) => input[offset + index] === value)
  );
}

function ascii(input: Uint8Array, start: number, length: number) {
  return new TextDecoder("latin1").decode(
    input.subarray(start, start + length),
  );
}

function match(
  typeId: FileTypeId,
  confidence: Exclude<FileTypeConfidence, "none"> = "high",
  offset = 0,
): FileTypeMagicMatch {
  return { typeId, ...definitions[typeId], confidence, offset };
}

function detectIsoBmff(input: Uint8Array) {
  if (input.length < 12 || ascii(input, 4, 4) !== "ftyp") return null;
  const brands: string[] = [];
  for (let offset = 8; offset + 4 <= Math.min(input.length, 64); offset += 4) {
    brands.push(ascii(input, offset, 4));
  }
  if (brands.some((brand) => ["avif", "avis"].includes(brand)))
    return match("avif");
  if (
    brands.some((brand) =>
      ["heic", "heix", "hevc", "hevx", "mif1", "msf1"].includes(brand),
    )
  )
    return match("heic");
  if (brands.includes("qt  ")) return match("mov");
  if (brands.some((brand) => ["M4A ", "M4B ", "M4P "].includes(brand)))
    return match("m4a");
  if (
    brands.some((brand) =>
      ["isom", "iso2", "mp41", "mp42", "avc1", "dash"].includes(brand),
    )
  )
    return match("mp4");
  return match("iso-bmff", "medium");
}

function detectEbml(input: Uint8Array) {
  if (!matchesBytes(input, [0x1a, 0x45, 0xdf, 0xa3])) return null;
  const text = ascii(input, 0, Math.min(input.length, 4096)).toLowerCase();
  if (text.includes("webm")) return match("webm");
  if (text.includes("matroska")) return match("matroska");
  return match("ebml", "medium");
}

function detectPe(input: Uint8Array) {
  if (!matchesBytes(input, [0x4d, 0x5a]) || input.length < 64) return null;
  const view = new DataView(input.buffer, input.byteOffset, input.byteLength);
  const offset = view.getUint32(0x3c, true);
  return offset + 4 <= input.length && equalsAt(input, offset, bytes("PE\0\0"))
    ? match("pe", "high", offset)
    : null;
}

function detectMagic(input: Uint8Array) {
  const matches: FileTypeMagicMatch[] = [];
  const add = (value: FileTypeMagicMatch | null) =>
    value && matches.push(value);

  if (matchesBytes(input, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
    add(match("png"));
  if (matchesBytes(input, [0xff, 0xd8, 0xff])) add(match("jpeg"));
  if (
    equalsAt(input, 0, bytes("GIF87a")) ||
    equalsAt(input, 0, bytes("GIF89a"))
  )
    add(match("gif"));
  if (equalsAt(input, 0, bytes("RIFF"))) {
    if (equalsAt(input, 8, bytes("WEBP"))) add(match("webp"));
    else if (equalsAt(input, 8, bytes("WAVE"))) add(match("wav"));
    else if (equalsAt(input, 8, bytes("AVI "))) add(match("avi"));
    else add(match("riff", "medium"));
  }
  if (equalsAt(input, 0, bytes("BM"))) add(match("bmp"));
  if (
    matchesBytes(input, [0x49, 0x49, 0x2a, 0x00]) ||
    matchesBytes(input, [0x4d, 0x4d, 0x00, 0x2a])
  )
    add(match("tiff"));
  if (matchesBytes(input, [0x00, 0x00, 0x01, 0x00])) add(match("ico"));
  add(detectIsoBmff(input));
  if (equalsAt(input, 0, bytes("%PDF-"))) add(match("pdf"));
  if (
    matchesBytes(input, [0x50, 0x4b, 0x03, 0x04]) ||
    matchesBytes(input, [0x50, 0x4b, 0x05, 0x06]) ||
    matchesBytes(input, [0x50, 0x4b, 0x07, 0x08])
  )
    add(match("zip"));
  if (matchesBytes(input, [0x1f, 0x8b, 0x08])) add(match("gzip"));
  if (matchesBytes(input, [0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c]))
    add(match("7z"));
  if (
    matchesBytes(input, [0x52, 0x61, 0x72, 0x21, 0x1a, 0x07, 0x00]) ||
    matchesBytes(input, [0x52, 0x61, 0x72, 0x21, 0x1a, 0x07, 0x01, 0x00])
  )
    add(match("rar"));
  if (equalsAt(input, 257, bytes("ustar"))) add(match("tar", "high", 257));
  if (
    equalsAt(input, 0, bytes("ID3")) ||
    (input.length >= 2 && input[0] === 0xff && (input[1] & 0xe0) === 0xe0)
  )
    add(match("mp3", "medium"));
  if (equalsAt(input, 0, bytes("fLaC"))) add(match("flac"));
  if (equalsAt(input, 0, bytes("OggS"))) add(match("ogg"));
  if (equalsAt(input, 0, bytes("MThd"))) add(match("midi"));
  add(detectEbml(input));
  if (equalsAt(input, 0, bytes("wOFF"))) add(match("woff"));
  if (equalsAt(input, 0, bytes("wOF2"))) add(match("woff2"));
  if (
    matchesBytes(input, [0x00, 0x01, 0x00, 0x00]) ||
    equalsAt(input, 0, bytes("true"))
  )
    add(match("ttf"));
  if (equalsAt(input, 0, bytes("OTTO"))) add(match("otf"));
  if (matchesBytes(input, [0x7f, 0x45, 0x4c, 0x46])) add(match("elf"));
  add(detectPe(input));
  if (
    [
      [0xfe, 0xed, 0xfa, 0xce],
      [0xce, 0xfa, 0xed, 0xfe],
      [0xfe, 0xed, 0xfa, 0xcf],
      [0xcf, 0xfa, 0xed, 0xfe],
      [0xca, 0xfe, 0xba, 0xbe],
      [0xbe, 0xba, 0xfe, 0xca],
    ].some((signature) => matchesBytes(input, signature))
  )
    add(match("mach-o"));
  if (equalsAt(input, 0, bytes("SQLite format 3\0"))) add(match("sqlite"));
  if (matchesBytes(input, [0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00]))
    add(match("wasm"));
  return matches;
}

const truncationSignatures = [
  Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  bytes("GIF87a"),
  bytes("%PDF-"),
  Uint8Array.from([0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c]),
  bytes("SQLite format 3\0"),
  Uint8Array.from([0, 0x61, 0x73, 0x6d, 1, 0, 0, 0]),
];

function looksTruncated(input: Uint8Array, fileSize: number) {
  if (!input.length || input.length >= fileSize) return false;
  return truncationSignatures.some(
    (signature) =>
      input.length < signature.length &&
      input.every((value, index) => value === signature[index]),
  );
}

function extensionClaim(fileName: string): FileTypeClaim {
  const leaf = fileName.split(/[\\/]/u).at(-1) ?? "";
  const lower = leaf.toLowerCase();
  const compound = [".tar.gz"].find((suffix) => lower.endsWith(suffix));
  const index = lower.lastIndexOf(".");
  const value = compound ?? (index > 0 ? lower.slice(index) : null);
  const normalized = value === ".tar.gz" ? ".gz" : value;
  return {
    value,
    typeId: normalized ? (extensionTypes[normalized] ?? null) : null,
    recognized:
      value === null || Boolean(normalized && extensionTypes[normalized]),
  };
}

function mimeClaim(source: string): FileTypeClaim {
  const value = source.trim().toLowerCase() || null;
  const typeId = value ? (mimeTypes[value] ?? null) : null;
  return { value, typeId, recognized: value === null || typeId !== null };
}

function diagnostic(
  code: FileTypeDiagnostic["code"],
  severity: FileTypeDiagnostic["severity"],
  path: FileTypeDiagnostic["path"],
): FileTypeDiagnostic {
  return { code, severity, path };
}

export function inspectFileType(
  input: FileTypeInspectionInput,
): ToolExecutionResult<FileTypeInspectionResult> {
  if (
    !Number.isSafeInteger(input.fileSize) ||
    input.fileSize < 0 ||
    input.head.byteLength > maximumMagicBytes ||
    input.head.byteLength > input.fileSize
  ) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: "File metadata or inspected bytes are invalid.",
        path: "file",
      },
    };
  }

  const extension = extensionClaim(input.fileName);
  const declaredMime = mimeClaim(input.declaredMime);
  const matches = detectMagic(input.head);
  const distinctMatches = new Set(matches.map((item) => item.typeId));
  const diagnostics: FileTypeDiagnostic[] = [];
  if (input.fileSize === 0)
    diagnostics.push(diagnostic("EMPTY_FILE", "info", "file"));
  if (!extension.recognized)
    diagnostics.push(diagnostic("UNRECOGNIZED_EXTENSION", "info", "extension"));
  if (!declaredMime.recognized)
    diagnostics.push(diagnostic("UNRECOGNIZED_MIME", "info", "declaredMime"));
  if (looksTruncated(input.head, input.fileSize))
    diagnostics.push(diagnostic("TRUNCATED_SIGNATURE", "warning", "magic"));
  if (distinctMatches.size > 1)
    diagnostics.push(diagnostic("AMBIGUOUS_MAGIC", "warning", "magic"));
  else if (input.fileSize > 0 && matches.length === 0)
    diagnostics.push(diagnostic("UNKNOWN_SIGNATURE", "info", "magic"));

  const primary = matches[0]?.typeId ?? null;
  const claims = [extension.typeId, declaredMime.typeId].filter(
    (value): value is FileTypeId => value !== null,
  );
  let consistency: FileTypeInspectionReport["consistency"];
  if (distinctMatches.size > 1) consistency = "ambiguous";
  else if (primary && claims.some((claim) => claim !== primary)) {
    consistency = "conflict";
    diagnostics.push(diagnostic("CLAIM_CONFLICT", "warning", "consistency"));
  } else if (primary && claims.length > 0) consistency = "matched";
  else if (primary) consistency = "magic-only";
  else if (claims.length > 0) consistency = "unverified";
  else consistency = "unknown";

  const report: FileTypeInspectionReport = {
    version: 1,
    fileSize: input.fileSize,
    extension,
    declaredMime,
    magic: {
      inspectedBytes: input.head.byteLength,
      confidence:
        distinctMatches.size > 1 ? "none" : (matches[0]?.confidence ?? "none"),
      matches,
    },
    consistency,
    diagnostics,
  };
  return {
    ok: true,
    value: { report, reportJson: JSON.stringify(report, null, 2) },
  };
}
