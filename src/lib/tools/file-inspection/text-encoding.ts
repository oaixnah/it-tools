import { analyse } from "chardet";

import type { ToolExecutionResult } from "../types";
import {
  maximumEncodingPreviewBytes,
  maximumEncodingPreviewCharacters,
  maximumEncodingSampleBytes,
  type TextEncodingCandidate,
  type TextEncodingDiagnostic,
  type TextEncodingId,
  type TextEncodingInspectionInput,
  type TextEncodingInspectionResult,
  type TextEncodingReport,
} from "./text-encoding-types";

const decoderLabels: Record<string, string> = {
  ascii: "windows-1252",
  utf8: "utf-8",
  utf16le: "utf-16le",
  utf16be: "utf-16be",
  iso88591: "windows-1252",
  windows1252: "windows-1252",
  windows1251: "windows-1251",
  iso88592: "iso-8859-2",
  iso88595: "iso-8859-5",
  iso88596: "iso-8859-6",
  iso88597: "iso-8859-7",
  iso88598: "iso-8859-8",
  iso88599: "iso-8859-9",
  koi8r: "koi8-r",
  koi8u: "koi8-u",
  shiftjis: "shift_jis",
  sjis: "shift_jis",
  eucjp: "euc-jp",
  iso2022jp: "iso-2022-jp",
  gb18030: "gb18030",
  gbk: "gbk",
  big5: "big5",
  euckr: "euc-kr",
};

function key(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]/gu, "");
}

function decoderLabel(name: string) {
  return decoderLabels[key(name)] ?? null;
}

function supportsPreview(name: string) {
  if (name === "UTF-32LE" || name === "UTF-32BE") return true;
  const label = decoderLabel(name);
  if (!label) return false;
  try {
    new TextDecoder(label, { fatal: true });
    return true;
  } catch {
    return false;
  }
}

function bom(bytes: Uint8Array): {
  encoding: TextEncodingId;
  length: number;
} | null {
  const starts = (...values: number[]) =>
    values.every((value, index) => bytes[index] === value);
  if (starts(0x00, 0x00, 0xfe, 0xff))
    return { encoding: "UTF-32BE", length: 4 };
  if (starts(0xff, 0xfe, 0x00, 0x00))
    return { encoding: "UTF-32LE", length: 4 };
  if (starts(0xef, 0xbb, 0xbf)) return { encoding: "UTF-8", length: 3 };
  if (starts(0xfe, 0xff)) return { encoding: "UTF-16BE", length: 2 };
  if (starts(0xff, 0xfe)) return { encoding: "UTF-16LE", length: 2 };
  return null;
}

function safeUtf8(bytes: Uint8Array, sampleTruncated: boolean) {
  for (let trim = 0; trim <= (sampleTruncated ? 3 : 0); trim += 1) {
    try {
      new TextDecoder("utf-8", { fatal: true }).decode(
        bytes.subarray(0, bytes.length - trim),
      );
      return { valid: true, length: bytes.length - trim, trimmed: trim };
    } catch {
      // Try removing only a possible incomplete trailing sequence.
    }
  }
  return { valid: false, length: bytes.length, trimmed: 0 };
}

function decodeUtf32(bytes: Uint8Array, littleEndian: boolean) {
  if (bytes.length % 4 !== 0) throw new Error("Incomplete UTF-32 code unit.");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let output = "";
  for (let offset = 0; offset < bytes.length; offset += 4) {
    const value = view.getUint32(offset, littleEndian);
    if (value > 0x10ffff || (value >= 0xd800 && value <= 0xdfff))
      throw new Error("Invalid Unicode scalar.");
    output += String.fromCodePoint(value);
  }
  return output;
}

function decodeStrict(name: string, bytes: Uint8Array) {
  if (name === "UTF-32LE") return decodeUtf32(bytes, true);
  if (name === "UTF-32BE") return decodeUtf32(bytes, false);
  const label = decoderLabel(name);
  if (!label) throw new Error("Unsupported encoding.");
  return new TextDecoder(label, { fatal: true }).decode(bytes);
}

function trimBoundary(
  encoding: string,
  bytes: Uint8Array,
  sampleTruncated: boolean,
) {
  if (!sampleTruncated) return bytes;
  if (encoding.startsWith("UTF-32"))
    return bytes.subarray(0, bytes.length - (bytes.length % 4));
  if (encoding.startsWith("UTF-16")) {
    let length = bytes.length - (bytes.length % 2);
    if (length >= 2) {
      const unit = new DataView(
        bytes.buffer,
        bytes.byteOffset,
        length,
      ).getUint16(length - 2, encoding === "UTF-16LE");
      if (unit >= 0xd800 && unit <= 0xdbff) length -= 2;
    }
    return bytes.subarray(0, length);
  }
  return bytes;
}

