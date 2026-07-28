import { describe, expect, it } from "vitest";

import {
  classifyIpAddress,
  expandIpAddress,
  formatIpAddress,
  inspectIpAddress,
  maximumIpAddressInputBytes,
  parseIpAddress,
} from "./transform";

function parsed(input: string) {
  const result = parseIpAddress(input);
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

describe("IP address parsing and formatting", () => {
  it("strictly parses IPv4 and preserves its standard dotted form", () => {
    const address = parsed(" 192.0.2.128 ");
    expect(address).toEqual({ version: 4, bits: 32, value: 0xc0000280n });
    expect(formatIpAddress(address)).toBe("192.0.2.128");
    expect(expandIpAddress(address)).toBe("192.0.2.128");
  });

  it("parses compressed, uppercase, and embedded-IPv4 IPv6", () => {
    expect(formatIpAddress(parsed("2001:0DB8:0:0:1:0:0:1"))).toBe(
      "2001:db8::1:0:0:1",
    );
    expect(formatIpAddress(parsed("::ffff:192.0.2.128"))).toBe(
      "::ffff:c000:280",
    );
    expect(expandIpAddress(parsed("::ffff:192.0.2.128"))).toBe(
      "0000:0000:0000:0000:0000:ffff:c000:0280",
    );
  });

  it("compresses the longest leftmost zero run and never one group", () => {
    expect(formatIpAddress(parsed("2001:0:0:1:0:0:1:1"))).toBe(
      "2001::1:0:0:1:1",
    );
    expect(formatIpAddress(parsed("2001:db8:0:1:1:1:1:1"))).toBe(
      "2001:db8:0:1:1:1:1:1",
    );
    expect(formatIpAddress(parsed("0:0:0:0:0:0:0:0"))).toBe("::");
  });

  it.each([
    "",
    "example.com",
    "https://192.0.2.1",
    "192.168.1",
    "192.168.001.1",
    "256.1.1.1",
    "127.1",
    "0x7f000001",
    "2001:db8::1/64",
    "fe80::1%en0",
    "2001::db8::1",
    "2001:db8:0:0:0:0:0",
    "2001:db8:0:0:0:0:0:0:1",
    "::ffff:192.168.001.1",
  ])("rejects malformed or ambiguous input %s", (input) => {
    expect(parseIpAddress(input).ok).toBe(false);
  });

  it("reports empty and oversized inputs with stable error codes", () => {
    expect(parseIpAddress("   ")).toMatchObject({
      ok: false,
      error: { code: "EMPTY_INPUT" },
    });
    expect(
      parseIpAddress("a".repeat(maximumIpAddressInputBytes + 1)),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED" },
    });
  });
});

describe("IP address inspection", () => {
  it("produces fixed-width representations and reverse DNS names", () => {
    expect(inspectIpAddress("255.255.255.255")).toMatchObject({
      ok: true,
      value: {
        integer: "4294967295",
        hexadecimal: "0xffffffff",
        reverseDns: "255.255.255.255.in-addr.arpa",
      },
    });
    expect(inspectIpAddress("::1")).toMatchObject({
      ok: true,
      value: {
        integer: "1",
        hexadecimal: "0x00000000000000000000000000000001",
        reverseDns:
          "1.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.ip6.arpa",
      },
    });
  });

  it.each([
    ["0.0.0.0", "unspecified"],
    ["0.1.2.3", "current-network"],
    ["10.0.0.0", "private"],
    ["100.64.0.0", "shared-address-space"],
    ["127.255.255.255", "loopback"],
    ["169.254.255.255", "link-local"],
    ["192.0.0.1", "protocol-assignment"],
    ["203.0.113.255", "documentation"],
    ["198.19.255.255", "benchmarking"],
    ["224.0.0.0", "multicast"],
    ["240.0.0.0", "reserved"],
    ["255.255.255.255", "limited-broadcast"],
    ["8.8.8.8", "unclassified-unicast"],
    ["::", "unspecified"],
    ["::1", "loopback"],
    ["::ffff:192.0.2.1", "ipv4-mapped"],
    ["100::1", "discard-only"],
    ["2001:db8::1", "documentation"],
    ["2001:2::1", "benchmarking"],
    ["fdff:ffff::1", "unique-local"],
    ["febf:ffff::1", "link-local"],
    ["ff02::1", "multicast"],
    ["2001:4860:4860::8888", "unclassified-unicast"],
  ])("classifies %s as %s", (input, code) => {
    expect(classifyIpAddress(parsed(input)).code).toBe(code);
  });

  it("keeps category boundaries precise", () => {
    expect(classifyIpAddress(parsed("100.63.255.255")).code).toBe(
      "unclassified-unicast",
    );
    expect(classifyIpAddress(parsed("100.128.0.0")).code).toBe(
      "unclassified-unicast",
    );
    expect(classifyIpAddress(parsed("fc00::")).code).toBe("unique-local");
    expect(classifyIpAddress(parsed("fe7f:ffff::")).code).toBe(
      "unclassified-unicast",
    );
    expect(classifyIpAddress(parsed("fec0::")).code).toBe(
      "unclassified-unicast",
    );
  });

  it("builds a deterministic plain-text report", () => {
    const result = inspectIpAddress("192.0.2.1");
    expect(result).toEqual({
      ok: true,
      value: expect.objectContaining({
        report: [
          "IP Address Inspection",
          "Canonical: 192.0.2.1",
          "Expanded: 192.0.2.1",
          "Version: IPv4",
          "Category: Documentation",
          "Integer: 3221225985",
          "Hexadecimal: 0xc0000201",
          "Reverse DNS: 1.2.0.192.in-addr.arpa",
        ].join("\n"),
      }),
    });
  });
});
