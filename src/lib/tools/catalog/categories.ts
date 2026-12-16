import type { LocalizedText } from "../types";

export const toolCategories = {
  "data-conversion": {
    name: { zh: "数据与转换", en: "Data & conversion" },
  },
  "text-code": {
    name: { zh: "文本与代码", en: "Text & code" },
  },
  "encoding-decoding": {
    name: { zh: "编码与解码", en: "Encoding & decoding" },
  },
  "generators-cryptography": {
    name: { zh: "生成器与密码学", en: "Generators & cryptography" },
  },
  "date-number-calculation": {
    name: { zh: "日期、数字与计算", en: "Date, numbers & calculations" },
  },
  "web-api": {
    name: { zh: "Web 与 API", en: "Web & API" },
  },
  "network-security": {
    name: { zh: "网络、域名与安全", en: "Network, domains & security" },
  },
  "database-devops": {
    name: { zh: "数据库与 DevOps", en: "Database & DevOps" },
  },
  "webmaster-seo": {
    name: { zh: "站长与 SEO", en: "Webmaster & SEO" },
  },
  "qr-barcode": {
    name: { zh: "二维码与条码", en: "QR codes & barcodes" },
  },
  "image-design": {
    name: { zh: "图片与设计", en: "Image & design" },
  },
  "pdf-documents-files": {
    name: { zh: "PDF、文档与文件", en: "PDF, documents & files" },
  },
  "ai-development": {
    name: { zh: "AI 开发辅助", en: "AI development" },
  },
} as const satisfies Record<string, { name: LocalizedText }>;
