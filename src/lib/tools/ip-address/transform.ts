import type { ToolExecutionResult } from "@/lib/tools/types";

import type {
  CanonicalIpCidrBlock,
  CidrToIpRangeConversion,
  CidrSubnetCalculation,
  IpCidrMembershipResult,
  IpAddressRange,
  IpAddressCategory,
  IpAddressCategoryCode,
  IpAddressInspection,
  IpRangeToCidrsConversion,
  IpNetworkComparisonResult,
  IpNetworkOperandInput,
  NormalizedIpNetworkOperand,
  ParsedIpAddress,
  ParsedIpCidr,
} from "./types";

export const maximumIpAddressInputBytes = 256;
export const maximumIpCidrInputBytes = 256;
export const maximumIpBatchInputBytes = 256 * 1024;
export const maximumIpBatchItems = 1_000;

const categoryNames: Record<IpAddressCategoryCode, string> = {
  unspecified: "Unspecified",
  "current-network": "Current network",
  private: "Private-use",
  "shared-address-space": "Shared address space",
  loopback: "Loopback",
  "link-local": "Link-local",
  "protocol-assignment": "Protocol assignment",
  documentation: "Documentation",
  benchmarking: "Benchmarking",
  multicast: "Multicast",
  reserved: "Reserved",
  "limited-broadcast": "Limited broadcast",
  "ipv4-mapped": "IPv4-mapped IPv6",
  "discard-only": "Discard-only",
  "unique-local": "Unique-local",
  "unclassified-unicast": "Unclassified unicast",
};

function invalid(
  message: string,
  path = "address",
): ToolExecutionResult<never> {
  return {
    ok: false,
    error: { code: "INVALID_INPUT", message, path },
  };
}

function parseIpv4Value(input: string): bigint | null {
  const parts = input.split(".");
  if (parts.length !== 4) return null;

  let value = 0n;
  for (const part of parts) {
    if (!/^(?:0|[1-9]\d{0,2})$/u.test(part)) return null;
    const byte = Number(part);
    if (byte > 255) return null;
    value = (value << 8n) | BigInt(byte);
  }
  return value;
}

function parseIpv6Groups(input: string): number[] | null {
  let source = input;
  const lastColon = source.lastIndexOf(":");
  const possibleIpv4 = lastColon >= 0 ? source.slice(lastColon + 1) : "";
  if (possibleIpv4.includes(".")) {
    const ipv4 = parseIpv4Value(possibleIpv4);
    if (ipv4 === null) return null;
    const high = Number((ipv4 >> 16n) & 0xffffn).toString(16);
    const low = Number(ipv4 & 0xffffn).toString(16);
    source = `${source.slice(0, lastColon + 1)}${high}:${low}`;
  } else if (source.includes(".")) {
    return null;
  }

  const compressionAt = source.indexOf("::");
  if (compressionAt !== -1 && source.indexOf("::", compressionAt + 2) !== -1) {
    return null;
  }

  const parseSide = (side: string) => {
    if (!side) return [];
    const groups = side.split(":");
    if (groups.some((group) => !/^[0-9a-f]{1,4}$/iu.test(group))) {
      return null;
    }
    return groups.map((group) => Number.parseInt(group, 16));
  };

  if (compressionAt === -1) {
    const groups = parseSide(source);
    return groups?.length === 8 ? groups : null;
  }

  const left = parseSide(source.slice(0, compressionAt));
  const right = parseSide(source.slice(compressionAt + 2));
  if (!left || !right || left.length + right.length >= 8) return null;
  return [
    ...left,
    ...Array<number>(8 - left.length - right.length).fill(0),
    ...right,
  ];
}

