import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface SvgSanitizerCopy {
  sanitize: string;
  sample: string;
  upload: string;
  reset: string;
  source: string;
  placeholder: string;
  privacy: string;
  boundary: string;
  limits: string;
  result: string;
  preview: string;
  output: string;
  safe: string;
  unchanged: string;
  changed: string;
  elements: string;
  attributes: string;
  comments: string;
  diagnostics: string;
  noDiagnostics: string;
  showing: string;
  copySvg: string;
  downloadSvg: string;
  downloadReport: string;
  downloaded: string;
  empty: string;
  invalidFile: string;
}

export interface SvgSanitizerErrorCopy {
  empty: string;
  limitExceeded: string;
  root: string;
  fallback: string;
}

type SvgSanitizerCopyBundle = {
  ui: SvgSanitizerCopy;
  errors: SvgSanitizerErrorCopy;
};

const zh: SvgSanitizerCopyBundle = {
  ui: {
    sanitize: "净化 SVG",
    sample: "载入示例",
    upload: "导入 SVG 文件",
    reset: "重置",
    source: "SVG 原文",
    placeholder: "粘贴 SVG；只有净化结果会被预览",
    privacy:
      "解析和净化完全在当前浏览器进行。原文、文件名、文本节点、URL 和结果不进入历史、预设或工作区。",
    boundary:
      "预览只加载重新构建的 allowlist SVG。首版移除 CSS/style、脚本、foreignObject、事件、外部或 data 引用、动画、滤镜和未知内容；这不等同于证明原文件可信。",
    limits: "最多 2 MiB、50,000 个元素、200,000 个属性和 256 层嵌套。",
    result: "净化结果",
    preview: "安全预览",
    output: "净化 SVG",
    safe: "已按首版策略净化",
    unchanged: "未发现需移除内容",
    changed: "已移除不允许内容",
    elements: "移除元素",
    attributes: "移除属性",
    comments: "移除注释",
    diagnostics: "移除诊断",
    noDiagnostics: "没有移除诊断。",
    showing: "界面最多显示前 {visible} 项；报告最多保留 {maximum} 项。",
    copySvg: "复制 SVG",
    downloadSvg: "下载 SVG",
    downloadReport: "下载报告",
    downloaded: "已开始下载",
    empty: "输入 SVG 后运行净化。",
    invalidFile: "文件必须是 2 MiB 内的有效 UTF-8 SVG 文本。",
  },
  errors: {
    empty: "请输入 SVG 原文。",
    limitExceeded:
      "SVG 超过 2 MiB、50,000 个元素、200,000 个属性、256 层嵌套或 4 MiB 输出限制。",
    root: "XML 根元素必须是 SVG。",
    fallback: "SVG 必须是无 NUL、DOCTYPE、ENTITY、处理指令且结构良好的 XML。",
  },
};

const en: SvgSanitizerCopyBundle = {
  ui: {
    sanitize: "Sanitize SVG",
    sample: "Load sample",
    upload: "Upload SVG file",
    reset: "Reset",
    source: "SVG source",
    placeholder: "Paste SVG; only the sanitized result will be previewed",
    privacy:
      "Parsing and sanitization stay in this browser. Source, file names, text nodes, URLs, and results are excluded from history, presets, and the workspace.",
    boundary:
      "Preview loads only the rebuilt allowlist SVG. Version one removes CSS/style, scripts, foreignObject, events, external or data references, animation, filters, and unknown content. This does not prove the original file is trustworthy.",
    limits:
      "Up to 2 MiB, 50,000 elements, 200,000 attributes, and 256 levels of nesting.",
    result: "Sanitized result",
    preview: "Safe preview",
    output: "Sanitized SVG",
    safe: "Sanitized by the version-one policy",
    unchanged: "No removals were required",
    changed: "Disallowed content was removed",
    elements: "elements removed",
    attributes: "attributes removed",
    comments: "comments removed",
    diagnostics: "Removal diagnostics",
    noDiagnostics: "No removal diagnostics.",
    showing:
      "The UI shows the first {visible} items; the report retains up to {maximum}.",
    copySvg: "Copy SVG",
    downloadSvg: "Download SVG",
    downloadReport: "Download report",
    downloaded: "Download started",
    empty: "Enter SVG, then run sanitization.",
    invalidFile: "The file must be valid UTF-8 SVG text within 2 MiB.",
  },
  errors: {
    empty: "Enter SVG source.",
    limitExceeded:
      "SVG exceeds the 2 MiB, 50,000 elements, 200,000 attributes, 256 levels of nesting, or 4 MiB output limit.",
    root: "The XML root must be an SVG element.",
    fallback:
      "SVG must be well-formed XML without NUL, DOCTYPE, ENTITY, or processing instructions.",
  },
};

export const svgSanitizerCopyBundle: LocalizedCopy<SvgSanitizerCopyBundle> = {
  zh,
  en,
};

export function svgSanitizerCopyFor(locale: Locale): SvgSanitizerCopy {
  return localizedCopy(locale, svgSanitizerCopyBundle).ui;
}

export function svgSanitizerErrorCopyFor(
  locale: Locale,
): SvgSanitizerErrorCopy {
  return localizedCopy(locale, svgSanitizerCopyBundle).errors;
}
