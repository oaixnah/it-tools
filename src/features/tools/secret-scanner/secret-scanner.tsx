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
import { scanSecrets } from "@/lib/tools/sensitive-data/scan";
import {
  maximumSensitiveDataInputBytes,
  type SecretScanResult,
  type SensitiveDataKind,
} from "@/lib/tools/sensitive-data/types";
import { copyText, downloadText } from "../text/text-tool-shared";

const maximumVisibleFindings = 500;
const sample = [
  "# Synthetic examples — not real credentials",
  "Authorization: Bearer demo-bearer-token-123456",
  'API_TOKEN="demo-assigned-secret-456"',
  "connect(postgresql://demo:demo-password@example.test/app)",
  "JWT=eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJkZW1vIn0.demo-signature",
].join("\n");

const labels: Record<SensitiveDataKind, { en: string; zh: string }> = {
  "private-key": { en: "Private key PEM", zh: "私钥 PEM" },
  "bearer-token": { en: "Bearer token", zh: "Bearer Token" },
  "sensitive-assignment": { en: "Sensitive assignment", zh: "敏感名称赋值" },
  "credential-uri": { en: "URI password", zh: "URI 密码" },
  jwt: { en: "Compact JWT candidate", zh: "紧凑 JWT 候选" },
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
      ? `界面最多显示前 ${maximumVisibleFindings} 项；下载报告包含资源上限内的全部结果。`
      : `The UI shows at most ${maximumVisibleFindings} findings. The download includes every finding within the resource limit.`,
    truncated: zh
      ? "报告已在 10,000 项上限处截断。"
      : "The report was truncated at the 10,000-finding limit.",
    copy: zh ? "复制 JSON 报告" : "Copy JSON report",
    download: zh ? "下载 JSON 报告" : "Download JSON report",
    copied: zh ? "已复制无值报告" : "Value-free report copied",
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

export function SecretScanner({ locale }: { locale: Locale }) {
  const c = copyFor(locale);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [source, setSource] = React.useState("");
  const [result, setResult] = React.useState<SecretScanResult | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  function updateSource(value: string) {
    setSource(value);
    setResult(null);
    setError(null);
  }

  function run() {
    const next = scanSecrets(source);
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
  const highCount =
    result?.report.findings.filter((item) => item.confidence === "high")
      .length ?? 0;
  const candidateCount = (result?.report.findingCount ?? 0) - highCount;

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
          accept=".txt,.log,.json,.env,.yaml,.yml,text/plain,application/json"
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
            htmlFor="secret-scanner-source"
            className="text-xs font-semibold"
          >
            {c.source}
          </label>
          <Textarea
            id="secret-scanner-source"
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
              data-testid="secret-scan-result"
            >
              <div className="grid grid-cols-3 gap-2">
                {[
                  [c.findings, result.report.findingCount],
                  [c.high, highCount],
                  [c.candidates, candidateCount],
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
                          {labels[finding.kind][locale]}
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