export function parseIpAddress(
  input: string,
): ToolExecutionResult<ParsedIpAddress> {
  const source = input.trim();
  if (!source) {
    return {
      ok: false,
      error: {
        code: "EMPTY_INPUT",
        message: "Enter an IPv4 or IPv6 address.",
        path: "address",
      },
    };
  }
  if (
    new TextEncoder().encode(source).byteLength > maximumIpAddressInputBytes
  ) {
    return {
      ok: false,
      error: {
        code: "LIMIT_EXCEEDED",
        message: `IP address input is limited to ${maximumIpAddressInputBytes} bytes.`,
        path: "address",
      },
    };
  }
  if (/\s|[/[%\]]/u.test(source)) {
    return invalid(
      "Enter one address without a prefix, zone ID, or URL syntax.",
    );
  }

  const ipv4 = parseIpv4Value(source);
  if (ipv4 !== null)
    return { ok: true, value: { version: 4, bits: 32, value: ipv4 } };
  if (!source.includes(":")) return invalid("Invalid IPv4 or IPv6 address.");

  const groups = parseIpv6Groups(source);
  if (!groups) return invalid("Invalid IPv6 address.");
  const value = groups.reduce(
    (current, group) => (current << 16n) | BigInt(group),
    0n,
  );
  return { ok: true, value: { version: 6, bits: 128, value } };
}

export function parseIpCidr(input: string): ToolExecutionResult<ParsedIpCidr> {
  const source = input.trim();
  if (!source) {
    return {
      ok: false,
      error: {
        code: "EMPTY_INPUT",
        message: "Enter an IPv4 or IPv6 address with a prefix.",
        path: "cidr",
      },
    };
  }
  if (new TextEncoder().encode(source).byteLength > maximumIpCidrInputBytes) {
    return {
      ok: false,
      error: {
        code: "LIMIT_EXCEEDED",
        message: `CIDR input is limited to ${maximumIpCidrInputBytes} bytes.`,
        path: "cidr",
      },
    };
  }
  if (/\s/u.test(source)) {
    return invalid("Enter CIDR notation without internal whitespace.", "cidr");
  }

  const parts = source.split("/");
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return invalid("Enter one address and prefix in CIDR notation.", "cidr");
  }

  const address = parseIpAddress(parts[0]);
  if (!address.ok) return address;
  if (!/^(?:0|[1-9]\d{0,2})$/u.test(parts[1])) {
    return invalid("Enter a canonical decimal prefix length.", "cidr");
  }

  const prefixLength = Number(parts[1]);
  if (prefixLength > address.value.bits) {
    return invalid(
      `IPv${address.value.version} prefixes must be between 0 and ${address.value.bits}.`,
      "cidr",
    );
  }
  return { ok: true, value: { address: address.value, prefixLength } };
}

function ipv4Octets(value: bigint): number[] {
  return [24n, 16n, 8n, 0n].map((shift) => Number((value >> shift) & 0xffn));
}

function ipv6Groups(value: bigint): number[] {
  return Array.from({ length: 8 }, (_, index) =>
    Number((value >> BigInt((7 - index) * 16)) & 0xffffn),
  );
}

export function formatIpAddress(address: ParsedIpAddress): string {
  if (address.version === 4) return ipv4Octets(address.value).join(".");

  const groups = ipv6Groups(address.value);
  let bestStart = -1;
  let bestLength = 0;
  for (let index = 0; index < groups.length;) {
    if (groups[index] !== 0) {
      index += 1;
      continue;
    }
    let end = index;
    while (end < groups.length && groups[end] === 0) end += 1;
    const length = end - index;
    if (length >= 2 && length > bestLength) {
      bestStart = index;
      bestLength = length;
    }
    index = end;
  }

  const text = groups.map((group) => group.toString(16));
  if (bestStart === -1) return text.join(":");
  const before = text.slice(0, bestStart).join(":");
  const after = text.slice(bestStart + bestLength).join(":");
  if (!before && !after) return "::";
  if (!before) return `::${after}`;
  if (!after) return `${before}::`;
  return `${before}::${after}`;
}

export function expandIpAddress(address: ParsedIpAddress): string {
  if (address.version === 4) return formatIpAddress(address);
  return ipv6Groups(address.value)
    .map((group) => group.toString(16).padStart(4, "0"))
    .join(":");
}

export function createPrefixMask(
  bits: 32 | 128,
  prefixLength: number,
): ToolExecutionResult<bigint> {
  if (
    !Number.isInteger(prefixLength) ||
    prefixLength < 0 ||
    prefixLength > bits
  ) {
    return invalid(
      `Prefix length must be between 0 and ${bits}.`,
      "prefixLength",
    );
  }
  const hostBits = BigInt(bits - prefixLength);
  const allBits = (1n << BigInt(bits)) - 1n;
  const hostMask = hostBits === 0n ? 0n : (1n << hostBits) - 1n;
  return { ok: true, value: allBits ^ hostMask };
}

