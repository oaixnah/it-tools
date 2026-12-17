import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface JsonLdWorkbenchCopy {
  generate: string;
  analyze: string;
  sample: string;
  clear: string;
  template: string;
  fields: string;
  source: string;
  output: string;
  name: string;
  description: string;
  url: string;
  image: string;
  author: string;
  datePublished: string;
  dateModified: string;
  logo: string;
  sameAs: string;
  telephone: string;
  streetAddress: string;
  locality: string;
  region: string;
  postalCode: string;
  country: string;
  sku: string;
  brand: string;
  price: string;
  currency: string;
  availability: string;
  offerUrl: string;
  question: string;
  answer: string;
  breadcrumbName: string;
  breadcrumbUrl: string;
  addFaq: string;
  removeFaq: string;
  addBreadcrumb: string;
  removeBreadcrumb: string;
  privacy: string;
  boundary: string;
  empty: string;
  diagnostics: string;
  noDiagnostics: string;
  safePreview: string;
  nested: string;
  copy: string;
  download: string;
  downloaded: string;
  sourceRequired: string;
  strictJson: string;
  objectRoot: string;
  required: string;
  location: string;
  warning: string;
  error: string;
}

export type JsonLdWorkbenchDiagnosticCopy = Record<string, string>;

export interface JsonLdWorkbenchSampleCopy {
  name: string;
  description: string;
  author: string;
}

type JsonLdWorkbenchCopyBundle = {
  ui: JsonLdWorkbenchCopy;
  diagnostics: JsonLdWorkbenchDiagnosticCopy;
  samples: JsonLdWorkbenchSampleCopy;
};

const zh: JsonLdWorkbenchCopyBundle = {
  ui: {
    generate: "生成源码",
    analyze: "分析 JSON-LD",
    sample: "载入示例",
    clear: "清空",
    template: "Schema.org 模板",
    fields: "模板字段",
    source: "JSON-LD 源码",
    output: "格式化 JSON-LD",
    name: "名称或标题",
    description: "描述（可选）",
    url: "URL（可选）",
    image: "图片 URL（可选）",
    author: "作者（可选）",
    datePublished: "发布日期（可选）",
    dateModified: "修改日期（可选）",
    logo: "Logo URL（可选）",
    sameAs: "sameAs URL（每行一个，可选）",
    telephone: "电话（可选）",
    streetAddress: "街道地址（可选）",
    locality: "城市（可选）",
    region: "地区（可选）",
    postalCode: "邮政编码（可选）",
    country: "国家或地区（可选）",
    sku: "SKU",
    brand: "品牌（可选）",
    price: "价格（可选）",
    currency: "币种（可选）",
    availability: "库存状态（可选）",
    offerUrl: "报价 URL（可选）",
    question: "问题",
    answer: "答案",
    breadcrumbName: "面包屑名称",
    breadcrumbUrl: "目标 URL（可选）",
    addFaq: "添加问答",
    removeFaq: "移除问答",
    addBreadcrumb: "添加面包屑",
    removeBreadcrumb: "移除面包屑",
    privacy:
      "解析、诊断和预览均在当前浏览器完成；不会访问源码中的 URL、图片或远程 @context。",
    boundary:
      "版本 1 仅执行六类模板的本地结构规则，不等同于搜索引擎或完整 Schema.org 词表验证。",
    empty: "生成模板或粘贴严格 JSON 后进行分析。",
    diagnostics: "诊断",
    noDiagnostics: "未发现本地结构问题。",
    safePreview: "安全结构预览",
    nested: "嵌套项",
    copy: "复制 JSON-LD",
    download: "下载 JSON-LD",
    downloaded: "已开始下载",
    sourceRequired: "请输入 JSON-LD 源码。",
    strictJson: "源码必须使用严格 JSON 语法。",
    objectRoot: "根值必须是对象或非空对象数组。",
    required: "请填写模板必填字段。",
    location: "位置",
    warning: "警告",
    error: "错误",
  },
  diagnostics: {
    MISSING_CONTEXT: "缺少 @context；六类模板建议使用 https://schema.org。",
    UNRECOGNIZED_CONTEXT: "本地校验器仅识别 Schema.org HTTPS 上下文。",
    MISSING_TYPE: "@type 必须是字符串或非空字符串数组。",
    UNSUPPORTED_TYPE: "该类型不在版本 1 的六类离线模板规则内。",
    INVALID_URL: "URL 必须是绝对 HTTP 或 HTTPS URL。",
    INVALID_DATE: "日期必须是有效的 ISO 8601 日期或日期时间。",
    MISSING_REQUIRED_PROPERTY: "缺少此类型的必填属性。",
    INVALID_PROPERTY_TYPE: "属性结构与此类型的本地规则不匹配。",
    INVALID_POSITION: "面包屑 position 应从 1 开始连续递增。",
    INCOMPLETE_OFFER: "价格和币种应同时提供。",
    INVALID_PRICE: "价格必须是非负数值字符串。",
    INVALID_CURRENCY: "币种必须是三个大写字母。",
  },
  samples: {
    name: "浏览器本地开发工具",
    description: "无需上传数据即可使用的开发者工具。",
    author: "本地工具团队",
  },
};

