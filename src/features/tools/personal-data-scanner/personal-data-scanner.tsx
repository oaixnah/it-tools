"use client";

import type { Locale } from "@/lib/i18n/config";
import { scanPersonalData } from "@/lib/tools/sensitive-data/scan";
import type { SensitiveDataKind } from "@/lib/tools/sensitive-data/types";
import type { StrictTextFilePolicy } from "@/lib/tools/text/file-import";
import {
  maximumVisibleSensitiveDataFindings,
  SensitiveDataScanner,
  type SensitiveDataScannerCopy,
} from "../sensitive-data-scanner/sensitive-data-scanner";

const sample = [
  "# Synthetic format examples — not real personal data",
  "Email: demo.person@example.test",
  "Card candidate: 4111 1111 1111 1111",
  "International phone candidate: +44 (20) 7946 0958",
  "IPv4 candidate: 192.0.2.42",
].join("\n");

const labels: Partial<Record<SensitiveDataKind, Record<Locale, string>>> = {
  email: { en: "Email candidate", zh: "电子邮箱候选" },
  "payment-card": { en: "Payment card candidate", zh: "支付卡候选" },
  "international-phone": {
    en: "International phone candidate",
    zh: "国际电话号码候选",
  },
  ipv4: { en: "IPv4 candidate", zh: "IPv4 候选" },
};

const filePolicy = {
  extensions: [".txt", ".log", ".json", ".csv", ".tsv"],
  mimeTypes: [
    "text/plain",
    "application/json",
    "text/csv",
    "text/tab-separated-values",
  ],
} as const satisfies StrictTextFilePolicy;

function copyFor(locale: Locale): SensitiveDataScannerCopy & {
  findings: string;
  lines: string;
  bytes: string;
} {
  const zh = locale === "zh";
  return {
    scan: zh ? "扫描个人数据候选" : "Scan personal data candidates",
    loadSample: zh ? "载入示例" : "Load sample",
    upload: zh ? "导入文本文件" : "Upload text file",
    reset: zh ? "重置" : "Reset",
    source: zh ? "待扫描文本" : "Text to scan",
    placeholder: zh
      ? "粘贴文档、日志或导出文本；内容不会上传"
      : "Paste documents, logs, or exported text; content is never uploaded",
    privacy: zh
      ? "扫描完全在当前浏览器进行。报告只包含候选类型和位置，不含命中值、上下文或文件名；源文与结果不进入历史、预设或工作区。"
      : "Scanning stays in this browser. Reports contain only candidate types and positions—never matched values, context, or file names. Source and results are excluded from history, presets, and the workspace.",
    boundary: zh
      ? "结果仅表示格式候选，不推断身份、所有权、合规状态或数据主体。模式匹配可能误报或漏报，发布前仍需人工复核。"
      : "Results are format candidates only; they do not establish identity, ownership, compliance status, or a data subject. Pattern matching can miss or misclassify data, so review before release.",
    results: zh ? "无值个人数据候选报告" : "Value-free candidate report",
    findings: zh ? "候选" : "candidates",
    lines: zh ? "输入行数" : "input lines",
    bytes: zh ? "输入字节" : "input bytes",
    noFindings: zh
      ? "未发现受支持的个人数据格式候选。"
      : "No supported personal-data format candidates were found.",
    empty: zh ? "输入文本后运行扫描。" : "Enter text, then run the scan.",
    line: zh ? "行" : "line",
    rule: zh ? "规则" : "rule",
    showing: zh
      ? `界面最多显示前 ${maximumVisibleSensitiveDataFindings} 项；下载报告包含资源上限内的全部结果。`
      : `The UI shows at most ${maximumVisibleSensitiveDataFindings} findings. The download includes every finding within the resource limit.`,
    truncated: zh
      ? "报告已在 10,000 项上限处截断。"
      : "The report was truncated at the 10,000-finding limit.",
    copy: zh ? "复制 JSON 报告" : "Copy JSON report",
    download: zh ? "下载 JSON 报告" : "Download JSON report",
    copyFailed: zh ? "复制失败" : "Copy failed",
    downloaded: zh ? "已开始下载" : "Download started",
    emptyError: zh ? "请输入待扫描文本。" : "Enter text to scan.",
    inputError: zh
      ? "输入无效或包含 NUL 字节。"
      : "Input is invalid or contains a NUL byte.",
    limitError: zh
      ? "输入不能超过 1 MiB 或 100,000 行。"
      : "Input cannot exceed 1 MiB or 100,000 lines.",
    invalidFile: zh
      ? "文件必须是 1 MiB 内的有效 UTF-8 文本。"
      : "The file must be valid UTF-8 text within 1 MiB.",
  };
}

export function PersonalDataScanner({ locale }: { locale: Locale }) {
  const copy = copyFor(locale);
  return (
    <SensitiveDataScanner
      locale={locale}
      copy={copy}
      sample={sample}
      sourceId="personal-data-scanner-source"
      resultTestId="personal-data-scan-result"
      filePolicy={filePolicy}
      labels={labels}
      scan={scanPersonalData}
      metrics={(report) => [
        [copy.findings, report.findingCount],
        [copy.lines, report.lineCount],
        [copy.bytes, report.inputBytes],
      ]}
    />
  );
}
