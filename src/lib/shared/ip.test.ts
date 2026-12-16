import { describe, expect, it } from "vitest";

import {
  calculateIpRange,
  createPrefixMask,
  formatIpAddress,
  parseIpAddress,
  parseIpCidr,
} from "./ip";

describe("shared IP primitives", () => {
  it("parses and formats IPv4 and IPv6 addresses", () => {
    const ipv4 = parseIpAddress(" 192.0.2.128 ");
    expect(ipv4).toEqual({
      ok: true,
      value: { version: 4, bits: 32, value: 0xc0000280n },
    });
    if (!ipv4.ok) throw new Error(ipv4.error.message);
    expect(formatIpAddress(ipv4.value)).toBe("192.0.2.128");

    const ipv6 = parseIpAddress("2001:0DB8:0:0:1:0:0:1");
    if (!ipv6.ok) throw new Error(ipv6.error.message);
    expect(formatIpAddress(ipv6.value)).toBe("2001:db8::1:0:0:1");

    const embedded = parseIpAddress("::ffff:192.0.2.128");
    if (!embedded.ok) throw new Error(embedded.error.message);
    expect(formatIpAddress(embedded.value)).toBe("::ffff:c000:280");
  });

  it("keeps input limits and paths stable", () => {
    expect(parseIpAddress("   ")).toEqual({
      ok: false,
      error: {
        code: "EMPTY_INPUT",
        message: "Enter an IPv4 or IPv6 address.",
        path: "address",
      },
    });
    expect(parseIpAddress(`192.0.2.1/${"1".repeat(256)}`)).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "address" },
    });
    expect(parseIpCidr("192.0.2.1")).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "cidr" },
    });
  });

  it("parses CIDR, masks, and ranges", () => {
    const cidr = parseIpCidr("192.0.2.129/24");
    expect(cidr).toEqual({
      ok: true,
      value: {
        address: { version: 4, bits: 32, value: 0xc0000281n },
        prefixLength: 24,
      },
    });
    if (!cidr.ok) throw new Error(cidr.error.message);
    expect(createPrefixMask(32, 24)).toEqual({
      ok: true,
      value: 0xffffff00n,
    });
    expect(createPrefixMask(32, 33)).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "prefixLength" },
    });
    expect(
      calculateIpRange(cidr.value.address, cidr.value.prefixLength),
    ).toEqual({
      ok: true,
      value: {
        version: 4,
        bits: 32,
        prefixLength: 24,
        first: 0xc0000200n,
        last: 0xc00002ffn,
        addressCount: 256n,
      },
    });
  });
});