export function calculateIpRange(
  address: ParsedIpAddress,
  prefixLength: number,
): ToolExecutionResult<IpAddressRange> {
  const mask = createPrefixMask(address.bits, prefixLength);
  if (!mask.ok) return mask;
  const allBits = (1n << BigInt(address.bits)) - 1n;
  const first = address.value & mask.value;
  const last = first | (allBits ^ mask.value);
  return {
    ok: true,
    value: {
      version: address.version,
      bits: address.bits,
      prefixLength,
      first,
      last,
      addressCount: last - first + 1n,
    },
  };
}

function inPrefix(
  value: bigint,
  bits: number,
  prefixValue: bigint,
  prefixLength: number,
) {
  const shift = BigInt(bits - prefixLength);
  return value >> shift === prefixValue >> shift;
}

function category(code: IpAddressCategoryCode): IpAddressCategory {
  return { code, name: categoryNames[code] };
}

export function classifyIpAddress(address: ParsedIpAddress): IpAddressCategory {
  const { value } = address;
  if (address.version === 4) {
    if (value === 0n) return category("unspecified");
    if (value === 0xffffffffn) return category("limited-broadcast");
    if (inPrefix(value, 32, 0x00000000n, 8)) return category("current-network");
    if (
      inPrefix(value, 32, 0x0a000000n, 8) ||
      inPrefix(value, 32, 0xac100000n, 12) ||
      inPrefix(value, 32, 0xc0a80000n, 16)
    )
      return category("private");
    if (inPrefix(value, 32, 0x64400000n, 10))
      return category("shared-address-space");
    if (inPrefix(value, 32, 0x7f000000n, 8)) return category("loopback");
    if (inPrefix(value, 32, 0xa9fe0000n, 16)) return category("link-local");
    if (inPrefix(value, 32, 0xc0000000n, 24))
      return category("protocol-assignment");
    if (
      inPrefix(value, 32, 0xc0000200n, 24) ||
      inPrefix(value, 32, 0xc6336400n, 24) ||
      inPrefix(value, 32, 0xcb007100n, 24)
    )
      return category("documentation");
    if (inPrefix(value, 32, 0xc6120000n, 15)) return category("benchmarking");
    if (inPrefix(value, 32, 0xe0000000n, 4)) return category("multicast");
    if (inPrefix(value, 32, 0xf0000000n, 4)) return category("reserved");
    return category("unclassified-unicast");
  }

  if (value === 0n) return category("unspecified");
  if (value === 1n) return category("loopback");
  if (inPrefix(value, 128, 0xffff00000000n, 96)) return category("ipv4-mapped");
  if (inPrefix(value, 128, 0x01000000000000000000000000000000n, 64))
    return category("discard-only");
  if (inPrefix(value, 128, 0x20010db8000000000000000000000000n, 32))
    return category("documentation");
  if (inPrefix(value, 128, 0x20010002000000000000000000000000n, 48))
    return category("benchmarking");
  if (inPrefix(value, 128, 0xfc000000000000000000000000000000n, 7))
    return category("unique-local");
  if (inPrefix(value, 128, 0xfe800000000000000000000000000000n, 10))
    return category("link-local");
  if (inPrefix(value, 128, 0xff000000000000000000000000000000n, 8))
    return category("multicast");
  return category("unclassified-unicast");
}

export function ipAddressToInteger(address: ParsedIpAddress): string {
  return address.value.toString(10);
}

export function ipAddressToHexadecimal(address: ParsedIpAddress): string {
  return `0x${address.value.toString(16).padStart(address.bits / 4, "0")}`;
}

export function ipAddressToReverseDns(address: ParsedIpAddress): string {
  if (address.version === 4) {
    return `${ipv4Octets(address.value).reverse().join(".")}.in-addr.arpa`;
  }
  return `${address.value
    .toString(16)
    .padStart(32, "0")
    .split("")
    .reverse()
    .join(".")}.ip6.arpa`;
}

