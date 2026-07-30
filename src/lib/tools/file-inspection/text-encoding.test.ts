import { describe, expect, it } from "vitest";

import {
  maximumEncodingPreviewBytes,
  maximumEncodingPreviewCharacters,
} from "./text-encoding-types";
import { inspectTextEncoding } from "./text-encoding";

const encoder = new TextEncoder();

function inspect(sample: Uint8Array, fileSize = sample.length) {
  const result = inspectTextEncoding({ fileSize, sample });
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

function withBom(bom: number[], body: number[]) {
  return Uint8Array.from([...bom, ...body]);
}

function utf16(text: string, littleEndian: boolean) {
  const bytes = new Uint8Array(text.length * 2);
  const view = new DataView(bytes.buffer);
  for (let index = 0; index < text.length; index += 1)
    view.setUint16(index * 2, text.charCodeAt(index), littleEndian);
  return bytes;
}

function utf32(text: string, littleEndian: boolean) {
  const values = Array.from(text, (value) => value.codePointAt(0) ?? 0);
  const bytes = new Uint8Array(values.length * 4);
  const view = new DataView(bytes.buffer);
  values.forEach((value, index) =>
    view.setUint32(index * 4, value, littleEndian),
  );
  return bytes;
}

describe("inspectTextEncoding", () => {
  it.each([
    ["UTF-8", [0xef, 0xbb, 0xbf], [...encoder.encode("Hello 世界")]],
    ["UTF-16LE", [0xff, 0xfe], [...utf16("Hello 世界", true)]],
    ["UTF-16BE", [0xfe, 0xff], [...utf16("Hello 世界", false)]],
    ["UTF-32LE", [0xff, 0xfe, 0, 0], [...utf32("Hello 世界", true)]],
    ["UTF-32BE", [0, 0, 0xfe, 0xff], [...utf32("Hello 世界", false)]],
  ] as const)(
    "uses the %s BOM as deterministic evidence",
    (name, mark, body) => {
      const value = inspect(withBom([...mark], [...body]));
      expect(value.report).toMatchObject({
        bom: name,
        primary: { encoding: name, evidence: "bom", confidence: 100 },
      });
      expect(value.preview).toBe("Hello 世界");
    },
  );

  it("distinguishes strict UTF-8 from ambiguous ASCII", () => {
    expect(inspect(encoder.encode("你好")).report.primary).toMatchObject({
      encoding: "UTF-8",
      evidence: "strict",
    });
    const ascii = inspect(encoder.encode("plain ASCII"));
    expect(ascii.report.primary).toMatchObject({
      encoding: "ASCII",
      evidence: "ambiguous",
    });
    expect(ascii.report.diagnostics).toContainEqual(
      expect.objectContaining({ code: "ASCII_AMBIGUOUS" }),
    );
  });

  it.each([
    ["UTF-16LE", utf16("Hello structural text", true)],
    ["UTF-16BE", utf16("Hello structural text", false)],
    ["UTF-32LE", utf32("Hello structural text", true)],
    ["UTF-32BE", utf32("Hello structural text", false)],
  ] as const)(
    "infers %s without a BOM from NUL distribution",
    (name, sample) => {
      const value = inspect(sample);
      expect(value.report.primary).toMatchObject({
        encoding: name,
        evidence: "structural",
      });
      expect(value.report.diagnostics).toContainEqual(
        expect.objectContaining({ code: "NO_BOM_INFERENCE" }),
      );
    },
  );

  it("keeps legacy detection heuristic and reports its candidates", () => {
    const sample = Uint8Array.from([
      0x93, 0x48, 0x65, 0x6c, 0x6c, 0x6f, 0x94, 0x20, 0x80, 0x20, 0xe9,
    ]);
    const value = inspect(sample);
    expect(value.report.primary?.evidence).toBe("heuristic");
    expect(value.report.candidates.length).toBeGreaterThan(0);
    expect(value.report.candidates[0]?.source).toBe("chardet");
  });

  it("rejects a binary-looking sample as a text conclusion", () => {
    const sample = Uint8Array.from(
      { length: 128 },
      (_, index) => (index * 17) % 32,
    );
    const value = inspect(sample);
    expect(value.report.likelyBinary).toBe(true);
    expect(value.report.primary).toBeNull();
    expect(value.preview).toBeNull();
    expect(value.report.diagnostics).toContainEqual(
      expect.objectContaining({ code: "LIKELY_BINARY" }),
    );
  });

  it("reports empty, short, invalid, and safely truncated samples", () => {
    expect(inspect(new Uint8Array()).report.diagnostics).toContainEqual(
      expect.objectContaining({ code: "EMPTY_FILE" }),
    );
    expect(inspect(encoder.encode("short")).report.diagnostics).toContainEqual(
      expect.objectContaining({ code: "SHORT_SAMPLE" }),
    );
    const invalid = inspect(withBom([0xff, 0xfe, 0, 0], [0, 0, 0x11, 0]));
    expect(invalid.report.diagnostics).toContainEqual(
      expect.objectContaining({ code: "INVALID_UNICODE_SEQUENCE" }),
    );
    const truncated = inspect(
      Uint8Array.from([...encoder.encode("valid "), 0xe2, 0x82]),
      100,
    );
    expect(truncated.report.primary?.encoding).toBe("UTF-8");
    expect(truncated.report.diagnostics).toContainEqual(
      expect.objectContaining({ code: "TRUNCATED_CODE_UNIT" }),
    );

    const splitSurrogate = Uint8Array.from([0xff, 0xfe, 0x41, 0, 0x3d, 0xd8]);
    const utf16Boundary = inspect(splitSurrogate, splitSurrogate.length + 2);
    expect(utf16Boundary.preview).toBe("A");
    expect(utf16Boundary.report.diagnostics).toContainEqual(
      expect.objectContaining({ code: "TRUNCATED_CODE_UNIT" }),
    );
    expect(utf16Boundary.report.diagnostics).not.toContainEqual(
      expect.objectContaining({
        code: "INVALID_UNICODE_SEQUENCE",
        path: "encoding",
      }),
    );
  });

  it("limits preview bytes and Unicode characters without serializing content", () => {
    const privateText = `private-preview-${"😀".repeat(5000)}`;
    const value = inspect(encoder.encode(privateText), 500_000);
    expect(value.report.preview.inputBytes).toBeLessThanOrEqual(
      maximumEncodingPreviewBytes,
    );
    expect(value.report.preview.characters).toBe(
      maximumEncodingPreviewCharacters,
    );
    expect(value.report.preview.truncated).toBe(true);
    expect(value.reportJson).not.toContain("private-preview");
    expect(value.reportJson).not.toContain("😀");
    expect(JSON.parse(value.reportJson)).toEqual(value.report);
  });

  it("rejects impossible metadata and oversized samples", () => {
    expect(
      inspectTextEncoding({
        fileSize: 1,
        sample: new Uint8Array(2),
      }),
    ).toMatchObject({ ok: false, error: { code: "INVALID_INPUT" } });
  });
});
