import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";
import type { IpAddressCategoryCode } from "@/lib/tools/ip-address/types";

export interface IpAddressInspectorCopy {
  inspect: string;
  ipv4Sample: string;
  ipv6Sample: string;
  clear: string;
  address: string;
  placeholder: string;
  notice: string;
  results: string;
  empty: string;
  canonical: string;
  expanded: string;
  version: string;
  category: string;
  integer: string;
  hexadecimal: string;
  reverseDns: string;
  copyValue: string;
  copyReport: string;
  downloadReport: string;
  downloaded: string;
  emptyInput: string;
  tooLarge: string;
  invalid: string;
}

export type IpAddressInspectorCategoryLabels = Record<
  IpAddressCategoryCode,
  string
>;

type IpAddressInspectorCopyBundle = {
  ui: IpAddressInspectorCopy;
  categories: IpAddressInspectorCategoryLabels;
};

const zh: IpAddressInspectorCopyBundle = {
  ui: {
    inspect: "检查",
    ipv4Sample: "IPv4 示例",
    ipv6Sample: "IPv6 示例",
    clear: "清空",
    address: "IP 地址",
    placeholder: "例如 2001:db8::1",
    notice:
      "地址仅在当前浏览器中解析。类别来自随代码维护的静态标准范围，不表示实时分配、公网可达性、位置或信誉。",
    results: "检查结果",
    empty: "输入单个 IPv4 或 IPv6 地址并运行检查。",
    canonical: "规范形式",
    expanded: "展开形式",
    version: "版本",
    category: "地址类别",
    integer: "无符号整数",
    hexadecimal: "十六进制",
    reverseDns: "反向 DNS 名称",
    copyValue: "复制值",
    copyReport: "复制完整报告",
    downloadReport: "下载完整报告",
    downloaded: "已开始下载",
    emptyInput: "请输入 IPv4 或 IPv6 地址。",
    tooLarge: "IP 地址输入不能超过 {maxBytes} 字节。",
    invalid: "IP 地址无效；请勿包含前缀、zone ID、URL 或主机名。",
  },
  categories: {
    unspecified: "未指定",
    "current-network": "当前网络",
    private: "私有地址",
    "shared-address-space": "共享地址空间",
    loopback: "回环地址",
    "link-local": "链路本地",
    "protocol-assignment": "协议分配",
    documentation: "文档示例",
    benchmarking: "基准测试",
    multicast: "组播",
    reserved: "保留地址",
    "limited-broadcast": "受限广播",
    "ipv4-mapped": "IPv4 映射 IPv6",
    "discard-only": "仅丢弃前缀",
    "unique-local": "唯一本地",
    "unclassified-unicast": "未分类单播",
  },
};

const en: IpAddressInspectorCopyBundle = {
  ui: {
    inspect: "Inspect",
    ipv4Sample: "IPv4 sample",
    ipv6Sample: "IPv6 sample",
    clear: "Clear",
    address: "IP address",
    placeholder: "For example, 2001:db8::1",
    notice:
      "The address is parsed only in this browser. Categories use static standards ranges shipped with the code and do not indicate current allocation, public reachability, location, or reputation.",
    results: "Inspection results",
    empty: "Enter one IPv4 or IPv6 address, then run the inspection.",
    canonical: "Canonical form",
    expanded: "Expanded form",
    version: "Version",
    category: "Address category",
    integer: "Unsigned integer",
    hexadecimal: "Hexadecimal",
    reverseDns: "Reverse DNS name",
    copyValue: "Copy value",
    copyReport: "Copy full report",
    downloadReport: "Download full report",
    downloaded: "Download started",
    emptyInput: "Enter an IPv4 or IPv6 address.",
    tooLarge: "IP address input is limited to {maxBytes} bytes.",
    invalid:
      "Invalid IP address; omit prefixes, zone IDs, URLs, and hostnames.",
  },
  categories: {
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
  },
};

export const ipAddressInspectorCopyBundle: LocalizedCopy<IpAddressInspectorCopyBundle> =
  { zh, en };

export function ipAddressInspectorCopyFor(
  locale: Locale,
): IpAddressInspectorCopy {
  return localizedCopy(locale, ipAddressInspectorCopyBundle).ui;
}

export function ipAddressInspectorCategoriesFor(
  locale: Locale,
): IpAddressInspectorCategoryLabels {
  return localizedCopy(locale, ipAddressInspectorCopyBundle).categories;
}