function structuralUnicode(bytes: Uint8Array) {
  if (bytes.length >= 8) {
    const lanes = [0, 0, 0, 0];
    const counts = [0, 0, 0, 0];
    bytes.forEach((value, index) => {
      counts[index % 4] += 1;
      if (value === 0) lanes[index % 4] += 1;
    });
    const ratios = lanes.map((value, index) => value / counts[index]);
    for (const [encoding, expected] of [
      ["UTF-32LE", [1, 2, 3]],
      ["UTF-32BE", [0, 1, 2]],
    ] as const) {
      if (
        expected.every((lane) => ratios[lane] > 0.6) &&
        ratios[encoding === "UTF-32LE" ? 0 : 3] < 0.2
      ) {
        try {
          decodeStrict(
            encoding,
            bytes.subarray(0, bytes.length - (bytes.length % 4)),
          );
          return encoding;
        } catch {
          // Continue with UTF-16 or heuristic detection.
        }
      }
    }
  }
  if (bytes.length >= 4) {
    let evenZero = 0;
    let oddZero = 0;
    for (let index = 0; index < bytes.length; index += 1) {
      if (bytes[index] === 0) {
        if (index % 2) oddZero += 1;
        else evenZero += 1;
      }
    }
    const pairs = Math.floor(bytes.length / 2);
    const encoding =
      oddZero / pairs > 0.3 && evenZero / pairs < 0.1
        ? "UTF-16LE"
        : evenZero / pairs > 0.3 && oddZero / pairs < 0.1
          ? "UTF-16BE"
          : null;
    if (encoding) {
      try {
        decodeStrict(
          encoding,
          bytes.subarray(0, bytes.length - (bytes.length % 2)),
        );
        return encoding;
      } catch {
        return null;
      }
    }
  }
  return null;
}

function diagnostic(
  code: TextEncodingDiagnostic["code"],
  severity: TextEncodingDiagnostic["severity"],
  path: TextEncodingDiagnostic["path"],
): TextEncodingDiagnostic {
  return { code, severity, path };
}

function previewFor(
  encoding: string | null,
  sample: Uint8Array,
  bomLength: number,
  sampleTruncated: boolean,
) {
  if (!encoding || !supportsPreview(encoding))
    return { text: null, inputBytes: 0, characters: 0, truncated: false };
  let bytes = sample.subarray(
    bomLength,
    Math.min(sample.length, bomLength + maximumEncodingPreviewBytes),
  );
  const boundaryCut =
    sampleTruncated || bytes.length + bomLength < sample.length;
  if (encoding === "UTF-8") {
    const safe = safeUtf8(bytes, boundaryCut);
    if (!safe.valid) throw new Error("Invalid UTF-8.");
    bytes = bytes.subarray(0, safe.length);
  } else if (encoding.startsWith("UTF-32")) {
    bytes = trimBoundary(encoding, bytes, boundaryCut);
  } else if (encoding.startsWith("UTF-16")) {
    bytes = trimBoundary(encoding, bytes, boundaryCut);
  }
  const decoded = decodeStrict(encoding, bytes);
  const characters = Array.from(decoded);
  const truncated =
    characters.length > maximumEncodingPreviewCharacters ||
    bytes.length + bomLength < sample.length ||
    sampleTruncated;
  return {
    text: characters.slice(0, maximumEncodingPreviewCharacters).join(""),
    inputBytes: bytes.length,
    characters: Math.min(characters.length, maximumEncodingPreviewCharacters),
    truncated,
  };
}

