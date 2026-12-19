import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";
import type { GitignorePresetId } from "@/lib/tools/project-config/gitignore";

export interface GitignoreGeneratorCopy {
  generate: string;
  sample: string;
  reset: string;
  templates: string;
  custom: string;
  customHelp: string;
  comments: string;
  output: string;
  empty: string;
  privacy: string;
  copy: string;
  download: string;
  downloaded: string;
  downloadNote: string;
  patterns: string;
  duplicates: string;
  labels: Record<GitignorePresetId, string>;
}

export interface GitignoreGeneratorErrorCopy {
  invalidCustomPatterns: string;
  invalidPresets: string;
  fallback: string;
}

type GitignoreGeneratorCopyBundle = {
  ui: GitignoreGeneratorCopy;
  errors: GitignoreGeneratorErrorCopy;
};

const zh: GitignoreGeneratorCopyBundle = {
  ui: {
    generate: "生成 .gitignore",
    sample: "载入示例",
    reset: "重置",
    templates: "内置模板",
    custom: "自定义规则",
    customHelp: "每行一条，逐字保留；最多 500 行、每行 512 字节、总计 64 KiB。",
    comments: "包含模板分区注释",
    output: "生成的 .gitignore",
    empty: "选择模板或输入自定义规则后生成。",
    privacy:
      "全部处理在当前浏览器中完成，不扫描项目目录，也不访问远程模板服务。历史仅在你开启后保存。",
    copy: "复制",
    download: "下载 .gitignore",
    downloaded: "已开始下载",
    downloadNote:
      "部分浏览器会移除隐藏文件名前导点；如保存为 gitignore，请重命名为 .gitignore。",
    patterns: "规则",
    duplicates: "去重",
    labels: {
      node: "Node.js",
      python: "Python",
      java: "Java",
      go: "Go",
      rust: "Rust",
      macos: "macOS",
      windows: "Windows",
      jetbrains: "JetBrains",
      vscode: "VS Code",
    },
  },
  errors: {
    invalidCustomPatterns: "自定义规则包含非法内容或超过资源上限。",
    invalidPresets: "请至少选择一个受支持模板或输入自定义规则。",
    fallback: "无法生成 .gitignore，请检查配置。",
  },
};

const en: GitignoreGeneratorCopyBundle = {
  ui: {
    generate: "Generate .gitignore",
    sample: "Load sample",
    reset: "Reset",
    templates: "Built-in templates",
    custom: "Custom patterns",
    customHelp:
      "One per line, preserved exactly. Up to 500 lines, 512 bytes per line, and 64 KiB total.",
    comments: "Include template section comments",
    output: "Generated .gitignore",
    empty: "Choose templates or enter custom patterns, then generate.",
    privacy:
      "Everything runs in this browser. No project directory is scanned and no remote template service is contacted. History is saved only if you enable it.",
    copy: "Copy",
    download: "Download .gitignore",
    downloaded: "Download started",
    downloadNote:
      "Some browsers remove a hidden filename's leading dot. If saved as gitignore, rename it to .gitignore.",
    patterns: "patterns",
    duplicates: "duplicates removed",
    labels: {
      node: "Node.js",
      python: "Python",
      java: "Java",
      go: "Go",
      rust: "Rust",
      macos: "macOS",
      windows: "Windows",
      jetbrains: "JetBrains",
      vscode: "VS Code",
    },
  },
  errors: {
    invalidCustomPatterns:
      "Custom patterns contain invalid content or exceed resource limits.",
    invalidPresets:
      "Choose at least one supported template or enter custom patterns.",
    fallback: "Could not generate .gitignore. Check the configuration.",
  },
};

export const gitignoreGeneratorCopyBundle: LocalizedCopy<GitignoreGeneratorCopyBundle> =
  {
    zh,
    en,
  };

export function gitignoreGeneratorCopyFor(
  locale: Locale,
): GitignoreGeneratorCopy {
  return localizedCopy(locale, gitignoreGeneratorCopyBundle).ui;
}

export function gitignoreGeneratorErrorCopyFor(
  locale: Locale,
): GitignoreGeneratorErrorCopy {
  return localizedCopy(locale, gitignoreGeneratorCopyBundle).errors;
}
