"use client";

import type { Locale } from "@/lib/i18n/config";
import { scanSecrets } from "@/lib/tools/sensitive-data/scan";
import type { SensitiveDataKind } from "@/lib/tools/sensitive-data/types";
import type { StrictTextFilePolicy } from "@/lib/tools/text/file-import";
import {
  maximumVisibleSensitiveDataFindings,
  SensitiveDataScanner,
  type SensitiveDataScannerCopy,
} from "../sensitive-data-scanner/sensitive-data-scanner";

const sample = [
  "# Synthetic examples — not real credentials",
  "Authorization: Bearer demo-bearer-token-123456",
  'API_TOKEN="demo-assigned-secret-456"',
  "connect(postgresql://demo:demo-password@example.test/app)",
  "JWT=eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJkZW1vIn0.demo-signature",
].join("\n");

const labels: Partial<Record<SensitiveDataKind, Record<Locale, string>>> = {
  "private-key": { en: "Private key PEM", zh: "私钥 PEM" },
  "bearer-token": { en: "Bearer token", zh: "Bearer Token" },
  "sensitive-assignment": { en: "Sensitive assignment", zh: "敏感名称赋值" },
  "credential-uri": { en: "URI password", zh: "URI 密码" },
  jwt: { en: "Compact JWT candidate", zh: "紧凑 JWT 候选" },
};

const filePolicy = {
  extensions: [".txt", ".log", ".json", ".env", ".yaml", ".yml"],
  mimeTypes: [
    "text/plain",
    "application/json",
    "application/yaml",
    "text/yaml",
  ],
} as const satisfies StrictTextFilePolicy;

function copyFor(locale: Locale): SensitiveDataScannerCopy & {
  findings: string;
  high: string;
  candidates: string;
} {
  const zh = locale === "zh";
  return {
    scan: zh ? "扫描 Secret" : "Scan for secrets",
    loadSample: zh ? "载入示例" : "Load sample",
    upload: zh ? "导入文本文件" : "Upload text file",
    reset: zh ? "重置" : "Reset",
    source: zh ? "待扫描文本" : "Text to scan",
    placeholder: zh
      ? "粘贴 URL、配置、日志或代码；内容不会上传"
      : "Paste URLs, config, logs, or code; content is never uploaded",
    privacy: zh
      ? "扫描完全在当前浏览器进行。报告只包含类型和位置，不含命中值、上下文或文件名；源文与结果不进入历史、预设或工作区。"
      : "Scanning stays in this browser. Reports contain only types and positions—never matched values, context, or file names. Source and results are excluded from history, presets, and the workspace.",
    boundary: zh
      ? "模式匹配可能误报或漏报，不能证明内容真实敏感或已经安全；发布前仍需人工复核。"
      : "Pattern matching can produce false positives and false negatives. It cannot prove content is sensitive or safe; review before release.",
    results: zh ? "无值扫描报告" : "Value-free scan report",
    findings: zh ? "发现" : "findings",
    high: zh ? "高置信" : "high confidence",
    candidates: zh ? "候选" : "candidates",
    noFindings: zh
      ? "未发现受支持的 Secret 模式。"
      : "No supported secret patterns were found.",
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

export function SecretScanner({ locale }: { locale: Locale }) {
  const copy = copyFor(locale);
  return (
    <SensitiveDataScanner
      locale={locale}
      copy={copy}
      sample={sample}
      sourceId="secret-scanner-source"
      resultTestId="secret-scan-result"
      filePolicy={filePolicy}
      labels={labels}
      scan={scanSecrets}
      metrics={(report) => {
        const high = report.findings.filter(
          (finding) => finding.confidence === "high",
        ).length;
        return [
          [copy.findings, report.findingCount],
          [copy.high, high],
          [copy.candidates, report.findingCount - high],
        ];
      }}
    />
  );
}
