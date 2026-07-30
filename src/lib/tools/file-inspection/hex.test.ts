import { describe, expect, it } from "vitest";

import { formatHexPage, parseHexOffset } from "./hex";
import { hexPageBytes, hexRowBytes } from "./hex-types";

function format(
  bytes: Uint8Array,
  offset = 0,
  fileSize = offset + bytes.length,
) {
  const result = formatHexPage({ fileSize, offset, bytes });
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

describe("formatHexPage", () => {
  it("formats 16-byte rows with uppercase stable addresses", () => {
    const bytes = Uint8Array.from({ length: 32 }, (_, index) => index);
    const value = format(bytes);

    expect(value.rows).toHaveLength(2);
    expect(value.rows[0]).toEqual({
      offset: 0,
      address: "00000000",
      hexBytes: [
        "00",
        "01",
        "02",
        "03",
        "04",
        "05",
        "06",
        "07",
        "08",
        "09",
        "0A",
        "0B",
        "0C",
        "0D",
        "0E",
        "0F",
      ],
      hexText: "00 01 02 03 04 05 06 07 08 09 0A 0B 0C 0D 0E 0F",
      ascii: "................",
    });
    expect(value.rows[1]?.address).toBe("00000010");
    expect(hexRowBytes).toBe(16);
  });

  it("renders printable ASCII and pads only the textual final row", () => {
    const value = format(Uint8Array.from([0x1f, 0x20, 0x41, 0x7e, 0x7f]));
    expect(value.rows[0]?.ascii).toBe(". A~.");
    expect(value.rows[0]?.hexBytes).toHaveLength(5);
    expect(value.pageText).toBe(
      "00000000  1F 20 41 7E 7F                                   |. A~.           |",
    );
  });

  it("keeps address width stable for files larger than 4 GiB", () => {
    const offset = 0x1_0000_0000;
    const value = format(new Uint8Array(hexPageBytes), offset, offset + 512);
    expect(value.page.addressWidth).toBe(9);
    expect(value.rows[0]?.address).toBe("100000000");
    expect(value.rows.at(-1)?.address).toBe("1000000F0");
  });

  it("computes arbitrary-offset pagination and the overlapping last page", () => {
    const value = format(new Uint8Array(hexPageBytes), 10, 1_000);
    expect(value.page).toMatchObject({
      offset: 10,
      hasPrevious: true,
      previousOffset: 0,
      hasNext: true,
      nextOffset: 266,
      lastOffset: 744,
    });

    const last = format(new Uint8Array(256), 744, 1_000);
    expect(last.page.hasNext).toBe(false);
    expect(last.page.nextOffset).toBeNull();
  });

  it("returns an empty page with a stable diagnostic", () => {
    const value = format(new Uint8Array(), 0, 0);
    expect(value.rows).toEqual([]);
    expect(value.pageText).toBe("");
    expect(value.diagnostics).toEqual([
      { code: "EMPTY_FILE", severity: "info", path: "file" },
    ]);
  });

  it("rejects invalid ranges and short page data", () => {
    expect(
      formatHexPage({
        fileSize: 10,
        offset: 10,
        bytes: new Uint8Array(),
      }),
    ).toMatchObject({ ok: false, error: { path: "offset" } });
    expect(
      formatHexPage({
        fileSize: 300,
        offset: 0,
        bytes: new Uint8Array(10),
      }),
    ).toMatchObject({ ok: false, error: { path: "file" } });
    expect(
      formatHexPage({
        fileSize: hexPageBytes + 1,
        offset: 0,
        bytes: new Uint8Array(hexPageBytes + 1),
      }),
    ).toMatchObject({ ok: false, error: { code: "INVALID_INPUT" } });
  });
});

describe("parseHexOffset", () => {
  it("accepts decimal and hexadecimal offsets without aligning them", () => {
    expect(parseHexOffset("17", 100)).toEqual({ ok: true, value: 17 });
    expect(parseHexOffset(" 0x11 ", 100)).toEqual({ ok: true, value: 17 });
  });

  it.each(["", "-1", "1.5", "0x", "0xGG", "9007199254740992"])(
    "rejects invalid offset %s",
    (value) => {
      expect(parseHexOffset(value, 100)).toMatchObject({
        ok: false,
        error: { code: "INVALID_INPUT", path: "offset" },
      });
    },
  );

  it("allows only zero for an empty file and excludes EOF otherwise", () => {
    expect(parseHexOffset("0", 0)).toEqual({ ok: true, value: 0 });
    expect(parseHexOffset("1", 0)).toMatchObject({ ok: false });
    expect(parseHexOffset("100", 100)).toMatchObject({ ok: false });
  });
});
