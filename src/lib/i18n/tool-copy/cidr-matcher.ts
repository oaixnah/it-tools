import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";
import type { IpNetworkRelationship } from "@/lib/tools/ip-address/types";

export interface CidrMatcherCopy {
  membershipMode: string;
  comparisonMode: string;
  modeLabel: string;
  run: string;
  ipv4Sample: string;
  ipv6Sample: string;
  clear: string;
  targetCidr: string;
  targetPlaceholder: string;
  addresses: string;
  addressesPlaceholder: string;
  left: string;
  right: string;
  operandType: string;
  cidr: string;
  range: string;
  first: string;
  last: string;
  cidrPlaceholder: string;
  firstPlaceholder: string;
  lastPlaceholder: string;
  notice: string;
  results: string;
  emptyMembership: string;
  emptyComparison: string;
  canonicalCidr: string;
  networkFirst: string;
  networkLast: string;
  total: string;
  matches: string;
  nonMatches: string;
  addressResults: string;
  match: string;
  noMatch: string;
  version: string;
  relationship: string;
  normalizedLeft: string;
  normalizedRight: string;
  leftRange: string;
  rightRange: string;
  leftCount: string;
  rightCount: string;
  copyValue: string;
  copyReport: string;
  downloadReport: string;
  downloaded: string;
  emptyInput: string;
  tooLarge: string;
  mixed: string;
  reversed: string;
  invalid: string;
  malformedLine: string;
}

export type CidrMatcherRelationshipLabels = Record<
  IpNetworkRelationship,
  string
>;

type CidrMatcherCopyBundle = {
  ui: CidrMatcherCopy;
  relationships: CidrMatcherRelationshipLabels;
};

const zh: CidrMatcherCopyBundle = {
  ui: {
    membershipMode: "地址归属",
    comparisonMode: "网络关系",
    modeLabel: "匹配模式",
    run: "运行",
    ipv4Sample: "IPv4 示例",
    ipv6Sample: "IPv6 示例",
    clear: "清空",
    targetCidr: "目标 CIDR",
    targetPlaceholder: "例如 192.0.2.129/24",
    addresses: "IP 地址（每行一个）",
    addressesPlaceholder: "192.0.2.0\n192.0.2.255\n192.0.3.1",
    left: "左侧网络",
    right: "右侧网络",
    operandType: "输入类型",
    cidr: "CIDR",
    range: "地址范围",
    first: "起始地址",
    last: "结束地址",
    cidrPlaceholder: "例如 192.0.2.0/24",
    firstPlaceholder: "例如 192.0.2.10",
    lastPlaceholder: "例如 192.0.2.30",
    notice:
      "所有地址仅在当前浏览器中使用 BigInt 计算，不会解析主机名或发送网络请求。",
    results: "匹配结果",
    emptyMembership: "输入目标 CIDR 和至少一个严格 IPv4 或 IPv6 地址。",
    emptyComparison: "选择左右输入类型并比较两个同版本网络。",
    canonicalCidr: "规范目标 CIDR",
    networkFirst: "网络起始地址",
    networkLast: "网络结束地址",
    total: "地址总数",
    matches: "匹配",
    nonMatches: "不匹配",
    addressResults: "逐项结果",
    match: "属于",
    noMatch: "不属于",
    version: "版本",
    relationship: "关系",
    normalizedLeft: "规范左侧网络",
    normalizedRight: "规范右侧网络",
    leftRange: "左侧范围",
    rightRange: "右侧范围",
    leftCount: "左侧地址数",
    rightCount: "右侧地址数",
    copyValue: "复制值",
    copyReport: "复制完整报告",
    downloadReport: "下载完整报告",
    downloaded: "已开始下载",
    emptyInput: "请填写当前模式的全部输入。",
    tooLarge: "地址列表最多 {maxItems} 个非空行且不超过 {maxKiB} KiB。",
    mixed: "比较的两个网络及各范围端点必须使用相同 IP 版本。",
    reversed: "范围起始地址不能大于结束地址。",
    invalid:
      "输入无效；请使用严格 IPv4、IPv6 或 CIDR，不要包含主机名、URL、zone ID 或内部空格。",
    malformedLine: "第 {line} 行不是有效 IP 地址。",
  },
  relationships: {
    equal: "相等",
    contains: "左侧包含右侧",
    "contained-by": "左侧被右侧包含",
    overlaps: "部分重叠",
    disjoint: "分离",
  },
};

const en: CidrMatcherCopyBundle = {
  ui: {
    membershipMode: "Address membership",
    comparisonMode: "Network relationship",
    modeLabel: "Matcher mode",
    run: "Run",
    ipv4Sample: "IPv4 sample",
    ipv6Sample: "IPv6 sample",
    clear: "Clear",
    targetCidr: "Target CIDR",
    targetPlaceholder: "For example, 192.0.2.129/24",
    addresses: "IP addresses (one per line)",
    addressesPlaceholder: "192.0.2.0\n192.0.2.255\n192.0.3.1",
    left: "Left network",
    right: "Right network",
    operandType: "Input type",
    cidr: "CIDR",
    range: "Address range",
    first: "First address",
    last: "Last address",
    cidrPlaceholder: "For example, 192.0.2.0/24",
    firstPlaceholder: "For example, 192.0.2.10",
    lastPlaceholder: "For example, 192.0.2.30",
    notice:
      "All addresses are calculated with BigInt only in this browser. Hostnames are not resolved and no network requests are made.",
    results: "Matcher result",
    emptyMembership:
      "Enter a target CIDR and at least one strict IPv4 or IPv6 address.",
    emptyComparison:
      "Choose each operand type and compare two networks of the same version.",
    canonicalCidr: "Canonical target CIDR",
    networkFirst: "Network first",
    networkLast: "Network last",
    total: "Total addresses",
    matches: "Matches",
    nonMatches: "Non-matches",
    addressResults: "Address results",
    match: "Match",
    noMatch: "No match",
    version: "Version",
    relationship: "Relationship",
    normalizedLeft: "Normalized left network",
    normalizedRight: "Normalized right network",
    leftRange: "Left range",
    rightRange: "Right range",
    leftCount: "Left address count",
    rightCount: "Right address count",
    copyValue: "Copy value",
    copyReport: "Copy full report",
    downloadReport: "Download full report",
    downloaded: "Download started",
    emptyInput: "Complete every required input.",
    tooLarge:
      "The address list is limited to {maxItems} non-empty lines and {maxKiB} KiB.",
    mixed:
      "Compared networks and each range's endpoints must use the same IP version.",
    reversed:
      "A range's first address must not be greater than its last address.",
    invalid:
      "Invalid input; use strict IPv4, IPv6, or CIDR without hostnames, URLs, zone IDs, or internal whitespace.",
    malformedLine: "Line {line} is not a valid IP address.",
  },
  relationships: {
    equal: "Equal",
    contains: "Left contains right",
    "contained-by": "Left is contained by right",
    overlaps: "Partially overlaps",
    disjoint: "Disjoint",
  },
};

export const cidrMatcherCopyBundle: LocalizedCopy<CidrMatcherCopyBundle> = {
  zh,
  en,
};

export function cidrMatcherCopyFor(locale: Locale): CidrMatcherCopy {
  return localizedCopy(locale, cidrMatcherCopyBundle).ui;
}

export function cidrMatcherRelationshipLabelsFor(
  locale: Locale,
): CidrMatcherRelationshipLabels {
  return localizedCopy(locale, cidrMatcherCopyBundle).relationships;
}
