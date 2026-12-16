import { utf8ByteLength } from "./bytes";
import type { SharedErrorCode, SharedResult } from "./result";

export type IpVersion = 4 | 6;

export interface ParsedIpAddress {
  version: IpVersion;
  bits: 32 | 128;
  value: bigint;
}

export interface ParsedIpCidr {
  address: ParsedIpAddress;
  prefixLength: number;
}

export interface IpAddressRange {
  version: IpVersion;
  bits: 32 | 128;
  prefixLength: number;
  first: bigint;
  last: bigint;
  addressCount: bigint;
}

export const maximumIpAddressInputBytes = 256;
export const maximumIpCidrInputBytes = 256;

function failure(
  code: SharedErrorCode,
  message: string,
  path = "address",
): SharedResult<never> {
  return {
    ok: false,
    error: { code, message, path },
  };
}

function invalid(message: string, path = "address"): SharedResult<never> {
  return failure("INVALID_INPUT", message, path);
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

export function parseIpAddress(input: string): SharedResult<ParsedIpAddress> {
  const source = input.trim();
  if (!source) {
    return failure("EMPTY_INPUT", "Enter an IPv4 or IPv6 address.", "address");
  }
  if (utf8ByteLength(source) > maximumIpAddressInputBytes) {
    return failure(
      "LIMIT_EXCEEDED",
      `IP address input is limited to ${maximumIpAddressInputBytes} bytes.`,
      "address",
    );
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

export function parseIpCidr(input: string): SharedResult<ParsedIpCidr> {
  const source = input.trim();
  if (!source) {
    return failure(
      "EMPTY_INPUT",
      "Enter an IPv4 or IPv6 address with a prefix.",
      "cidr",
    );
  }
  if (utf8ByteLength(source) > maximumIpCidrInputBytes) {
    return failure(
      "LIMIT_EXCEEDED",
      `CIDR input is limited to ${maximumIpCidrInputBytes} bytes.`,
      "cidr",
    );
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

export function createPrefixMask(
  bits: 32 | 128,
  prefixLength: number,
): SharedResult<bigint> {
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
): SharedResult<IpAddressRange> {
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
