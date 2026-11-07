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
import { redactSensitiveData } from "@/lib/tools/sensitive-data/scan";
import {
  maximumSensitiveDataInputBytes,
  type SensitiveDataKind,
  type SensitiveDataRedactionResult,
} from "@/lib/tools/sensitive-data/types";
import type { StrictTextFilePolicy } from "@/lib/tools/text/file-import";
import {
  TextFileOverwriteDialog,
  useStrictTextFileImport,
} from "../text/strict-text-file-import";
import { copyText, downloadText } from "../text/text-tool-shared";

const sample = [
  "# Synthetic examples — not real secrets or personal data",
  "Authorization: Bearer demo-bearer-token-123456",
  'API_TOKEN="demo-assigned-secret-456"',
  "Owner: demo.person@example.test",
  "Card candidate: 4111 1111 1111 1111",
  "Source IP: 192.0.2.42",
].join("\n");

const labels: Record<SensitiveDataKind, { en: string; zh: string }> = {
  "private-key": { en: "Private key", zh: "私钥" },
  "bearer-token": { en: "Bearer token", zh: "Bearer Token" },
  "sensitive-assignment": { en: "Sensitive assignment", zh: "敏感赋值" },
  "credential-uri": { en: "URI password", zh: "URI 密码" },
  jwt: { en: "JWT", zh: "JWT" },
  email: { en: "Email candidate", zh: "电子邮箱候选" },
  "payment-card": { en: "Payment card candidate", zh: "支付卡候选" },
  "international-phone": {
    en: "International phone candidate",
    zh: "国际电话号码候选",
  },
  ipv4: { en: "IPv4 candidate", zh: "IPv4 候选" },
};

const filePolicy = {
  extensions: [
    ".txt",
    ".log",
    ".json",
    ".csv",
    ".tsv",
    ".env",
    ".yaml",
    ".yml",
  ],
  mimeTypes: [
    "text/plain",
    "application/json",
    "text/csv",
    "text/tab-separated-values",
    "application/yaml",
    "text/yaml",
  ],
} as const satisfies StrictTextFilePolicy;

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    redact: zh ? "脱敏文本" : "Redact text",
    loadSample: zh ? "载入示例" : "Load sample",
    upload: zh ? "导入文本文件" : "Upload text file",
    reset: zh ? "重置" : "Reset",
    source: zh ? "源文本" : "Source text",
    output: zh ? "脱敏文本" : "Redacted text",
    placeholder: zh
      ? "粘贴需要脱敏的配置、日志、文档或代码；内容不会上传"
      : "Paste config, logs, documents, or code to redact; content is never uploaded",
    privacy: zh
      ? "处理完全在当前浏览器进行。只生成不可逆类型占位符，不生成映射；源文、命中值和脱敏结果不进入历史、预设或工作区。"
      : "Processing stays in this browser. It creates irreversible type placeholders without a mapping; source, matched values, and redacted output are excluded from history, presets, and the workspace.",
    boundary: zh
      ? "自动模式可能误报或漏报，脱敏结果仍可能包含未支持的敏感内容；分享或发布前必须人工复核。"
      : "Automated patterns can miss or misclassify data, so redacted output may still contain unsupported sensitive content. Review it before sharing or release.",
    replacements: zh ? "替换数" : "replacements",
    inputBytes: zh ? "输入字节" : "input bytes",
    outputBytes: zh ? "输出字节" : "output bytes",
    noReplacements: zh
      ? "未发现受支持的模式；输出与输入相同。"
      : "No supported patterns were found; output matches the input.",
    summary: zh ? "替换类型" : "Replacement types",
    copy: zh ? "复制脱敏文本" : "Copy redacted text",
    download: zh ? "下载脱敏文本" : "Download redacted text",
    copyFailed: zh ? "复制失败" : "Copy failed",
    downloaded: zh ? "已开始下载" : "Download started",
    empty: zh ? "输入文本后运行脱敏。" : "Enter text, then run redaction.",
    emptyError: zh ? "请输入待脱敏文本。" : "Enter text to redact.",
    inputError: zh
      ? "输入无效或包含 NUL 字节。"
      : "Input is invalid or contains a NUL byte.",
    limitError: zh
      ? "输入不能超过 1 MiB、100,000 行或 10,000 个命中；输出不能超过 2 MiB。"
      : "Input cannot exceed 1 MiB, 100,000 lines, or 10,000 findings; output cannot exceed 2 MiB.",
    invalidFile: zh
      ? "文件必须是 1 MiB 内的有效 UTF-8 文本。"
      : "The file must be valid UTF-8 text within 1 MiB.",
  };
}

