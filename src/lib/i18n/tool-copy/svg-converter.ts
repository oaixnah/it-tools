import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface SvgConverterCopy {
  run: string;
  cancel: string;
  sample: string;
  upload: string;
  reset: string;
  mode: string;
  dataUri: string;
  png: string;
  width: string;
  height: string;
  source: string;
  placeholder: string;
  privacy: string;
  boundary: string;
  limits: string;
  result: string;
  sanitized: string;
  unchanged: string;
  removed: string;
  preview: string;
  dataOutput: string;
  copy: string;
  download: string;
  downloaded: string;
  empty: string;
  invalidFile: string;
}

export interface SvgConverterErrorCopy {
  empty: string;
  cancelled: string;
  width: string;
  height: string;
  dimensions: string;
  timeout: string;
  output: string;
  root: string;
  fallback: string;
}

type SvgConverterCopyBundle = {
  ui: SvgConverterCopy;
  errors: SvgConverterErrorCopy;
};

const zh: SvgConverterCopyBundle = {
  ui: {
    run: "转换 SVG",
    cancel: "取消",
    sample: "载入示例",
    upload: "导入 SVG 文件",
    reset: "重置",
    mode: "转换模式",
    dataUri: "Data URI",
    png: "PNG",
    width: "PNG 宽度",
    height: "PNG 高度",
    source: "SVG 原文",
    placeholder: "粘贴 SVG；转换只消费安全净化结果",
    privacy:
      "解析、净化和转换完全在当前浏览器进行。原文、文件名、文本节点、URL、Data URI 与 PNG 不进入历史、预设或工作区。",
    boundary:
      "Data URI 使用净化 SVG 的 UTF-8 Base64；PNG 只把净化 SVG 解码出的 ImageBitmap 转移到现有可取消图片 Worker。",
    limits:
      "SVG 最多 2 MiB；PNG 每边 1–8192、最多 40 MP、25 MiB 输出和 30 秒；Data URI 最多 4 MiB。",
    result: "转换结果",
    sanitized: "输出已先净化",
    unchanged: "源内容符合 allowlist",
    removed: "已移除不允许内容",
    preview: "结果预览",
    dataOutput: "Data URI 输出",
    copy: "复制 Data URI",
    download: "下载结果",
    downloaded: "已开始下载",
    empty: "输入 SVG 后运行转换。",
    invalidFile: "文件必须是 2 MiB 内的有效 UTF-8 SVG 文本。",
  },
  errors: {
    empty: "请输入 SVG 原文。",
    cancelled: "转换已取消。",
    width: "PNG 宽度必须是 1–8192 的整数。",
    height: "PNG 高度必须是 1–8192 的整数。",
    dimensions: "PNG 总像素不能超过 40 MP。",
    timeout: "PNG 转换超过 30 秒。",
    output: "转换结果超过输出上限。",
    root: "XML 根元素必须是 SVG。",
    fallback: "SVG 必须结构良好并满足首版安全策略与资源上限。",
  },
};

const en: SvgConverterCopyBundle = {
  ui: {
    run: "Convert SVG",
    cancel: "Cancel",
    sample: "Load sample",
    upload: "Upload SVG file",
    reset: "Reset",
    mode: "Conversion mode",
    dataUri: "Data URI",
    png: "PNG",
    width: "PNG width",
    height: "PNG height",
    source: "SVG source",
    placeholder: "Paste SVG; conversion consumes only the sanitized result",
    privacy:
      "Parsing, sanitization, and conversion stay in this browser. Source, file names, text nodes, URLs, Data URIs, and PNG bytes are excluded from history, presets, and the workspace.",
    boundary:
      "Data URI uses UTF-8 Base64 of the sanitized SVG. PNG transfers only an ImageBitmap decoded from the sanitized SVG to the existing cancellable image Worker.",
    limits:
      "SVG up to 2 MiB; PNG sides 1–8192, 40 MP, 25 MiB output, and 30 seconds; Data URI up to 4 MiB.",
    result: "Conversion result",
    sanitized: "Output was sanitized first",
    unchanged: "Source matched the allowlist",
    removed: "Disallowed content was removed",
    preview: "Result preview",
    dataOutput: "Data URI output",
    copy: "Copy Data URI",
    download: "Download result",
    downloaded: "Download started",
    empty: "Enter SVG, then convert it.",
    invalidFile: "The file must be valid UTF-8 SVG text within 2 MiB.",
  },
  errors: {
    empty: "Enter SVG source.",
    cancelled: "Conversion was cancelled.",
    width: "PNG width must be an integer from 1 to 8192.",
    height: "PNG height must be an integer from 1 to 8192.",
    dimensions: "PNG output cannot exceed 40 MP.",
    timeout: "PNG conversion exceeded 30 seconds.",
    output: "Conversion result exceeds the output limit.",
    root: "The XML root must be an SVG element.",
    fallback:
      "SVG must be well-formed and satisfy the version-one safety policy and resource limits.",
  },
};

export const svgConverterCopyBundle: LocalizedCopy<SvgConverterCopyBundle> = {
  zh,
  en,
};

export function svgConverterCopyFor(locale: Locale): SvgConverterCopy {
  return localizedCopy(locale, svgConverterCopyBundle).ui;
}

export function svgConverterErrorCopyFor(
  locale: Locale,
): SvgConverterErrorCopy {
  return localizedCopy(locale, svgConverterCopyBundle).errors;
}
