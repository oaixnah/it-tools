import { describe, expect, it } from "vitest";

import {
  calculateCidrSubnet,
  calculateIpRange,
  classifyIpAddress,
  compareIpNetworks,
  convertCidrToIpRange,
  convertIpRangeToCidrs,
  createPrefixMask,
  decomposeIpRangeToCidrs,
  expandIpAddress,
  formatIpAddress,
  inspectIpAddress,
  maximumIpAddressInputBytes,
  maximumIpBatchInputBytes,
  maximumIpBatchItems,
  maximumIpCidrInputBytes,
  matchIpAddressesToCidr,
  parseIpAddress,
  parseIpCidr,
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

  it("preserves the maximum IPv4 and IPv6 values without numeric truncation", () => {
    expect(parsed("255.255.255.255").value).toBe((1n << 32n) - 1n);
    const maximumIpv6 = parsed("ffff:ffff:ffff:ffff:ffff:ffff:ffff:ffff");
    expect(maximumIpv6.value).toBe((1n << 128n) - 1n);
    expect(formatIpAddress(maximumIpv6)).toBe(
      "ffff:ffff:ffff:ffff:ffff:ffff:ffff:ffff",
    );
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
    expect(
      parseIpAddress(
        "界".repeat(Math.ceil(maximumIpAddressInputBytes / 3) + 1),
      ),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "address" },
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

describe("CIDR parsing and reusable range calculation", () => {
  it("strictly parses IPv4 and IPv6 CIDR notation", () => {
    expect(parseIpCidr(" 192.0.2.129/24 ")).toEqual({
      ok: true,
      value: { address: parsed("192.0.2.129"), prefixLength: 24 },
    });
    expect(parseIpCidr("2001:0DB8::1/64")).toEqual({
      ok: true,
      value: { address: parsed("2001:db8::1"), prefixLength: 64 },
    });
    expect(parseIpCidr("::ffff:192.0.2.128/120")).toMatchObject({
      ok: true,
      value: { prefixLength: 120 },
    });
  });

  it.each([
    "",
    "192.0.2.1",
    "192.0.2.1/",
    "/24",
    "192.0.2.1/24/1",
    "192.0.2.1 /24",
    "192.0.2.1/ 24",
    "192.168.001.1/24",
    "192.0.2.1/024",
    "192.0.2.1/+24",
    "192.0.2.1/33",
    "2001:db8::1/129",
    "fe80::1%en0/64",
    "https://192.0.2.1/24",
    "example.com/24",
  ])("rejects malformed or cross-version CIDR input %s", (input) => {
    expect(parseIpCidr(input).ok).toBe(false);
  });

  it("reports oversized CIDR input with a stable error code", () => {
    expect(
      parseIpCidr(`2001:db8::1/${"1".repeat(maximumIpCidrInputBytes)}`),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED" },
    });
  });

  it("creates exact masks and ranges without 32-bit operators", () => {
    expect(createPrefixMask(32, 0)).toEqual({ ok: true, value: 0n });
    expect(createPrefixMask(32, 24)).toEqual({
      ok: true,
      value: 0xffffff00n,
    });
    expect(createPrefixMask(128, 128)).toEqual({
      ok: true,
      value: (1n << 128n) - 1n,
    });
    expect(createPrefixMask(32, 33).ok).toBe(false);

    const range = calculateIpRange(parsed("2001:db8::abcd"), 64);
    expect(range).toEqual({
      ok: true,
      value: {
        version: 6,
        bits: 128,
        prefixLength: 64,
        first: 0x20010db8000000000000000000000000n,
        last: 0x20010db800000000ffffffffffffffffn,
        addressCount: 1n << 64n,
      },
    });
  });
});

describe("CIDR subnet calculation", () => {
  it("calculates IPv4 masks, boundaries, and usable hosts", () => {
    expect(calculateCidrSubnet("192.0.2.129/24")).toEqual({
      ok: true,
      value: {
        version: 4,
        canonicalCidr: "192.0.2.0/24",
        prefixLength: 24,
        subnetMask: "255.255.255.0",
        wildcardMask: "0.0.0.255",
        networkFirst: "192.0.2.0",
        networkLast: "192.0.2.255",
        addressCount: "256",
        usableHostFirst: "192.0.2.1",
        usableHostLast: "192.0.2.254",
        usableHostCount: "254",
        report: expect.stringContaining("Canonical CIDR: 192.0.2.0/24"),
      },
    });
  });

  it("supports IPv4 /0 and modern /31 and /32 host semantics", () => {
    expect(calculateCidrSubnet("203.0.113.8/0")).toMatchObject({
      ok: true,
      value: {
        canonicalCidr: "0.0.0.0/0",
        networkFirst: "0.0.0.0",
        networkLast: "255.255.255.255",
        addressCount: "4294967296",
        usableHostFirst: "0.0.0.1",
        usableHostLast: "255.255.255.254",
        usableHostCount: "4294967294",
      },
    });
    expect(calculateCidrSubnet("192.0.2.10/31")).toMatchObject({
      ok: true,
      value: {
        networkFirst: "192.0.2.10",
        networkLast: "192.0.2.11",
        usableHostFirst: "192.0.2.10",
        usableHostLast: "192.0.2.11",
        usableHostCount: "2",
      },
    });
    expect(calculateCidrSubnet("192.0.2.10/32")).toMatchObject({
      ok: true,
      value: {
        canonicalCidr: "192.0.2.10/32",
        usableHostFirst: "192.0.2.10",
        usableHostLast: "192.0.2.10",
        usableHostCount: "1",
      },
    });
  });

  it("calculates IPv6 boundaries and omits IPv4-only semantics", () => {
    const result = calculateCidrSubnet("2001:db8::abcd/64");
    expect(result).toEqual({
      ok: true,
      value: {
        version: 6,
        canonicalCidr: "2001:db8::/64",
        prefixLength: 64,
        networkFirst: "2001:db8::",
        networkLast: "2001:db8::ffff:ffff:ffff:ffff",
        addressCount: "18446744073709551616",
        report: expect.not.stringContaining("Usable host"),
      },
    });
    expect(calculateCidrSubnet("::/0")).toMatchObject({
      ok: true,
      value: {
        canonicalCidr: "::/0",
        networkFirst: "::",
        networkLast: "ffff:ffff:ffff:ffff:ffff:ffff:ffff:ffff",
        addressCount: "340282366920938463463374607431768211456",
      },
    });
    expect(calculateCidrSubnet("2001:db8::1/128")).toMatchObject({
      ok: true,
      value: {
        networkFirst: "2001:db8::1",
        networkLast: "2001:db8::1",
        addressCount: "1",
      },
    });
  });

  it("builds a deterministic English report", () => {
    const result = calculateCidrSubnet("192.0.2.129/24");
    expect(result).toMatchObject({
      ok: true,
      value: {
        report: [
          "CIDR & Subnet Calculation",
          "Canonical CIDR: 192.0.2.0/24",
          "Version: IPv4",
          "Prefix length: /24",
          "Subnet mask: 255.255.255.0",
          "Wildcard mask: 0.0.0.255",
          "Network first: 192.0.2.0",
          "Network last: 192.0.2.255",
          "Address count: 256",
          "Usable host first: 192.0.2.1",
          "Usable host last: 192.0.2.254",
          "Usable host count: 254",
        ].join("\n"),
      },
    });
  });
});

describe("CIDR address membership", () => {
  it("matches IPv4 boundaries, preserves duplicates, and ignores blank lines", () => {
    const result = matchIpAddressesToCidr(
      "192.0.2.0\n\n192.0.2.255\n192.0.2.255\n192.0.3.0",
      "192.0.2.129/24",
    );
    expect(result).toMatchObject({
      ok: true,
      value: {
        canonicalCidr: "192.0.2.0/24",
        totalCount: 4,
        matchCount: 3,
        nonMatchCount: 1,
        items: [
          { line: 1, canonicalAddress: "192.0.2.0", matches: true },
          { line: 3, canonicalAddress: "192.0.2.255", matches: true },
          { line: 4, canonicalAddress: "192.0.2.255", matches: true },
          { line: 5, canonicalAddress: "192.0.3.0", matches: false },
        ],
      },
    });
    expect(result.ok && result.value.report).toContain(
      "Line 5: 192.0.3.0 (IPv4) — NO MATCH",
    );
  });

  it("matches IPv6 and treats another address family as a non-match", () => {
    expect(
      matchIpAddressesToCidr(
        "2001:0DB8::1\n2001:db8:0:1::\n192.0.2.1",
        "2001:db8::abcd/64",
      ),
    ).toMatchObject({
      ok: true,
      value: {
        canonicalCidr: "2001:db8::/64",
        matchCount: 1,
        nonMatchCount: 2,
        items: [
          { canonicalAddress: "2001:db8::1", matches: true },
          { canonicalAddress: "2001:db8:0:1::", matches: false },
          { version: 4, matches: false },
        ],
      },
    });
  });

  it("reports the physical line for malformed input", () => {
    expect(
      matchIpAddressesToCidr("192.0.2.1\n\nexample.com", "192.0.2.0/24"),
    ).toMatchObject({
      ok: false,
      error: {
        code: "INVALID_INPUT",
        path: "addresses.3",
        message: expect.stringContaining("Line 3"),
      },
    });
  });

  it("enforces empty, item-count, and byte limits", () => {
    expect(matchIpAddressesToCidr("\n ", "192.0.2.0/24")).toMatchObject({
      ok: false,
      error: { code: "EMPTY_INPUT", path: "addresses" },
    });
    expect(
      matchIpAddressesToCidr(
        Array.from({ length: maximumIpBatchItems + 1 }, () => "192.0.2.1").join(
          "\n",
        ),
        "192.0.2.0/24",
      ),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "addresses" },
    });
    expect(
      matchIpAddressesToCidr(
        "a".repeat(maximumIpBatchInputBytes + 1),
        "192.0.2.0/24",
      ),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "addresses" },
    });
  });
});

