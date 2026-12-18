import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface SvgFormatterMinifierCopy {
  run: string;
  sample: string;
  upload: string;
  reset: string;
  mode: string;
  pretty: string;
  minified: string;
  source: string;
  placeholder: string;
  privacy: string;
  boundary: string;
  limits: string;
  result: string;
  output: string;
  sanitized: string;
  unchanged: string;
  removed: string;
  elements: string;
  attributes: string;
  diagnostics: string;
  copy: string;
  download: string;
  downloaded: string;
  empty: string;
  invalidFile: string;
}

export interface SvgFormatterMinifierErrorCopy {
  empty: string;
  limitExceeded: string;
  mode: string;
  root: string;
  fallback: string;
}

type SvgFormatterMinifierCopyBundle = {
  ui: SvgFormatterMinifierCopy;
  errors: SvgFormatterMinifierErrorCopy;
};

const zh: SvgFormatterMinifierCopyBundle = {
  ui: {
    run: "处理 SVG",
    sample: "载入示例",
    upload: "导入 SVG 文件",
    reset: "重置",
    mode: "输出模式",
    pretty: "格式化",
    minified: "压缩",
    source: "SVG 原文",
    placeholder: "粘贴 SVG；输出一定先经过安全净化",
    privacy:
      "解析、净化和格式转换完全在当前浏览器进行。原文、文件名、文本节点、URL 和结果不进入历史、预设或工作区。",
    boundary:
      "两种模式只消费严格 allowlist 净化结果。格式化在元素型分支增加两个空格缩进；压缩只删除元素间空白，文本分支逐字保留。",
    limits:
      "最多 2 MiB、50,000 个元素、200,000 个属性、256 层嵌套和 4 MiB 输出。",
    result: "处理结果",
    output: "输出 SVG",
    sanitized: "输出已先净化",
    unchanged: "源内容符合 allowlist",
    removed: "已移除不允许内容",
    elements: "移除元素",
    attributes: "移除属性",
    diagnostics: "净化诊断",
    copy: "复制 SVG",
    download: "下载 SVG",
    downloaded: "已开始下载",
    empty: "输入 SVG 后运行处理。",
    invalidFile: "文件必须是 2 MiB 内的有效 UTF-8 SVG 文本。",
  },
  errors: {
    empty: "请输入 SVG 原文。",
    limitExceeded: "SVG 超过首版资源上限。",
    mode: "请选择格式化或压缩模式。",
    root: "XML 根元素必须是 SVG。",
    fallback: "SVG 必须是无 NUL、DOCTYPE、ENTITY、处理指令且结构良好的 XML。",
  },
};

const en: SvgFormatterMinifierCopyBundle = {
  ui: {
    run: "Process SVG",
    sample: "Load sample",
    upload: "Upload SVG file",
    reset: "Reset",
    mode: "Output mode",
    pretty: "Pretty",
    minified: "Minified",
    source: "SVG source",
    placeholder: "Paste SVG; output is always sanitized first",
    privacy:
      "Parsing, sanitization, and formatting stay in this browser. Source, file names, text nodes, URLs, and results are excluded from history, presets, and the workspace.",
    boundary:
      "Both modes consume only the strict allowlist result. Pretty mode adds two-space indentation to element-only branches; minified mode removes only inter-element whitespace and preserves text branches verbatim.",
    limits:
      "Up to 2 MiB, 50,000 elements, 200,000 attributes, 256 levels of nesting, and 4 MiB output.",
    result: "Processed result",
    output: "Output SVG",
    sanitized: "Output was sanitized first",
    unchanged: "Source matched the allowlist",
    removed: "Disallowed content was removed",
    elements: "elements removed",
    attributes: "attributes removed",
    diagnostics: "Sanitization diagnostics",
    copy: "Copy SVG",
    download: "Download SVG",
    downloaded: "Download started",
    empty: "Enter SVG, then process it.",
    invalidFile: "The file must be valid UTF-8 SVG text within 2 MiB.",
  },
  errors: {
    empty: "Enter SVG source.",
    limitExceeded: "SVG exceeds the version-one resource limits.",
    mode: "Choose Pretty or Minified mode.",
    root: "The XML root must be an SVG element.",
    fallback:
      "SVG must be well-formed XML without NUL, DOCTYPE, ENTITY, or processing instructions.",
  },
};

export const svgFormatterMinifierCopyBundle: LocalizedCopy<SvgFormatterMinifierCopyBundle> =
  { zh, en };

export function svgFormatterMinifierCopyFor(
  locale: Locale,
): SvgFormatterMinifierCopy {
  return localizedCopy(locale, svgFormatterMinifierCopyBundle).ui;
}

export function svgFormatterMinifierErrorCopyFor(
  locale: Locale,
): SvgFormatterMinifierErrorCopy {
  return localizedCopy(locale, svgFormatterMinifierCopyBundle).errors;
}
