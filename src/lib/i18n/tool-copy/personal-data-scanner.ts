import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";
import type { SensitiveDataKind } from "@/lib/tools/sensitive-data/types";

export interface PersonalDataScannerCopy {
  scan: string;
  loadSample: string;
  upload: string;
  reset: string;
  source: string;
  placeholder: string;
  privacy: string;
  boundary: string;
  results: string;
  findings: string;
  lines: string;
  bytes: string;
  noFindings: string;
  empty: string;
  line: string;
  rule: string;
  showing: string;
  truncated: string;
  copy: string;
  download: string;
  downloaded: string;
  emptyError: string;
  inputError: string;
  limitError: string;
  invalidFile: string;
}

export type PersonalDataScannerKindLabels = Partial<
  Record<SensitiveDataKind, string>
>;

type PersonalDataScannerCopyBundle = {
  ui: PersonalDataScannerCopy;
  labels: PersonalDataScannerKindLabels;
};

const zh: PersonalDataScannerCopyBundle = {
  ui: {
    scan: "扫描个人数据候选",
    loadSample: "载入示例",
    upload: "导入文本文件",
    reset: "重置",
    source: "待扫描文本",
    placeholder: "粘贴文档、日志或导出文本；内容不会上传",
    privacy:
      "扫描完全在当前浏览器进行。报告只包含候选类型和位置，不含命中值、上下文或文件名；源文与结果不进入历史、预设或工作区。",
    boundary:
      "结果仅表示格式候选，不推断身份、所有权、合规状态或数据主体。模式匹配可能误报或漏报，发布前仍需人工复核。",
    results: "无值个人数据候选报告",
    findings: "候选",
    lines: "输入行数",
    bytes: "输入字节",
    noFindings: "未发现受支持的个人数据格式候选。",
    empty: "输入文本后运行扫描。",
    line: "行",
    rule: "规则",
    showing:
      "界面最多显示前 {maxVisible} 项；下载报告包含资源上限内的全部结果。",
    truncated: "报告已在 10,000 项上限处截断。",
    copy: "复制 JSON 报告",
    download: "下载 JSON 报告",
    downloaded: "已开始下载",
    emptyError: "请输入待扫描文本。",
    inputError: "输入无效或包含 NUL 字节。",
    limitError: "输入不能超过 1 MiB 或 100,000 行。",
    invalidFile: "文件必须是 1 MiB 内的有效 UTF-8 文本。",
  },
  labels: {
    email: "电子邮箱候选",
    "payment-card": "支付卡候选",
    "international-phone": "国际电话号码候选",
    ipv4: "IPv4 候选",
  },
};

const en: PersonalDataScannerCopyBundle = {
  ui: {
    scan: "Scan personal data candidates",
    loadSample: "Load sample",
    upload: "Upload text file",
    reset: "Reset",
    source: "Text to scan",
    placeholder:
      "Paste documents, logs, or exported text; content is never uploaded",
    privacy:
      "Scanning stays in this browser. Reports contain only candidate types and positions—never matched values, context, or file names. Source and results are excluded from history, presets, and the workspace.",
    boundary:
      "Results are format candidates only; they do not establish identity, ownership, compliance status, or a data subject. Pattern matching can miss or misclassify data, so review before release.",
    results: "Value-free candidate report",
    findings: "candidates",
    lines: "input lines",
    bytes: "input bytes",
    noFindings: "No supported personal-data format candidates were found.",
    empty: "Enter text, then run the scan.",
    line: "line",
    rule: "rule",
    showing:
      "The UI shows at most {maxVisible} findings. The download includes every finding within the resource limit.",
    truncated: "The report was truncated at the 10,000-finding limit.",
    copy: "Copy JSON report",
    download: "Download JSON report",
    downloaded: "Download started",
    emptyError: "Enter text to scan.",
    inputError: "Input is invalid or contains a NUL byte.",
    limitError: "Input cannot exceed 1 MiB or 100,000 lines.",
    invalidFile: "The file must be valid UTF-8 text within 1 MiB.",
  },
  labels: {
    email: "Email candidate",
    "payment-card": "Payment card candidate",
    "international-phone": "International phone candidate",
    ipv4: "IPv4 candidate",
  },
};

export const personalDataScannerCopyBundle: LocalizedCopy<PersonalDataScannerCopyBundle> =
  { zh, en };

export function personalDataScannerCopyFor(
  locale: Locale,
): PersonalDataScannerCopy {
  return localizedCopy(locale, personalDataScannerCopyBundle).ui;
}

export function personalDataScannerLabelsFor(
  locale: Locale,
): PersonalDataScannerKindLabels {
  return localizedCopy(locale, personalDataScannerCopyBundle).labels;
}