function buildReport(inspection: Omit<IpAddressInspection, "report">): string {
  return [
    "IP Address Inspection",
    `Canonical: ${inspection.canonical}`,
    `Expanded: ${inspection.expanded}`,
    `Version: IPv${inspection.version}`,
    `Category: ${inspection.category.name}`,
    `Integer: ${inspection.integer}`,
    `Hexadecimal: ${inspection.hexadecimal}`,
    `Reverse DNS: ${inspection.reverseDns}`,
  ].join("\n");
}

export function inspectIpAddress(
  input: string,
): ToolExecutionResult<IpAddressInspection> {
  const parsed = parseIpAddress(input);
  if (!parsed.ok) return parsed;
  const inspection = {
    version: parsed.value.version,
    canonical: formatIpAddress(parsed.value),
    expanded: expandIpAddress(parsed.value),
    category: classifyIpAddress(parsed.value),
    integer: ipAddressToInteger(parsed.value),
    hexadecimal: ipAddressToHexadecimal(parsed.value),
    reverseDns: ipAddressToReverseDns(parsed.value),
  };
  return {
    ok: true,
    value: { ...inspection, report: buildReport(inspection) },
  };
}

function addressFromValue(
  version: ParsedIpAddress["version"],
  bits: ParsedIpAddress["bits"],
  value: bigint,
): ParsedIpAddress {
  return { version, bits, value };
}

function floorLog2(value: bigint): number {
  return value.toString(2).length - 1;
}

function trailingZeroBits(value: bigint, bits: 32 | 128): number {
  if (value === 0n) return bits;
  let count = 0;
  let current = value;
  while ((current & 1n) === 0n) {
    count += 1;
    current >>= 1n;
  }
  return count;
}

export function decomposeIpRangeToCidrs(
  first: ParsedIpAddress,
  last: ParsedIpAddress,
): ToolExecutionResult<CanonicalIpCidrBlock[]> {
  if (first.version !== last.version || first.bits !== last.bits) {
    return invalid(
      "The first and last addresses must use the same IP version.",
      "range",
    );
  }
  if (first.value > last.value) {
    return invalid(
      "The first address must not be greater than the last address.",
      "range",
    );
  }

  const blocks: CanonicalIpCidrBlock[] = [];
  let current = first.value;
  while (current <= last.value) {
    const remaining = last.value - current + 1n;
    const hostBits = Math.min(
      trailingZeroBits(current, first.bits),
      floorLog2(remaining),
    );
    blocks.push({
      version: first.version,
      bits: first.bits,
      network: current,
      prefixLength: first.bits - hostBits,
    });
    current += 1n << BigInt(hostBits);
  }
  return { ok: true, value: blocks };
}

function formatCidrBlock(block: CanonicalIpCidrBlock): string {
  return `${formatIpAddress({
    version: block.version,
    bits: block.bits,
    value: block.network,
  })}/${block.prefixLength}`;
}

function buildRangeToCidrsReport(
  conversion: Omit<IpRangeToCidrsConversion, "report">,
): string {
  return [
    "IP Range Conversion",
    "Mode: Range to CIDRs",
    `Version: IPv${conversion.version}`,
    `First address: ${conversion.first}`,
    `Last address: ${conversion.last}`,
    `Address count: ${conversion.addressCount}`,
    `CIDR count: ${conversion.cidrCount}`,
    "CIDRs:",
    ...conversion.cidrs,
  ].join("\n");
}

function buildCidrToRangeReport(
  conversion: Omit<CidrToIpRangeConversion, "report">,
): string {
  return [
    "IP Range Conversion",
    "Mode: CIDR to range",
    `Canonical CIDR: ${conversion.canonicalCidr}`,
    `Version: IPv${conversion.version}`,
    `First address: ${conversion.first}`,
    `Last address: ${conversion.last}`,
    `Address count: ${conversion.addressCount}`,
  ].join("\n");
}

export function convertIpRangeToCidrs(
  firstInput: string,
  lastInput: string,
): ToolExecutionResult<IpRangeToCidrsConversion> {
  const first = parseIpAddress(firstInput);
  if (!first.ok) {
    return {
      ok: false,
      error: { ...first.error, path: "first" },
    };
  }
  const last = parseIpAddress(lastInput);
  if (!last.ok) {
    return {
      ok: false,
      error: { ...last.error, path: "last" },
    };
  }
  const blocks = decomposeIpRangeToCidrs(first.value, last.value);
  if (!blocks.ok) return blocks;

  const conversion: Omit<IpRangeToCidrsConversion, "report"> = {
    mode: "range-to-cidrs",
    version: first.value.version,
    first: formatIpAddress(first.value),
    last: formatIpAddress(last.value),
    addressCount: (last.value.value - first.value.value + 1n).toString(),
    cidrs: blocks.value.map(formatCidrBlock),
    cidrCount: blocks.value.length,
  };
  return {
    ok: true,
    value: { ...conversion, report: buildRangeToCidrsReport(conversion) },
  };
}