function localizedError(code: string, locale: Locale, fallback: string) {
  const c = copyFor(locale);
  if (code === "EMPTY_INPUT") return c.emptyError;
  if (code === "LIMIT_EXCEEDED") return c.limitError;
  if (code === "INVALID_INPUT") return c.inputError;
  return fallback;
}

export function TextRedactor({ locale }: { locale: Locale }) {
  const c = copyFor(locale);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [source, setSource] = React.useState("");
  const [result, setResult] =
    React.useState<SensitiveDataRedactionResult | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const fileImport = useStrictTextFileImport({
    locale,
    value: source,
    targetLabel: c.source,
    policy: filePolicy,
    maximumBytes: maximumSensitiveDataInputBytes,
    errorMessage: () => c.invalidFile,
    onImport: updateSource,
  });

  function updateSource(value: string) {
    setSource(value);
    setResult(null);
    setError(null);
    fileImport.clearFileError();
  }

  function run() {
    const next = redactSensitiveData(source);
    if (!next.ok) {
      setResult(null);
      setError(localizedError(next.error.code, locale, next.error.message));
      return;
    }
    setResult(next.value);
    setError(null);
  }

  async function copyOutput() {
    if (!result) return;
    try {
      await copyText(result.redactedText, locale);
    } catch {
      toast.error(c.copyFailed);
    }
  }

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-muted/20 flex flex-wrap gap-2 border-b p-3">
        <Button type="button" size="sm" onClick={run}>
          <Play />
          {c.redact}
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
          accept={fileImport.accept}
          aria-label={c.upload}
          onChange={(event) => void fileImport.upload(event)}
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
            htmlFor="text-redactor-source"
            className="text-xs font-semibold"
          >
            {c.source}
          </label>
          <Textarea
            id="text-redactor-source"
            value={source}
            placeholder={c.placeholder}
            className="min-h-80 flex-1 resize-none font-mono text-xs"
            spellCheck={false}
            onChange={(event) => updateSource(event.target.value)}
          />
          {fileImport.fileError ? (
            <p
              role="alert"
              className="border-destructive/40 bg-destructive/5 text-destructive rounded-md border p-3 text-xs"
            >
              {fileImport.fileError}
            </p>
          ) : null}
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
          <h2 className="text-xs font-semibold">{c.output}</h2>
          {result ? (
            <div
              className="flex flex-1 flex-col gap-4"
              data-testid="text-redactor-result"
            >
              <div className="grid grid-cols-3 gap-2">
                {[
                  [c.replacements, result.findingCount],
                  [c.inputBytes, result.inputBytes],
                  [c.outputBytes, result.outputBytes],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-md border p-2">
                    <p className="text-muted-foreground text-[11px]">{label}</p>
                    <p className="mt-1 text-lg font-semibold">{value}</p>
                  </div>
                ))}
              </div>
              {result.findingCount === 0 ? (
                <p className="text-muted-foreground text-xs">
                  {c.noReplacements}
                </p>
              ) : (
                <div className="space-y-2">
                  <p className="text-muted-foreground text-xs">{c.summary}</p>
                  <div className="flex flex-wrap gap-2">
                    {Object.entries(result.counts).map(([kind, count]) => (
                      <Badge key={kind} variant="outline">
                        {labels[kind as SensitiveDataKind][locale]} · {count}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
              <Textarea
                id="text-redactor-output"
                aria-label={c.output}
                value={result.redactedText}
                className="min-h-64 flex-1 resize-none font-mono text-xs"
                readOnly
                spellCheck={false}
              />
              <div className="mt-auto flex flex-wrap gap-2 border-t pt-3">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void copyOutput()}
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
                      result.redactedText,
                      result.fileName,
                      "text/plain;charset=utf-8",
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
      <TextFileOverwriteDialog {...fileImport.overwriteDialogProps} />
    </div>
  );
}
