import type { Locale } from "@/lib/i18n/config";
import type { ToolSlug } from "./catalog";

export const homeTaskGroups = [
  {
    title: { zh: "格式化与转换数据", en: "Format and transform data" },
    description: {
      zh: "清理结构化数据、比较变化并执行查询转换。",
      en: "Clean structured data, compare changes, and run query transformations.",
    },
    tools: ["json-formatter", "data-diff", "query-transform-lab"],
  },
  {
    title: { zh: "准备 API 请求", en: "Prepare API requests" },
    description: {
      zh: "检查 URL、构建 HTTP 请求并生成调用代码。",
      en: "Inspect URLs, build HTTP requests, and generate request code.",
    },
    tools: ["url-inspector", "http-request-builder", "request-code-generator"],
  },
  {
    title: {
      zh: "检查与脱敏敏感数据",
      en: "Inspect and redact sensitive data",
    },
    description: {
      zh: "查找密钥和个人信息，安全生成可分享文本。",
      en: "Find secrets and personal data, then create safer shareable text.",
    },
    tools: ["secret-scanner", "personal-data-scanner", "text-redactor"],
  },
  {
    title: { zh: "生成安全材料", en: "Generate secure material" },
    description: {
      zh: "生成密码与令牌、计算摘要并检查密码强度。",
      en: "Generate credentials, calculate digests, and check password strength.",
    },
    tools: ["secure-generator", "hash-hmac", "password-strength"],
  },
  {
    title: { zh: "在本地处理文件", en: "Process files locally" },
    description: {
      zh: "合并 PDF，识别文件类型并检查压缩包内容。",
      en: "Merge PDFs, identify file types, and inspect archive contents.",
    },
    tools: ["pdf-merger", "file-type-inspector", "archive-inspector"],
  },
  {
    title: { zh: "创建编码与 Web 资产", en: "Create codes and web assets" },
    description: {
      zh: "生成二维码、条码和 Web App Manifest。",
      en: "Generate QR codes, linear barcodes, and web app manifests.",
    },
    tools: [
      "qr-code-generator",
      "linear-barcode-generator",
      "web-app-manifest-generator",
    ],
  },
] as const satisfies readonly {
  title: Record<Locale, string>;
  description: Record<Locale, string>;
  tools: readonly ToolSlug[];
}[];
