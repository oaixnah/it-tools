"use client";

import {
  Clipboard,
  Download,
  Eraser,
  FileUp,
  Play,
  ShieldCheck,
} from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { Locale } from "@/lib/i18n/config";
import { readStrictUtf8ConfigFile } from "@/lib/tools/config-diagnostics/file";
import { scanPersonalData } from "@/lib/tools/sensitive-data/scan";
import {
  maximumSensitiveDataInputBytes,
  type PersonalDataScanResult,
  type SensitiveDataKind,
} from "@/lib/tools/sensitive-data/types";
import { copyText, downloadText } from "../text/text-tool-shared";

const maximumVisibleFindings = 500;
const sample = [
  "# Synthetic format examples — not real personal data",
  "Email: demo.person@example.test",
  "Card candidate: 4111 1111 1111 1111",
  "International phone candidate: +44 (20) 7946 0958",
  "IPv4 candidate: 192.0.2.42",
].join("\n");

const labels: Partial<Record<SensitiveDataKind, { en: string; zh: string }>> = {
  email: { en: "Email candidate", zh: "电子邮箱候选" },
  "payment-card": { en: "Payment card candidate", zh: "支付卡候选" },
  "international-phone": {
    en: "International phone candidate",
    zh: "国际电话号码候选",
  },
  ipv4: { en: "IPv4 candidate", zh: "IPv4 候选" },
};

function copyFor(locale: Locale) {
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
      ? `界面最多显示前 ${maximumVisibleFindings} 项；下载报告包含资源上限内的全部结果。`
      : `The UI shows at most ${maximumVisibleFindings} findings. The download includes every finding within the resource limit.`,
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

function localizedError(
  code: string,
  locale: Locale,
  fallback: string,
  path?: string,
) {
  const c = copyFor(locale);
  if (code === "EMPTY_INPUT") return c.emptyError;
  if (code === "LIMIT_EXCEEDED" && path !== "output") return c.limitError;
  if (code === "INVALID_INPUT") return c.inputError;
  return fallback;
}

export function PersonalDataScanner({ locale }: { locale: Locale }) {
  const c = copyFor(locale);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [source, setSource] = React.useState("");
  const [result, setResult] = React.useState<PersonalDataScanResult | null>(
    null,
  );
  const [error, setError] = React.useState<string | null>(null);

  function updateSource(value: string) {
    setSource(value);
    setResult(null);
    setError(null);
  }

  function run() {
    const next = scanPersonalData(source);
    if (!next.ok) {
      setResult(null);
      setError(
        localizedError(
          next.error.code,
          locale,
          next.error.message,
          next.error.path,
        ),
      );
      return;
    }
    setResult(next.value);
    setError(null);
  }

  async function upload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const read = await readStrictUtf8ConfigFile(
      file,
      maximumSensitiveDataInputBytes,
    );
    if (!read.ok) {
      setResult(null);
      setError(c.invalidFile);
      return;
    }
    updateSource(read.text);
  }

  async function copyReport() {
    if (!result) return;
    try {
      await copyText(result.reportJson, locale);
    } catch {
      toast.error(c.copyFailed);
    }
  }

  const findings =
    result?.report.findings.slice(0, maximumVisibleFindings) ?? [];

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-muted/20 flex flex-wrap gap-2 border-b p-3">
        <Button type="button" size="sm" onClick={run}>
          <Play />
          {c.scan}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => updateSource(sample)}
        >
          {c.loadSample}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => fileInputRef.current?.click()}
        >
          <FileUp />
          {c.upload}
        </Button>
        <input
          ref={fileInputRef}
          className="sr-only"
          type="file"
          accept=".txt,.log,.json,.csv,.tsv,text/plain,application/json,text/csv"
          aria-label={c.upload}
          onChange={(event) => void upload(event)}
        />
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => updateSource("")}
        >
          <Eraser />
          {c.reset}
        </Button>
      </div>

      <div className="space-y-1 border-b px-3 py-2 text-xs">
        <p className="flex items-start gap-2 text-emerald-700 dark:text-emerald-300">
          <ShieldCheck className="mt-0.5 size-4 shrink-0" />
          {c.privacy}
        </p>
        <p className="text-muted-foreground pl-6">{c.boundary}</p>
      </div>

      <div className="grid flex-1 lg:grid-cols-2 lg:divide-x">
        <section className="flex min-h-96 flex-col gap-3 p-3">
          <label
            htmlFor="personal-data-scanner-source"
            className="text-xs font-semibold"
          >
            {c.source}
          </label>
          <Textarea
            id="personal-data-scanner-source"
            value={source}
            placeholder={c.placeholder}
            className="min-h-80 flex-1 resize-none font-mono text-xs"
            spellCheck={false}
            onChange={(event) => updateSource(event.target.value)}
          />
          {error ? (
            <p
              role="alert"
              className="border-destructive/40 bg-destructive/5 text-destructive rounded-md border p-3 text-xs"
            >
              {error}
            </p>
          ) : null}
        </section>

        <section className="flex min-h-96 flex-col gap-4 p-3">
          <h2 className="text-xs font-semibold">{c.results}</h2>
          {result ? (
            <div
              className="flex flex-1 flex-col gap-4"
              data-testid="personal-data-scan-result"
            >
              <div className="grid grid-cols-3 gap-2">
                {[
                  [c.findings, result.report.findingCount],
                  [c.lines, result.report.lineCount],
                  [c.bytes, result.report.inputBytes],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-md border p-2">
                    <p className="text-muted-foreground text-[11px]">{label}</p>
                    <p className="mt-1 text-lg font-semibold">{value}</p>
                  </div>
                ))}
              </div>
              {findings.length ? (
                <ol className="divide-y rounded-md border">
                  {findings.map((finding) => (
                    <li
                      key={finding.id}
                      className="space-y-1 px-3 py-2 text-xs"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold">
                          {labels[finding.kind]?.[locale] ?? finding.kind}
                        </span>
                        <Badge variant="outline">{finding.confidence}</Badge>
                        <span className="text-muted-foreground">
                          {c.line} {finding.startLine}:{finding.startColumn}–
                          {finding.endLine}:{finding.endColumn}
                        </span>
                      </div>
                      <p className="text-muted-foreground">
                        {c.rule}: <code>{finding.rule}</code>
                      </p>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-muted-foreground rounded-md border p-3 text-sm">
                  {c.noFindings}
                </p>
              )}
              {result.report.findingCount > maximumVisibleFindings ? (
                <p className="text-muted-foreground text-xs">{c.showing}</p>
              ) : null}
              {result.report.truncated ? (
                <p className="text-xs text-amber-700 dark:text-amber-300">
                  {c.truncated}
                </p>
              ) : null}
              <div className="mt-auto flex flex-wrap gap-2 border-t pt-3">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void copyReport()}
                >
                  <Clipboard />
                  {c.copy}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    downloadText(
                      result.reportJson,
                      result.fileName,
                      "application/json;charset=utf-8",
                    );
                    toast.success(c.downloaded);
                  }}
                >
                  <Download />
                  {c.download}
                </Button>
              </div>
            </div>
          ) : (
            <p className="text-muted-foreground text-sm">{c.empty}</p>
          )}
        </section>
      </div>
    </div>
  );
}