export function convertCidrToIpRange(
  input: string,
): ToolExecutionResult<CidrToIpRangeConversion> {
  const parsed = parseIpCidr(input);
  if (!parsed.ok) return parsed;
  const range = calculateIpRange(
    parsed.value.address,
    parsed.value.prefixLength,
  );
  if (!range.ok) return range;

  const firstAddress = addressFromValue(
    range.value.version,
    range.value.bits,
    range.value.first,
  );
  const lastAddress = addressFromValue(
    range.value.version,
    range.value.bits,
    range.value.last,
  );
  const conversion: Omit<CidrToIpRangeConversion, "report"> = {
    mode: "cidr-to-range",
    version: range.value.version,
    canonicalCidr: `${formatIpAddress(firstAddress)}/${range.value.prefixLength}`,
    first: formatIpAddress(firstAddress),
    last: formatIpAddress(lastAddress),
    addressCount: range.value.addressCount.toString(),
  };
  return {
    ok: true,
    value: { ...conversion, report: buildCidrToRangeReport(conversion) },
  };
}

function buildMembershipReport(
  result: Omit<IpCidrMembershipResult, "report">,
): string {
  return [
    "CIDR Address Membership",
    `Target CIDR: ${result.canonicalCidr}`,
    `Version: IPv${result.version}`,
    `Network first: ${result.networkFirst}`,
    `Network last: ${result.networkLast}`,
    `Total addresses: ${result.totalCount}`,
    `Matches: ${result.matchCount}`,
    `Non-matches: ${result.nonMatchCount}`,
    "Addresses:",
    ...result.items.map(
      (item) =>
        `Line ${item.line}: ${item.canonicalAddress} (IPv${item.version}) — ${
          item.matches ? "MATCH" : "NO MATCH"
        }`,
    ),
  ].join("\n");
}

export function matchIpAddressesToCidr(
  addressesInput: string,
  cidrInput: string,
): ToolExecutionResult<IpCidrMembershipResult> {
  if (
    new TextEncoder().encode(addressesInput).byteLength >
    maximumIpBatchInputBytes
  ) {
    return {
      ok: false,
      error: {
        code: "LIMIT_EXCEEDED",
        message: `Address list input is limited to ${maximumIpBatchInputBytes} bytes.`,
        path: "addresses",
      },
    };
  }

  const lines = addressesInput.split(/\r?\n/u);
  const entries = lines
    .map((input, index) => ({ input: input.trim(), line: index + 1 }))
    .filter((entry) => entry.input.length > 0);
  if (entries.length === 0) {
    return {
      ok: false,
      error: {
        code: "EMPTY_INPUT",
        message: "Enter at least one IPv4 or IPv6 address.",
        path: "addresses",
      },
    };
  }
  if (entries.length > maximumIpBatchItems) {
    return {
      ok: false,
      error: {
        code: "LIMIT_EXCEEDED",
        message: `Address list input is limited to ${maximumIpBatchItems} non-empty lines.`,
        path: "addresses",
      },
    };
  }

  const cidr = parseIpCidr(cidrInput);
  if (!cidr.ok) return cidr;
  const range = calculateIpRange(cidr.value.address, cidr.value.prefixLength);
  if (!range.ok) return range;
  const firstAddress = addressFromValue(
    range.value.version,
    range.value.bits,
    range.value.first,
  );
  const lastAddress = addressFromValue(
    range.value.version,
    range.value.bits,
    range.value.last,
  );

  const items = [];
  for (const entry of entries) {
    const parsed = parseIpAddress(entry.input);
    if (!parsed.ok) {
      return {
        ok: false,
        error: {
          ...parsed.error,
          message: `Line ${entry.line}: ${parsed.error.message}`,
          path: `addresses.${entry.line}`,
        },
      };
    }
    items.push({
      line: entry.line,
      input: entry.input,
      canonicalAddress: formatIpAddress(parsed.value),
      version: parsed.value.version,
      matches:
        parsed.value.version === range.value.version &&
        parsed.value.value >= range.value.first &&
        parsed.value.value <= range.value.last,
    });
  }

  const matchCount = items.filter((item) => item.matches).length;
  const result: Omit<IpCidrMembershipResult, "report"> = {
    mode: "address-membership",
    canonicalCidr: `${formatIpAddress(firstAddress)}/${range.value.prefixLength}`,
    version: range.value.version,
    networkFirst: formatIpAddress(firstAddress),
    networkLast: formatIpAddress(lastAddress),
    totalCount: items.length,
    matchCount,
    nonMatchCount: items.length - matchCount,
    items,
  };
  return {
    ok: true,
    value: { ...result, report: buildMembershipReport(result) },
  };
}

