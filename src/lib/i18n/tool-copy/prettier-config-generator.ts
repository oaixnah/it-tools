import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";
import type { PrettierOverrideId } from "@/lib/tools/project-config/prettier";

export interface PrettierConfigGeneratorCopy {
  generate: string;
  sample: string;
  reset: string;
  settings: string;
  output: string;
  format: string;
  printWidth: string;
  tabWidth: string;
  trailing: string;
  arrow: string;
  eol: string;
  useTabs: string;
  semi: string;
  quote: string;
  spacing: string;
  overrides: string;
  privacy: string;
  empty: string;
  copy: string;
  download: string;
  downloaded: string;
  labels: Record<PrettierOverrideId, string>;
}

type PrettierConfigGeneratorCopyBundle = {
  ui: PrettierConfigGeneratorCopy;
};

const zh: PrettierConfigGeneratorCopyBundle = {
  ui: {
    generate: "生成 Prettier 配置",
    sample: "载入示例",
    reset: "重置",
    settings: "核心选项",
    output: "生成的 Prettier 配置",
    format: "输出格式",
    printWidth: "打印宽度",
    tabWidth: "Tab 宽度",
    trailing: "尾随逗号",
    arrow: "箭头函数括号",
    eol: "换行符",
    useTabs: "使用 Tab 缩进",
    semi: "添加分号",
    quote: "优先单引号",
    spacing: "对象括号空格",
    overrides: "文件覆盖",
    privacy:
      "只生成 Prettier 核心配置；不读取依赖、不下载插件，也不执行格式化。",
    empty: "调整选项并生成配置。",
    copy: "复制",
    download: "下载",
    downloaded: "已开始下载",
    labels: {
      markdown: "Markdown",
      json: "JSON/JSONC",
      yaml: "YAML",
    },
  },
};

const en: PrettierConfigGeneratorCopyBundle = {
  ui: {
    generate: "Generate Prettier config",
    sample: "Load sample",
    reset: "Reset",
    settings: "Core options",
    output: "Generated Prettier config",
    format: "Output format",
    printWidth: "Print width",
    tabWidth: "Tab width",
    trailing: "Trailing comma",
    arrow: "Arrow parentheses",
    eol: "End of line",
    useTabs: "Use tabs",
    semi: "Semicolons",
    quote: "Prefer single quotes",
    spacing: "Bracket spacing",
    overrides: "File overrides",
    privacy:
      "Generates core Prettier configuration only. Dependencies are not read, plugins are not downloaded, and formatting is not executed.",
    empty: "Adjust options and generate a config.",
    copy: "Copy",
    download: "Download",
    downloaded: "Download started",
    labels: {
      markdown: "Markdown",
      json: "JSON/JSONC",
      yaml: "YAML",
    },
  },
};

export const prettierConfigGeneratorCopyBundle: LocalizedCopy<PrettierConfigGeneratorCopyBundle> =
  {
    zh,
    en,
  };

export function prettierConfigGeneratorCopyFor(
  locale: Locale,
): PrettierConfigGeneratorCopy {
  return localizedCopy(locale, prettierConfigGeneratorCopyBundle).ui;
}