const en: JsonLdWorkbenchCopyBundle = {
  ui: {
    generate: "Generate source",
    analyze: "Analyze JSON-LD",
    sample: "Load sample",
    clear: "Clear",
    template: "Schema.org template",
    fields: "Template fields",
    source: "JSON-LD source",
    output: "Formatted JSON-LD",
    name: "Name or headline",
    description: "Description (optional)",
    url: "URL (optional)",
    image: "Image URL (optional)",
    author: "Author (optional)",
    datePublished: "Published date (optional)",
    dateModified: "Modified date (optional)",
    logo: "Logo URL (optional)",
    sameAs: "sameAs URLs (one per line, optional)",
    telephone: "Telephone (optional)",
    streetAddress: "Street address (optional)",
    locality: "Locality (optional)",
    region: "Region (optional)",
    postalCode: "Postal code (optional)",
    country: "Country (optional)",
    sku: "SKU",
    brand: "Brand (optional)",
    price: "Price (optional)",
    currency: "Currency (optional)",
    availability: "Availability (optional)",
    offerUrl: "Offer URL (optional)",
    question: "Question",
    answer: "Answer",
    breadcrumbName: "Breadcrumb name",
    breadcrumbUrl: "Target URL (optional)",
    addFaq: "Add FAQ",
    removeFaq: "Remove FAQ",
    addBreadcrumb: "Add breadcrumb",
    removeBreadcrumb: "Remove breadcrumb",
    privacy:
      "Parsing, diagnostics, and preview stay in this browser; URLs, images, and remote @context values are never fetched.",
    boundary:
      "Version 1 applies local structural rules for six templates; it is not a search-engine or complete Schema.org vocabulary validator.",
    empty: "Generate a template or paste strict JSON, then analyze it.",
    diagnostics: "Diagnostics",
    noDiagnostics: "No local structural issues.",
    safePreview: "Safe structure preview",
    nested: "Nested items",
    copy: "Copy JSON-LD",
    download: "Download JSON-LD",
    downloaded: "Download started",
    sourceRequired: "Enter JSON-LD source.",
    strictJson: "Source must use strict JSON syntax.",
    objectRoot: "The root must be an object or a non-empty array of objects.",
    required: "Complete the required template fields.",
    location: "Location",
    warning: "Warning",
    error: "Error",
  },
  diagnostics: {
    MISSING_CONTEXT:
      "Missing @context; use https://schema.org for the six templates.",
    UNRECOGNIZED_CONTEXT:
      "The local validator only recognizes Schema.org HTTPS contexts.",
    MISSING_TYPE: "@type must be a string or a non-empty array of strings.",
    UNSUPPORTED_TYPE:
      "This type is outside the six offline template rules in version 1.",
    INVALID_URL: "URL must be an absolute HTTP or HTTPS URL.",
    INVALID_DATE: "Dates must be valid ISO 8601 dates or date-times.",
    MISSING_REQUIRED_PROPERTY: "A required property is missing for this type.",
    INVALID_PROPERTY_TYPE:
      "The property structure does not match the local rules for this type.",
    INVALID_POSITION: "Breadcrumb positions must be consecutive starting at 1.",
    INCOMPLETE_OFFER: "Price and currency must be provided together.",
    INVALID_PRICE: "Price must be a non-negative numeric string.",
    INVALID_CURRENCY: "Currency must be three uppercase letters.",
  },
  samples: {
    name: "Local browser developer tools",
    description: "Developer tools that work without uploading data.",
    author: "Local Tools Team",
  },
};

export const jsonLdWorkbenchCopyBundle: LocalizedCopy<JsonLdWorkbenchCopyBundle> =
  {
    zh,
    en,
  };

export function jsonLdWorkbenchCopyFor(locale: Locale): JsonLdWorkbenchCopy {
  return localizedCopy(locale, jsonLdWorkbenchCopyBundle).ui;
}

export function jsonLdWorkbenchDiagnosticCopyFor(
  locale: Locale,
): JsonLdWorkbenchDiagnosticCopy {
  return localizedCopy(locale, jsonLdWorkbenchCopyBundle).diagnostics;
}

export function jsonLdWorkbenchSampleCopyFor(
  locale: Locale,
): JsonLdWorkbenchSampleCopy {
  return localizedCopy(locale, jsonLdWorkbenchCopyBundle).samples;
}