interface ComparableIpNetwork {
  normalized: NormalizedIpNetworkOperand;
  first: bigint;
  last: bigint;
}

function normalizeIpNetworkOperand(
  input: IpNetworkOperandInput,
  path: "left" | "right",
): ToolExecutionResult<ComparableIpNetwork> {
  if (input.kind === "cidr") {
    const parsed = parseIpCidr(input.cidr);
    if (!parsed.ok) {
      return {
        ok: false,
        error: { ...parsed.error, path },
      };
    }
    const range = calculateIpRange(
      parsed.value.address,
      parsed.value.prefixLength,
    );
    if (!range.ok) return range;
    const first = addressFromValue(
      range.value.version,
      range.value.bits,
      range.value.first,
    );
    const last = addressFromValue(
      range.value.version,
      range.value.bits,
      range.value.last,
    );
    const label = `${formatIpAddress(first)}/${range.value.prefixLength}`;
    return {
      ok: true,
      value: {
        first: range.value.first,
        last: range.value.last,
        normalized: {
          kind: "cidr",
          version: range.value.version,
          label,
          first: formatIpAddress(first),
          last: formatIpAddress(last),
          addressCount: range.value.addressCount.toString(),
        },
      },
    };
  }

  const first = parseIpAddress(input.first);
  if (!first.ok) {
    return {
      ok: false,
      error: { ...first.error, path: `${path}.first` },
    };
  }
  const last = parseIpAddress(input.last);
  if (!last.ok) {
    return {
      ok: false,
      error: { ...last.error, path: `${path}.last` },
    };
  }
  if (first.value.version !== last.value.version) {
    return invalid("Range endpoints must use the same IP version.", path);
  }
  if (first.value.value > last.value.value) {
    return invalid(
      "The first address must not be greater than the last address.",
      path,
    );
  }
  const normalizedFirst = formatIpAddress(first.value);
  const normalizedLast = formatIpAddress(last.value);
  return {
    ok: true,
    value: {
      first: first.value.value,
      last: last.value.value,
      normalized: {
        kind: "range",
        version: first.value.version,
        label: `${normalizedFirst} – ${normalizedLast}`,
        first: normalizedFirst,
        last: normalizedLast,
        addressCount: (last.value.value - first.value.value + 1n).toString(),
      },
    },
  };
}

function buildNetworkComparisonReport(
  result: Omit<IpNetworkComparisonResult, "report">,
): string {
  return [
    "IP Network Comparison",
    `Version: IPv${result.version}`,
    `Relationship: ${result.relationship}`,
    `Left: ${result.left.label}`,
    `Left first: ${result.left.first}`,
    `Left last: ${result.left.last}`,
    `Left address count: ${result.left.addressCount}`,
    `Right: ${result.right.label}`,
    `Right first: ${result.right.first}`,
    `Right last: ${result.right.last}`,
    `Right address count: ${result.right.addressCount}`,
  ].join("\n");
}