describe("IP network comparison", () => {
  it.each([
    [
      { kind: "cidr" as const, cidr: "192.0.2.129/24" },
      { kind: "cidr" as const, cidr: "192.0.2.0/24" },
      "equal",
    ],
    [
      { kind: "cidr" as const, cidr: "0.0.0.0/0" },
      { kind: "cidr" as const, cidr: "192.0.2.1/32" },
      "contains",
    ],
    [
      { kind: "cidr" as const, cidr: "2001:db8::1/128" },
      { kind: "cidr" as const, cidr: "2001:db8::/64" },
      "contained-by",
    ],
    [
      {
        kind: "range" as const,
        first: "192.0.2.10",
        last: "192.0.2.30",
      },
      {
        kind: "range" as const,
        first: "192.0.2.20",
        last: "192.0.2.40",
      },
      "overlaps",
    ],
    [
      { kind: "cidr" as const, cidr: "192.0.2.0/25" },
      {
        kind: "range" as const,
        first: "192.0.2.128",
        last: "192.0.2.255",
      },
      "disjoint",
    ],
  ])("returns the %s relationship", (left, right, relationship) => {
    expect(compareIpNetworks(left, right)).toMatchObject({
      ok: true,
      value: { relationship },
    });
  });

  it("normalizes CIDRs and ranges in its report", () => {
    const result = compareIpNetworks(
      { kind: "cidr", cidr: "2001:db8::abcd/64" },
      {
        kind: "range",
        first: "2001:0DB8::10",
        last: "2001:db8::20",
      },
    );
    expect(result).toMatchObject({
      ok: true,
      value: {
        version: 6,
        relationship: "contains",
        left: {
          label: "2001:db8::/64",
          addressCount: "18446744073709551616",
        },
        right: {
          label: "2001:db8::10 – 2001:db8::20",
          addressCount: "17",
        },
      },
    });
    expect(result.ok && result.value.report).toContain(
      "Relationship: contains",
    );
  });

  it("never reports partial overlap for two canonical CIDR blocks", () => {
    const cidrs = [
      "192.0.2.0/24",
      "192.0.2.0/25",
      "192.0.2.128/25",
      "192.0.3.0/24",
      "2001:db8::/64",
      "2001:db8::/65",
      "2001:db8:0:1::/64",
    ];

    for (const left of cidrs) {
      for (const right of cidrs) {
        const result = compareIpNetworks(
          { kind: "cidr", cidr: left },
          { kind: "cidr", cidr: right },
        );
        if (!result.ok) continue;
        expect(result.value.relationship).not.toBe("overlaps");
      }
    }
  });

  it("rejects cross-version, mixed, reversed, and malformed operands", () => {
    expect(
      compareIpNetworks(
        { kind: "cidr", cidr: "192.0.2.0/24" },
        { kind: "cidr", cidr: "2001:db8::/64" },
      ),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "comparison" },
    });
    expect(
      compareIpNetworks(
        { kind: "range", first: "192.0.2.1", last: "2001:db8::1" },
        { kind: "cidr", cidr: "192.0.2.0/24" },
      ),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "left" },
    });
    expect(
      compareIpNetworks(
        { kind: "range", first: "192.0.2.2", last: "192.0.2.1" },
        { kind: "cidr", cidr: "192.0.2.0/24" },
      ),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "left" },
    });
    expect(
      compareIpNetworks(
        { kind: "cidr", cidr: "example.com/24" },
        { kind: "cidr", cidr: "192.0.2.0/24" },
      ),
    ).toMatchObject({
      ok: false,
      error: { path: "left" },
    });
  });
});

