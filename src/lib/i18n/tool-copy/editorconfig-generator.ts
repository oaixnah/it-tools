import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";
import type { EditorConfigOverrideId } from "@/lib/tools/project-config/editorconfig";

export interface EditorConfigGeneratorCopy {
  generate: string;
  sample: string;
  reset: string;
  settings: string;
  overrides: string;
  output: string;
  root: string;
  charset: string;
  eol: string;
  indentStyle: string;
  indentSize: string;
  finalNewline: string;
  trim: string;
  privacy: string;
  empty: string;
  copy: string;
  download: string;
  downloaded: string;
  note: string;
  overrideLabels: Record<EditorConfigOverrideId, string>;
}

type EditorConfigGeneratorCopyBundle = {
  ui: EditorConfigGeneratorCopy;
};

const zh: EditorConfigGeneratorCopyBundle = {
  ui: {
    generate: "生成 .editorconfig",
    sample: "载入示例",
    reset: "重置",
    settings: "通用设置",
    overrides: "文件覆盖段",
    output: "生成的 .editorconfig",
    root: "声明为根配置",
    charset: "字符集",
    eol: "换行符",
    indentStyle: "缩进风格",
    indentSize: "缩进宽度",
    finalNewline: "插入末尾换行",
    trim: "移除行尾空白",
    privacy:
      "全部处理在当前浏览器中完成，不扫描目录、不读取项目文件，也不访问网络。历史与草稿默认关闭。",
    empty: "调整配置并生成确定性的 EditorConfig。",
    copy: "复制",
    download: "下载 .editorconfig",
    downloaded: "已开始下载",
    note: "部分浏览器会保存为 editorconfig；请重命名为 .editorconfig。",
    overrideLabels: {
      markdown: "Markdown",
      makefile: "Makefile",
      yaml: "YAML",
      json: "JSON",
      python: "Python",
      go: "Go",
    },
  },
};

const en: EditorConfigGeneratorCopyBundle = {
  ui: {
    generate: "Generate .editorconfig",
    sample: "Load sample",
    reset: "Reset",
    settings: "Common settings",
    overrides: "File override sections",
    output: "Generated .editorconfig",
    root: "Declare as root config",
    charset: "Charset",
    eol: "End of line",
    indentStyle: "Indent style",
    indentSize: "Indent size",
    finalNewline: "Insert final newline",
    trim: "Trim trailing whitespace",
    privacy:
      "Everything runs in this browser. No directories or project files are scanned and no network is accessed. History and drafts are off by default.",
    empty: "Adjust the settings and generate deterministic EditorConfig.",
    copy: "Copy",
    download: "Download .editorconfig",
    downloaded: "Download started",
    note: "Some browsers save this as editorconfig; rename it to .editorconfig.",
    overrideLabels: {
      markdown: "Markdown",
      makefile: "Makefile",
      yaml: "YAML",
      json: "JSON",
      python: "Python",
      go: "Go",
    },
  },
};

export const editorConfigGeneratorCopyBundle: LocalizedCopy<EditorConfigGeneratorCopyBundle> =
  {
    zh,
    en,
  };

export function editorConfigGeneratorCopyFor(
  locale: Locale,
): EditorConfigGeneratorCopy {
  return localizedCopy(locale, editorConfigGeneratorCopyBundle).ui;
}