export function compareIpNetworks(
  leftInput: IpNetworkOperandInput,
  rightInput: IpNetworkOperandInput,
): ToolExecutionResult<IpNetworkComparisonResult> {
  const left = normalizeIpNetworkOperand(leftInput, "left");
  if (!left.ok) return left;
  const right = normalizeIpNetworkOperand(rightInput, "right");
  if (!right.ok) return right;
  if (left.value.normalized.version !== right.value.normalized.version) {
    return invalid("Networks must use the same IP version.", "comparison");
  }

  const relationship =
    left.value.first === right.value.first &&
    left.value.last === right.value.last
      ? "equal"
      : left.value.first <= right.value.first &&
          left.value.last >= right.value.last
        ? "contains"
        : right.value.first <= left.value.first &&
            right.value.last >= left.value.last
          ? "contained-by"
          : left.value.first <= right.value.last &&
              right.value.first <= left.value.last
            ? "overlaps"
            : "disjoint";
  const result: Omit<IpNetworkComparisonResult, "report"> = {
    mode: "network-comparison",
    version: left.value.normalized.version,
    relationship,
    left: left.value.normalized,
    right: right.value.normalized,
  };
  return {
    ok: true,
    value: { ...result, report: buildNetworkComparisonReport(result) },
  };
}

function buildCidrReport(
  calculation: Omit<CidrSubnetCalculation, "report">,
): string {
  const lines = [
    "CIDR & Subnet Calculation",
    `Canonical CIDR: ${calculation.canonicalCidr}`,
    `Version: IPv${calculation.version}`,
    `Prefix length: /${calculation.prefixLength}`,
  ];
  if (calculation.subnetMask) {
    lines.push(`Subnet mask: ${calculation.subnetMask}`);
  }
  if (calculation.wildcardMask) {
    lines.push(`Wildcard mask: ${calculation.wildcardMask}`);
  }
  lines.push(
    `Network first: ${calculation.networkFirst}`,
    `Network last: ${calculation.networkLast}`,
    `Address count: ${calculation.addressCount}`,
  );
  if (calculation.usableHostFirst) {
    lines.push(`Usable host first: ${calculation.usableHostFirst}`);
  }
  if (calculation.usableHostLast) {
    lines.push(`Usable host last: ${calculation.usableHostLast}`);
  }
  if (calculation.usableHostCount) {
    lines.push(`Usable host count: ${calculation.usableHostCount}`);
  }
  return lines.join("\n");
}

export function calculateCidrSubnet(
  input: string,
): ToolExecutionResult<CidrSubnetCalculation> {
  const parsed = parseIpCidr(input);
  if (!parsed.ok) return parsed;
  const range = calculateIpRange(
    parsed.value.address,
    parsed.value.prefixLength,
  );
  if (!range.ok) return range;

  const firstAddress = addressFromValue(
    range.value.version,
    range.value.bits,
    range.value.first,
  );
  const lastAddress = addressFromValue(
    range.value.version,
    range.value.bits,
    range.value.last,
  );
  const calculation: Omit<CidrSubnetCalculation, "report"> = {
    version: range.value.version,
    canonicalCidr: `${formatIpAddress(firstAddress)}/${range.value.prefixLength}`,
    prefixLength: range.value.prefixLength,
    networkFirst: formatIpAddress(firstAddress),
    networkLast: formatIpAddress(lastAddress),
    addressCount: range.value.addressCount.toString(),
  };

  if (range.value.version === 4) {
    const mask = createPrefixMask(32, range.value.prefixLength);
    if (!mask.ok) return mask;
    const allBits = (1n << 32n) - 1n;
    calculation.subnetMask = formatIpAddress({
      version: 4,
      bits: 32,
      value: mask.value,
    });
    calculation.wildcardMask = formatIpAddress({
      version: 4,
      bits: 32,
      value: allBits ^ mask.value,
    });

    const excludesNetworkAndBroadcast = range.value.prefixLength <= 30;
    const usableFirst = excludesNetworkAndBroadcast
      ? range.value.first + 1n
      : range.value.first;
    const usableLast = excludesNetworkAndBroadcast
      ? range.value.last - 1n
      : range.value.last;
    calculation.usableHostFirst = formatIpAddress({
      version: 4,
      bits: 32,
      value: usableFirst,
    });
    calculation.usableHostLast = formatIpAddress({
      version: 4,
      bits: 32,
      value: usableLast,
    });
    calculation.usableHostCount = (usableLast - usableFirst + 1n).toString();
  }

  return {
    ok: true,
    value: { ...calculation, report: buildCidrReport(calculation) },
  };
}
