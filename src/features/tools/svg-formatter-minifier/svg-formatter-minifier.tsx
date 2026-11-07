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
import { svgTextFilePolicy } from "@/lib/tools/svg-safety/file-import";
import { formatSvg } from "@/lib/tools/svg-safety/format";
import {
  maximumSvgInputBytes,
  type FormattedSvg,
  type SvgFormattingMode,
} from "@/lib/tools/svg-safety/types";
import type { ToolError } from "@/lib/tools/types";
import {
  strictTextFileErrorMessage,
  TextFileOverwriteDialog,
  useStrictTextFileImport,
} from "../text/strict-text-file-import";
import { copyText, downloadText } from "../text/text-tool-shared";

const sample = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120">
  <defs>
    <linearGradient id="paint" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" fill="#0891b2" />
      <stop offset="1" fill="#2563eb" />
    </linearGradient>
  </defs>
  <circle cx="60" cy="60" r="48" fill="url(#paint)" />
  <text x="60" y="67" text-anchor="middle" fill="#ffffff" font-size="22">SVG</text>
</svg>`;

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    run: zh ? "处理 SVG" : "Process SVG",
    sample: zh ? "载入示例" : "Load sample",
    upload: zh ? "导入 SVG 文件" : "Upload SVG file",
    reset: zh ? "重置" : "Reset",
    mode: zh ? "输出模式" : "Output mode",
    pretty: zh ? "格式化" : "Pretty",
    minified: zh ? "压缩" : "Minified",
    source: zh ? "SVG 原文" : "SVG source",
    placeholder: zh
      ? "粘贴 SVG；输出一定先经过安全净化"
      : "Paste SVG; output is always sanitized first",
    privacy: zh
      ? "解析、净化和格式转换完全在当前浏览器进行。原文、文件名、文本节点、URL 和结果不进入历史、预设或工作区。"
      : "Parsing, sanitization, and formatting stay in this browser. Source, file names, text nodes, URLs, and results are excluded from history, presets, and the workspace.",
    boundary: zh
      ? "两种模式只消费严格 allowlist 净化结果。格式化在元素型分支增加两个空格缩进；压缩只删除元素间空白，文本分支逐字保留。"
      : "Both modes consume only the strict allowlist result. Pretty mode adds two-space indentation to element-only branches; minified mode removes only inter-element whitespace and preserves text branches verbatim.",
    limits: zh
      ? "最多 2 MiB、50,000 个元素、200,000 个属性、256 层嵌套和 4 MiB 输出。"
      : "Up to 2 MiB, 50,000 elements, 200,000 attributes, 256 levels of nesting, and 4 MiB output.",
    result: zh ? "处理结果" : "Processed result",
    output: zh ? "输出 SVG" : "Output SVG",
    sanitized: zh ? "输出已先净化" : "Output was sanitized first",
    unchanged: zh ? "源内容符合 allowlist" : "Source matched the allowlist",
    removed: zh ? "已移除不允许内容" : "Disallowed content was removed",
    elements: zh ? "移除元素" : "elements removed",
    attributes: zh ? "移除属性" : "attributes removed",
    diagnostics: zh ? "净化诊断" : "Sanitization diagnostics",
    copy: zh ? "复制 SVG" : "Copy SVG",
    download: zh ? "下载 SVG" : "Download SVG",
    copied: zh ? "已复制输出 SVG" : "Output SVG copied",
    copyFailed: zh ? "复制失败" : "Copy failed",
    downloaded: zh ? "已开始下载" : "Download started",
    empty: zh ? "输入 SVG 后运行处理。" : "Enter SVG, then process it.",
    invalidFile: zh
      ? "文件必须是 2 MiB 内的有效 UTF-8 SVG 文本。"
      : "The file must be valid UTF-8 SVG text within 2 MiB.",
  };
}

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  if (error.code === "EMPTY_INPUT") return "请输入 SVG 原文。";
  if (error.code === "LIMIT_EXCEEDED") return "SVG 超过首版资源上限。";
  if (error.path === "mode") return "请选择格式化或压缩模式。";
  if (error.path === "root") return "XML 根元素必须是 SVG。";
  return "SVG 必须是无 NUL、DOCTYPE、ENTITY、处理指令且结构良好的 XML。";
}

export function SvgFormatterMinifier({ locale }: { locale: Locale }) {
  const copy = copyFor(locale);
  const [source, setSource] = React.useState("");
  const [mode, setMode] = React.useState<SvgFormattingMode>("pretty");
  const [result, setResult] = React.useState<FormattedSvg | null>(null);
  const [error, setError] = React.useState<ToolError | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const fileImport = useStrictTextFileImport({
    locale,
    value: source,
    targetLabel: copy.source,
    policy: svgTextFilePolicy,
    maximumBytes: maximumSvgInputBytes,
    errorMessage: (fileError) =>
      fileError === "FILE_TOO_LARGE" ||
      fileError === "INVALID_UTF8" ||
      fileError === "READ_FAILED"
        ? copy.invalidFile
        : strictTextFileErrorMessage(fileError, locale),
    onImport: updateSource,
  });

  function updateSource(value: string) {
    setSource(value);
    setResult(null);
    setError(null);
    fileImport.clearFileError();
  }

  function updateMode(next: SvgFormattingMode) {
    setMode(next);
    setResult(null);
    setError(null);
  }

  function run() {
    const next = formatSvg({ source, mode });
    if (!next.ok) {
      setResult(null);
      setError(next.error);
      return;
    }
    setResult(next.value);
    setError(null);
  }

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-muted/20 flex flex-wrap items-center gap-2 border-b p-3">
        <Button type="button" size="sm" onClick={run}>
          <Play />
          {copy.run}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => updateSource(sample)}
        >
          {copy.sample}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => fileInputRef.current?.click()}
        >
          <FileUp />
          {copy.upload}
        </Button>
        <input
          ref={fileInputRef}
          className="sr-only"
          type="file"
          accept={fileImport.accept}
          aria-label={copy.upload}
          onChange={(event) => void fileImport.upload(event)}
        />
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => updateSource("")}
        >
          <Eraser />
          {copy.reset}
        </Button>
        <div
          className="ml-auto flex items-center gap-1"
          role="group"
          aria-label={copy.mode}
        >
          <Button
            type="button"
            size="sm"
            variant="outline"
            className={
              mode === "pretty"
                ? "border-primary bg-accent text-accent-foreground"
                : undefined
            }
            aria-pressed={mode === "pretty"}
            onClick={() => updateMode("pretty")}
          >
            {copy.pretty}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className={
              mode === "minified"
                ? "border-primary bg-accent text-accent-foreground"
                : undefined
            }
            aria-pressed={mode === "minified"}
            onClick={() => updateMode("minified")}
          >
            {copy.minified}
          </Button>
        </div>
      </div>
      <div className="space-y-1 border-b px-3 py-2 text-xs">
        <p className="flex items-start gap-2 text-emerald-700 dark:text-emerald-300">
          <ShieldCheck className="mt-0.5 size-4 shrink-0" />
          {copy.privacy}
        </p>
        <p className="text-muted-foreground pl-6">{copy.boundary}</p>
        <p className="text-muted-foreground pl-6">{copy.limits}</p>
      </div>
      <div className="block lg:grid lg:flex-1 lg:grid-cols-2 lg:divide-x">
        <section className="flex min-h-96 flex-col gap-2 p-3">
          <label
            htmlFor="svg-formatter-source"
            className="text-xs font-semibold"
          >
            {copy.source}
          </label>
          <Textarea
            id="svg-formatter-source"
            value={source}
            placeholder={copy.placeholder}
            className="min-h-96 flex-1 resize-none font-mono text-xs"
            spellCheck={false}
            aria-invalid={Boolean(error || fileImport.fileError)}
            onChange={(event) => updateSource(event.target.value)}
          />
          {fileImport.fileError ? (
            <p role="alert" className="text-destructive text-sm">
              {fileImport.fileError}
            </p>
          ) : null}
          {error ? (
            <p role="alert" className="text-destructive text-sm">
              {error.message === copy.invalidFile
                ? copy.invalidFile
                : localizedError(error, locale)}
            </p>
          ) : null}
        </section>

        <section className="flex min-h-96 flex-col">
          <div className="bg-muted/35 flex min-h-10 items-center gap-2 border-b px-3 py-2">
            <span className="mr-auto text-xs font-semibold">{copy.result}</span>
            <Button
              size="sm"
              variant="ghost"
              disabled={!result}
              onClick={async () => {
                if (!result) return;
                try {
                  await copyText(result.artifact.content, locale);
                  toast.success(copy.copied);
                } catch {
                  toast.error(copy.copyFailed);
                }
              }}
            >
              <Clipboard />
              {copy.copy}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={!result}
              onClick={() => {
                if (!result) return;
                downloadText(
                  result.artifact.content,
                  result.artifact.fileName,
                  result.artifact.mediaType,
                );
                toast.success(copy.downloaded);
              }}
            >
              <Download />
              {copy.download}
            </Button>
          </div>
          {result ? (
            <div
              className="flex flex-1 flex-col gap-4 overflow-auto p-3"
              data-testid="svg-formatter-result"
            >
              <div className="flex flex-wrap items-center gap-2">
                <strong>{copy.sanitized}</strong>
                <Badge variant="outline">
                  {result.changedBySanitization ? copy.removed : copy.unchanged}
                </Badge>
                <Badge>{mode === "pretty" ? copy.pretty : copy.minified}</Badge>
              </div>
              <dl className="grid grid-cols-2 gap-2 text-center text-xs">
                <Metric
                  label={copy.elements}
                  value={result.analysis.removedElements}
                />
                <Metric
                  label={copy.attributes}
                  value={result.analysis.removedAttributes}
                />
              </dl>
              {result.diagnostics.length ? (
                <div className="space-y-2">
                  <h2 className="text-xs font-semibold">{copy.diagnostics}</h2>
                  <ol className="max-h-48 divide-y overflow-auto rounded-md border">
                    {result.diagnostics.slice(0, 500).map((item, index) => (
                      <li key={`${item.code}-${index}`} className="p-2 text-xs">
                        <code>{item.code}</code>
                        <span className="text-muted-foreground ml-2">
                          {item.path}
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>
              ) : null}
              <div className="space-y-2">
                <h2 className="text-xs font-semibold">{copy.output}</h2>
                <pre
                  className="bg-muted/35 max-h-[32rem] overflow-auto rounded-md border p-3 text-xs"
                  aria-label={copy.output}
                  tabIndex={0}
                >
                  <code>{result.artifact.content}</code>
                </pre>
              </div>
            </div>
          ) : (
            <p className="text-muted-foreground m-auto max-w-md p-6 text-center text-sm">
              {copy.empty}
            </p>
          )}
        </section>
      </div>
      <TextFileOverwriteDialog {...fileImport.overwriteDialogProps} />
    </div>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-md border p-2">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-lg font-semibold">{value}</dd>
    </div>
  );
}
