export type IpVersion = 4 | 6;

export type IpAddressCategoryCode =
  | "unspecified"
  | "current-network"
  | "private"
  | "shared-address-space"
  | "loopback"
  | "link-local"
  | "protocol-assignment"
  | "documentation"
  | "benchmarking"
  | "multicast"
  | "reserved"
  | "limited-broadcast"
  | "ipv4-mapped"
  | "discard-only"
  | "unique-local"
  | "unclassified-unicast";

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

export interface IpAddressCategory {
  code: IpAddressCategoryCode;
  name: string;
}

export interface IpAddressInspection {
  version: IpVersion;
  canonical: string;
  expanded: string;
  category: IpAddressCategory;
  integer: string;
  hexadecimal: string;
  reverseDns: string;
  report: string;
}

export interface CidrSubnetCalculation {
  version: IpVersion;
  canonicalCidr: string;
  prefixLength: number;
  networkFirst: string;
  networkLast: string;
  addressCount: string;
  subnetMask?: string;
  wildcardMask?: string;
  usableHostFirst?: string;
  usableHostLast?: string;
  usableHostCount?: string;
  report: string;
}