export function inspectTextEncoding(
  input: TextEncodingInspectionInput,
): ToolExecutionResult<TextEncodingInspectionResult> {
  if (
    !Number.isSafeInteger(input.fileSize) ||
    input.fileSize < 0 ||
    input.sample.length > maximumEncodingSampleBytes ||
    input.sample.length > input.fileSize
  )
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: "File metadata or encoding sample is invalid.",
        path: "file",
      },
    };

  const sampleTruncated = input.sample.length < input.fileSize;
  const foundBom = bom(input.sample);
  const body = input.sample.subarray(foundBom?.length ?? 0);
  const asciiOnly =
    body.length > 0 && body.every((value) => value > 0 && value < 0x80);
  const utf8 = safeUtf8(body, sampleTruncated);
  const structural = !foundBom ? structuralUnicode(body) : null;
  const nulRatio =
    body.length === 0
      ? 0
      : body.reduce((count, value) => count + (value === 0 ? 1 : 0), 0) /
        body.length;
  const controlRatio =
    body.length === 0
      ? 0
      : body.reduce(
          (count, value) =>
            count +
            (value < 0x20 && ![0x09, 0x0a, 0x0d].includes(value) ? 1 : 0),
          0,
        ) / body.length;
  const likelyBinary =
    !foundBom && !structural && (nulRatio > 0.1 || controlRatio > 0.3);

  let primary: TextEncodingReport["primary"] = null;
  if (foundBom)
    primary = {
      encoding: foundBom.encoding,
      evidence: "bom",
      confidence: 100,
    };
  else if (structural)
    primary = {
      encoding: structural,
      evidence: "structural",
      confidence: null,
    };
  else if (asciiOnly && body.length)
    primary = { encoding: "ASCII", evidence: "ambiguous", confidence: null };
  else if (body.length && utf8.valid)
    primary = { encoding: "UTF-8", evidence: "strict", confidence: 100 };
  if (likelyBinary) primary = null;

  const heuristicCandidates: TextEncodingCandidate[] = likelyBinary
    ? []
    : analyse(input.sample)
        .slice(0, 5)
        .map((candidate) => ({
          name: candidate.name,
          confidence: candidate.confidence,
          ...(candidate.lang ? { language: candidate.lang } : {}),
          supported: supportsPreview(candidate.name),
          source: "chardet" as const,
        }));
  if (!primary && heuristicCandidates.length)
    primary = {
      encoding: heuristicCandidates[0].name,
      evidence: "heuristic",
      confidence: heuristicCandidates[0].confidence,
    };

  const candidates: TextEncodingCandidate[] =
    primary?.evidence === "heuristic"
      ? heuristicCandidates
      : [
          ...(primary
            ? [
                {
                  name: primary.encoding,
                  confidence: primary.confidence ?? 0,
                  supported: supportsPreview(primary.encoding),
                  source: "unicode" as const,
                },
              ]
            : []),
          ...heuristicCandidates.filter(
            (candidate) => candidate.name !== primary?.encoding,
          ),
        ].slice(0, 5);
  const diagnostics: TextEncodingDiagnostic[] = [];
  if (input.fileSize === 0)
    diagnostics.push(diagnostic("EMPTY_FILE", "info", "file"));
  if (input.sample.length > 0 && input.sample.length < 20)
    diagnostics.push(diagnostic("SHORT_SAMPLE", "info", "sample"));
  if (primary?.evidence === "ambiguous")
    diagnostics.push(diagnostic("ASCII_AMBIGUOUS", "info", "encoding"));
  if (!foundBom && primary && primary.evidence !== "strict")
    diagnostics.push(diagnostic("NO_BOM_INFERENCE", "info", "encoding"));
  if (utf8.trimmed)
    diagnostics.push(diagnostic("TRUNCATED_CODE_UNIT", "info", "sample"));
  if (
    primary?.encoding.startsWith("UTF-16") ||
    primary?.encoding.startsWith("UTF-32")
  ) {
    const safeBody = trimBoundary(primary.encoding, body, sampleTruncated);
    if (safeBody.length !== body.length)
      diagnostics.push(diagnostic("TRUNCATED_CODE_UNIT", "info", "sample"));
  }
  if (foundBom) {
    try {
      decodeStrict(
        foundBom.encoding,
        trimBoundary(foundBom.encoding, body, sampleTruncated),
      );
    } catch {
      diagnostics.push(
        diagnostic("INVALID_UNICODE_SEQUENCE", "warning", "encoding"),
      );
    }
  }
  if (primary?.evidence === "heuristic" && (primary.confidence ?? 0) < 50)
    diagnostics.push(diagnostic("LOW_CONFIDENCE", "warning", "encoding"));
  if (likelyBinary)
    diagnostics.push(diagnostic("LIKELY_BINARY", "warning", "sample"));

  let preview = {
    text: null as string | null,
    inputBytes: 0,
    characters: 0,
    truncated: false,
  };
  try {
    preview = previewFor(
      likelyBinary ? null : (primary?.encoding ?? null),
      input.sample,
      foundBom?.length ?? 0,
      sampleTruncated,
    );
  } catch {
    diagnostics.push(
      diagnostic("INVALID_UNICODE_SEQUENCE", "warning", "preview"),
    );
  }
  if (primary && !supportsPreview(primary.encoding))
    diagnostics.push(
      diagnostic("UNSUPPORTED_PREVIEW_ENCODING", "warning", "preview"),
    );
  if (preview.truncated)
    diagnostics.push(diagnostic("PREVIEW_TRUNCATED", "info", "preview"));

  const report: TextEncodingReport = {
    version: 1,
    fileSize: input.fileSize,
    sampleBytes: input.sample.length,
    bom: foundBom?.encoding ?? null,
    asciiOnly,
    strictUtf8: (!foundBom || foundBom.encoding === "UTF-8") && utf8.valid,
    likelyBinary,
    primary,
    candidates,
    preview: {
      available: preview.text !== null,
      encoding: preview.text !== null ? (primary?.encoding ?? null) : null,
      inputBytes: preview.inputBytes,
      characters: preview.characters,
      truncated: preview.truncated,
    },
    diagnostics,
  };
  return {
    ok: true,
    value: {
      report,
      reportJson: JSON.stringify(report, null, 2),
      preview: preview.text,
    },
  };
}
