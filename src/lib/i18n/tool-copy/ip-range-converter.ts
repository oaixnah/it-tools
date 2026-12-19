import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface IpRangeConverterCopy {
  rangeMode: string;
  cidrMode: string;
  modeLabel: string;
  convert: string;
  ipv4Sample: string;
  ipv6Sample: string;
  clear: string;
  first: string;
  last: string;
  cidr: string;
  firstPlaceholder: string;
  lastPlaceholder: string;
  cidrPlaceholder: string;
  notice: string;
  results: string;
  emptyRange: string;
  emptyCidr: string;
  version: string;
  canonicalCidr: string;
  normalizedFirst: string;
  normalizedLast: string;
  addressCount: string;
  cidrCount: string;
  cidrList: string;
  copyValue: string;
  copyReport: string;
  downloadReport: string;
  downloaded: string;
}

export interface IpRangeConverterErrorCopy {
  emptyInput: string;
  tooLarge: string;
  mixed: string;
  reversed: string;
  invalid: string;
}

type IpRangeConverterCopyBundle = {
  ui: IpRangeConverterCopy;
  errors: IpRangeConverterErrorCopy;
};

const zh: IpRangeConverterCopyBundle = {
  ui: {
    rangeMode: "地址范围 → CIDR",
    cidrMode: "CIDR → 地址范围",
    modeLabel: "转换模式",
    convert: "转换",
    ipv4Sample: "IPv4 示例",
    ipv6Sample: "IPv6 示例",
    clear: "清空",
    first: "起始地址",
    last: "结束地址",
    cidr: "CIDR 网段",
    firstPlaceholder: "例如 192.0.2.5",
    lastPlaceholder: "例如 192.0.2.14",
    cidrPlaceholder: "例如 192.0.2.129/24",
    notice:
      "所有地址都只在当前浏览器中使用 BigInt 计算。范围端点必须采用相同 IP 版本并按升序排列。",
    results: "转换结果",
    emptyRange:
      "输入同版本、升序的 IPv4 或 IPv6 起止地址，以生成最小 CIDR 集。",
    emptyCidr: "输入一个 IPv4 或 IPv6 CIDR，以计算其规范网段和精确地址范围。",
    version: "版本",
    canonicalCidr: "规范 CIDR",
    normalizedFirst: "规范起始地址",
    normalizedLast: "规范结束地址",
    addressCount: "地址总数",
    cidrCount: "CIDR 块数量",
    cidrList: "最小 CIDR 集",
    copyValue: "复制值",
    copyReport: "复制完整报告",
    downloadReport: "下载完整报告",
    downloaded: "已开始下载",
  },
  errors: {
    emptyInput: "请填写当前模式的全部输入。",
    tooLarge:
      "地址不能超过 {maximumAddress} 字节，CIDR 不能超过 {maximumCidr} 字节。",
    mixed: "起止地址必须使用相同的 IP 版本。",
    reversed: "起始地址不能大于结束地址。",
    invalid:
      "输入无效；请使用严格 IPv4、IPv6 或 CIDR，不要包含主机名、URL、zone ID 或内部空格。",
  },
};

const en: IpRangeConverterCopyBundle = {
  ui: {
    rangeMode: "Address range → CIDRs",
    cidrMode: "CIDR → address range",
    modeLabel: "Conversion mode",
    convert: "Convert",
    ipv4Sample: "IPv4 sample",
    ipv6Sample: "IPv6 sample",
    clear: "Clear",
    first: "First address",
    last: "Last address",
    cidr: "CIDR network",
    firstPlaceholder: "For example, 192.0.2.5",
    lastPlaceholder: "For example, 192.0.2.14",
    cidrPlaceholder: "For example, 192.0.2.129/24",
    notice:
      "All addresses are calculated with BigInt only in this browser. Range endpoints must use the same IP version and be in ascending order.",
    results: "Conversion result",
    emptyRange:
      "Enter ascending IPv4 or IPv6 endpoints of the same version to generate the minimal CIDR set.",
    emptyCidr:
      "Enter one IPv4 or IPv6 CIDR to calculate its canonical network and exact address range.",
    version: "Version",
    canonicalCidr: "Canonical CIDR",
    normalizedFirst: "Canonical first address",
    normalizedLast: "Canonical last address",
    addressCount: "Address count",
    cidrCount: "CIDR count",
    cidrList: "Minimal CIDR set",
    copyValue: "Copy value",
    copyReport: "Copy full report",
    downloadReport: "Download full report",
    downloaded: "Download started",
  },
  errors: {
    emptyInput: "Complete every input in the current mode.",
    tooLarge:
      "Addresses are limited to {maximumAddress} bytes and CIDR input to {maximumCidr} bytes.",
    mixed: "The first and last addresses must use the same IP version.",
    reversed: "The first address must not be greater than the last address.",
    invalid:
      "Invalid input; use strict IPv4, IPv6, or CIDR without hostnames, URLs, zone IDs, or internal whitespace.",
  },
};

export const ipRangeConverterCopyBundle: LocalizedCopy<IpRangeConverterCopyBundle> =
  {
    zh,
    en,
  };

export function ipRangeConverterCopyFor(locale: Locale): IpRangeConverterCopy {
  return localizedCopy(locale, ipRangeConverterCopyBundle).ui;
}

export function ipRangeConverterErrorCopyFor(
  locale: Locale,
): IpRangeConverterErrorCopy {
  return localizedCopy(locale, ipRangeConverterCopyBundle).errors;
}