describe("IP range conversion", () => {
  it("converts single IPv4 and IPv6 addresses to one host CIDR", () => {
    expect(convertIpRangeToCidrs("192.0.2.1", "192.0.2.1")).toMatchObject({
      ok: true,
      value: {
        version: 4,
        addressCount: "1",
        cidrs: ["192.0.2.1/32"],
        cidrCount: 1,
      },
    });
    expect(convertIpRangeToCidrs("2001:db8::1", "2001:db8::1")).toMatchObject({
      ok: true,
      value: {
        version: 6,
        cidrs: ["2001:db8::1/128"],
      },
    });
  });

  it("converts full address spaces and aligned ranges to one block", () => {
    expect(convertIpRangeToCidrs("0.0.0.0", "255.255.255.255")).toMatchObject({
      ok: true,
      value: {
        addressCount: "4294967296",
        cidrs: ["0.0.0.0/0"],
      },
    });
    expect(
      convertIpRangeToCidrs("::", "ffff:ffff:ffff:ffff:ffff:ffff:ffff:ffff"),
    ).toMatchObject({
      ok: true,
      value: {
        addressCount: "340282366920938463463374607431768211456",
        cidrs: ["::/0"],
      },
    });
    expect(convertIpRangeToCidrs("192.0.2.0", "192.0.2.255")).toMatchObject({
      ok: true,
      value: { cidrs: ["192.0.2.0/24"] },
    });
  });

  it("produces the minimal ordered cover for non-aligned boundaries", () => {
    const result = convertIpRangeToCidrs("192.0.2.5", "192.0.2.14");
    expect(result).toEqual({
      ok: true,
      value: {
        mode: "range-to-cidrs",
        version: 4,
        first: "192.0.2.5",
        last: "192.0.2.14",
        addressCount: "10",
        cidrs: [
          "192.0.2.5/32",
          "192.0.2.6/31",
          "192.0.2.8/30",
          "192.0.2.12/31",
          "192.0.2.14/32",
        ],
        cidrCount: 5,
        report: expect.stringContaining("CIDR count: 5"),
      },
    });
  });

  it("keeps every decomposed block within the exact IPv6 range", () => {
    const first = parsed("2001:db8::3");
    const last = parsed("2001:db8::12");
    const result = decomposeIpRangeToCidrs(first, last);
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error(result.error.message);

    let cursor = first.value;
    for (const block of result.value) {
      const size = 1n << BigInt(block.bits - block.prefixLength);
      expect(block.network).toBe(cursor);
      expect(block.network % size).toBe(0n);
      expect(block.network + size - 1n).toBeLessThanOrEqual(last.value);
      cursor += size;
    }
    expect(cursor).toBe(last.value + 1n);
  });

  it("normalizes CIDR host bits and returns exact IPv4 and IPv6 ranges", () => {
    expect(convertCidrToIpRange("192.0.2.129/24")).toEqual({
      ok: true,
      value: {
        mode: "cidr-to-range",
        version: 4,
        canonicalCidr: "192.0.2.0/24",
        first: "192.0.2.0",
        last: "192.0.2.255",
        addressCount: "256",
        report: expect.stringContaining("Mode: CIDR to range"),
      },
    });
    expect(convertCidrToIpRange("2001:0DB8::abcd/64")).toMatchObject({
      ok: true,
      value: {
        canonicalCidr: "2001:db8::/64",
        first: "2001:db8::",
        last: "2001:db8::ffff:ffff:ffff:ffff",
      },
    });
    expect(convertCidrToIpRange("::1/0")).toMatchObject({
      ok: true,
      value: {
        canonicalCidr: "::/0",
        first: "::",
        last: "ffff:ffff:ffff:ffff:ffff:ffff:ffff:ffff",
      },
    });
    expect(convertCidrToIpRange("2001:db8::1/128")).toMatchObject({
      ok: true,
      value: {
        first: "2001:db8::1",
        last: "2001:db8::1",
        addressCount: "1",
      },
    });
  });

  it("rejects empty, mixed-version, reversed, and malformed inputs", () => {
    expect(convertIpRangeToCidrs("", "192.0.2.1")).toMatchObject({
      ok: false,
      error: { code: "EMPTY_INPUT", path: "first" },
    });
    expect(convertIpRangeToCidrs("192.0.2.1", "")).toMatchObject({
      ok: false,
      error: { code: "EMPTY_INPUT", path: "last" },
    });
    expect(convertIpRangeToCidrs("192.0.2.1", "2001:db8::1")).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "range" },
    });
    expect(convertIpRangeToCidrs("192.0.2.2", "192.0.2.1")).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "range" },
    });

    for (const input of [
      "",
      "example.com/24",
      "https://192.0.2.1/24",
      "fe80::1%en0/64",
      "192.0.2.1/024",
      "2001:db8::1/129",
    ]) {
      expect(convertCidrToIpRange(input).ok).toBe(false);
    }
    expect(
      convertIpRangeToCidrs(
        "a".repeat(maximumIpAddressInputBytes + 1),
        "192.0.2.1",
      ),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "first" },
    });
  });

  it("builds deterministic reports for both directions", () => {
    expect(convertIpRangeToCidrs("192.0.2.5", "192.0.2.6")).toMatchObject({
      ok: true,
      value: {
        report: [
          "IP Range Conversion",
          "Mode: Range to CIDRs",
          "Version: IPv4",
          "First address: 192.0.2.5",
          "Last address: 192.0.2.6",
          "Address count: 2",
          "CIDR count: 2",
          "CIDRs:",
          "192.0.2.5/32",
          "192.0.2.6/32",
        ].join("\n"),
      },
    });
    expect(convertCidrToIpRange("192.0.2.1/32")).toMatchObject({
      ok: true,
      value: {
        report: [
          "IP Range Conversion",
          "Mode: CIDR to range",
          "Canonical CIDR: 192.0.2.1/32",
          "Version: IPv4",
          "First address: 192.0.2.1",
          "Last address: 192.0.2.1",
          "Address count: 1",
        ].join("\n"),
      },
    });
  });
});
