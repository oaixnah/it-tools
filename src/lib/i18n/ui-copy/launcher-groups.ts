import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export type LauncherGroupKey =
  | "formatData"
  | "apiRequests"
  | "sensitiveData"
  | "secureMaterial"
  | "localFiles"
  | "webAssets";

export interface LauncherGroupCopy {
  title: string;
  description: string;
}

export type LauncherGroupsCopy = Readonly<
  Record<LauncherGroupKey, LauncherGroupCopy>
>;

type LauncherGroupsCopyBundle = {
  ui: LauncherGroupsCopy;
};

const zh: LauncherGroupsCopyBundle = {
  ui: {
    formatData: {
      title: "格式化与转换数据",
      description: "清理结构化数据、比较变化并执行查询转换。",
    },
    apiRequests: {
      title: "准备 API 请求",
      description: "检查 URL、构建 HTTP 请求并生成调用代码。",
    },
    sensitiveData: {
      title: "检查与脱敏敏感数据",
      description: "查找密钥和个人信息，安全生成可分享文本。",
    },
    secureMaterial: {
      title: "生成安全材料",
      description: "生成密码与令牌、计算摘要并检查密码强度。",
    },
    localFiles: {
      title: "在本地处理文件",
      description: "合并 PDF，识别文件类型并检查压缩包内容。",
    },
    webAssets: {
      title: "创建编码与 Web 资产",
      description: "生成二维码、条码和 Web App Manifest。",
    },
  },
};

const en: LauncherGroupsCopyBundle = {
  ui: {
    formatData: {
      title: "Format and transform data",
      description:
        "Clean structured data, compare changes, and run query transformations.",
    },
    apiRequests: {
      title: "Prepare API requests",
      description:
        "Inspect URLs, build HTTP requests, and generate request code.",
    },
    sensitiveData: {
      title: "Inspect and redact sensitive data",
      description:
        "Find secrets and personal data, then create safer shareable text.",
    },
    secureMaterial: {
      title: "Generate secure material",
      description:
        "Generate credentials, calculate digests, and check password strength.",
    },
    localFiles: {
      title: "Process files locally",
      description:
        "Merge PDFs, identify file types, and inspect archive contents.",
    },
    webAssets: {
      title: "Create codes and web assets",
      description: "Generate QR codes, linear barcodes, and web app manifests.",
    },
  },
};

export const launcherGroupsCopyBundle: LocalizedCopy<LauncherGroupsCopyBundle> =
  {
    zh,
    en,
  };

export function launcherGroupsCopyFor(locale: Locale): LauncherGroupsCopy {
  return localizedCopy(locale, launcherGroupsCopyBundle).ui;
}
