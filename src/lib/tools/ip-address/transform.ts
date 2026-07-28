import type { ToolExecutionResult } from "@/lib/tools/types";

import type {
  IpAddressCategory,
  IpAddressCategoryCode,
  IpAddressInspection,
  ParsedIpAddress,
} from "./types";

export const maximumIpAddressInputBytes = 256;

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

function invalid(message: string): ToolExecutionResult<never> {
  return {
    ok: false,
    error: { code: "INVALID_INPUT", message, path: "address" },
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
