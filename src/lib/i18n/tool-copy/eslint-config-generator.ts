import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";
import type { EslintIgnoreId } from "@/lib/tools/project-config/eslint";

export interface EslintConfigGeneratorCopy {
  generate: string;
  sample: string;
  reset: string;
  settings: string;
  output: string;
  language: string;
  environment: string;
  profile: string;
  react: string;
  reactRuntime: string;
  ignores: string;
  packages: string;
  install: string;
  privacy: string;
  empty: string;
  copy: string;
  download: string;
  downloaded: string;
  labels: Record<EslintIgnoreId, string>;
}

type EslintConfigGeneratorCopyBundle = {
  ui: EslintConfigGeneratorCopy;
};

const zh: EslintConfigGeneratorCopyBundle = {
  ui: {
    generate: "生成 ESLint 配置",
    sample: "载入示例",
    reset: "重置",
    settings: "Flat Config 选项",
    output: "生成的 ESLint 配置",
    language: "项目语言",
    environment: "运行环境",
    profile: "规则策略",
    react: "启用 React",
    reactRuntime: "React JSX Runtime",
    ignores: "忽略组",
    packages: "需要的开发依赖",
    install: "复制安装命令",
    privacy:
      "只生成 Flat Config 与安装提示；不扫描依赖、不下载包，也不执行 lint。",
    empty: "调整选项并生成配置。",
    copy: "复制配置",
    download: "下载",
    downloaded: "已开始下载",
    labels: {
      dependencies: "依赖目录",
      build: "构建输出",
      coverage: "覆盖率输出",
      generated: "生成文件",
    },
  },
};

const en: EslintConfigGeneratorCopyBundle = {
  ui: {
    generate: "Generate ESLint config",
    sample: "Load sample",
    reset: "Reset",
    settings: "Flat Config options",
    output: "Generated ESLint config",
    language: "Project language",
    environment: "Runtime environment",
    profile: "Rule profile",
    react: "Enable React",
    reactRuntime: "React JSX runtime",
    ignores: "Ignore groups",
    packages: "Required development packages",
    install: "Copy install command",
    privacy:
      "Generates a Flat Config and install hint only. Dependencies are not scanned, packages are not downloaded, and lint is not executed.",
    empty: "Adjust options and generate a config.",
    copy: "Copy config",
    download: "Download",
    downloaded: "Download started",
    labels: {
      dependencies: "Dependencies",
      build: "Build outputs",
      coverage: "Coverage output",
      generated: "Generated files",
    },
  },
};

export const eslintConfigGeneratorCopyBundle: LocalizedCopy<EslintConfigGeneratorCopyBundle> =
  {
    zh,
    en,
  };

export function eslintConfigGeneratorCopyFor(
  locale: Locale,
): EslintConfigGeneratorCopy {
  return localizedCopy(locale, eslintConfigGeneratorCopyBundle).ui;
}
