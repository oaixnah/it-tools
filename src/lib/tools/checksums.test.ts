import { describe, expect, it } from "vitest";

import { adler32, crc32 } from "./checksums";

const encoder = new TextEncoder();

describe("checksums", () => {
  it("matches known CRC-32 and Adler-32 values", () => {
    expect(crc32(encoder.encode("hello"))).toBe(0x3610a686);
    expect(crc32(new Uint8Array(0))).toBe(0);
    expect(adler32(encoder.encode("hello"))).toBe(0x062c0215);
    expect(adler32(new Uint8Array(0))).toBe(1);
  });
});
