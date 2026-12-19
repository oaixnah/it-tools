import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface CidrSubnetCalculatorCopy {
  calculate: string;
  ipv4Sample: string;
  ipv6Sample: string;
  clear: string;
  cidr: string;
  placeholder: string;
  notice: string;
  results: string;
  empty: string;
  canonicalCidr: string;
  version: string;
  prefixLength: string;
  subnetMask: string;
  wildcardMask: string;
  networkFirst: string;
  networkLast: string;
  addressCount: string;
  usableHostFirst: string;
  usableHostLast: string;
  usableHostCount: string;
  copyValue: string;
  copyReport: string;
  downloadReport: string;
  downloaded: string;
}

export interface CidrSubnetCalculatorErrorCopy {
  emptyInput: string;
  tooLarge: string;
  invalid: string;
}

type CidrSubnetCalculatorCopyBundle = {
  ui: CidrSubnetCalculatorCopy;
  errors: CidrSubnetCalculatorErrorCopy;
};

const zh: CidrSubnetCalculatorCopyBundle = {
  ui: {
    calculate: "计算",
    ipv4Sample: "IPv4 示例",
    ipv6Sample: "IPv6 示例",
    clear: "清空",
    cidr: "CIDR 网段",
    placeholder: "例如 192.0.2.129/24",
    notice:
      "CIDR 仅在当前浏览器中计算。IPv4 /31 的两个地址与 /32 的单个地址均按可用主机处理；IPv6 不使用广播或 IPv4 式可用主机语义。",
    results: "子网结果",
    empty: "输入一个带前缀长度的 IPv4 或 IPv6 CIDR 网段并运行计算。",
    canonicalCidr: "规范 CIDR",
    version: "版本",
    prefixLength: "前缀长度",
    subnetMask: "子网掩码",
    wildcardMask: "通配符掩码",
    networkFirst: "网络首地址",
    networkLast: "网络尾地址",
    addressCount: "地址总数",
    usableHostFirst: "可用主机首地址",
    usableHostLast: "可用主机尾地址",
    usableHostCount: "可用主机数",
    copyValue: "复制值",
    copyReport: "复制完整报告",
    downloadReport: "下载完整报告",
    downloaded: "已开始下载",
  },
  errors: {
    emptyInput: "请输入带前缀长度的 IPv4 或 IPv6 CIDR。",
    tooLarge: "CIDR 输入不能超过 {maximum} 字节。",
    invalid:
      "CIDR 无效；请使用规范地址和十进制前缀，且不要包含空格、zone ID、URL 或主机名。",
  },
};

const en: CidrSubnetCalculatorCopyBundle = {
  ui: {
    calculate: "Calculate",
    ipv4Sample: "IPv4 sample",
    ipv6Sample: "IPv6 sample",
    clear: "Clear",
    cidr: "CIDR network",
    placeholder: "For example, 192.0.2.129/24",
    notice:
      "CIDR is calculated only in this browser. Both addresses in IPv4 /31 and the single /32 address are treated as usable; IPv6 has no broadcast or IPv4-style usable-host semantics.",
    results: "Subnet results",
    empty: "Enter one IPv4 or IPv6 CIDR with a prefix length, then calculate.",
    canonicalCidr: "Canonical CIDR",
    version: "Version",
    prefixLength: "Prefix length",
    subnetMask: "Subnet mask",
    wildcardMask: "Wildcard mask",
    networkFirst: "Network first",
    networkLast: "Network last",
    addressCount: "Address count",
    usableHostFirst: "Usable host first",
    usableHostLast: "Usable host last",
    usableHostCount: "Usable host count",
    copyValue: "Copy value",
    copyReport: "Copy full report",
    downloadReport: "Download full report",
    downloaded: "Download started",
  },
  errors: {
    emptyInput: "Enter an IPv4 or IPv6 CIDR with a prefix length.",
    tooLarge: "CIDR input is limited to {maximum} bytes.",
    invalid:
      "Invalid CIDR; use a canonical address and decimal prefix without whitespace, zone IDs, URLs, or hostnames.",
  },
};

export const cidrSubnetCalculatorCopyBundle: LocalizedCopy<CidrSubnetCalculatorCopyBundle> =
  {
    zh,
    en,
  };

export function cidrSubnetCalculatorCopyFor(
  locale: Locale,
): CidrSubnetCalculatorCopy {
  return localizedCopy(locale, cidrSubnetCalculatorCopyBundle).ui;
}

export function cidrSubnetCalculatorErrorCopyFor(
  locale: Locale,
): CidrSubnetCalculatorErrorCopy {
  return localizedCopy(locale, cidrSubnetCalculatorCopyBundle).errors;
}
