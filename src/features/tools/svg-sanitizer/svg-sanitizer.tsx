"use client";

import {
  Clipboard,
  Download,
  Eraser,
  Eye,
  FileJson2,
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
import { sanitizeSvg } from "@/lib/tools/svg-safety/sanitize";
import { svgTextFilePolicy } from "@/lib/tools/svg-safety/file-import";
import {
  maximumSvgDiagnostics,
  maximumSvgInputBytes,
  type SanitizedSvg,
} from "@/lib/tools/svg-safety/types";
import type { ToolError } from "@/lib/tools/types";
import {
  strictTextFileErrorMessage,
  TextFileOverwriteDialog,
  useStrictTextFileImport,
} from "../text/strict-text-file-import";
import { copyText, downloadText } from "../text/text-tool-shared";

const maximumVisibleDiagnostics = 500;
const sample = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="160" height="160">
  <defs>
    <linearGradient id="paint" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" fill="#2563eb" />
      <stop offset="1" fill="#7c3aed" />
    </linearGradient>
  </defs>
  <rect x="16" y="16" width="128" height="128" rx="28" fill="url(#paint)" />
  <path d="M48 82L70 104L114 56" fill="none" stroke="#ffffff" stroke-width="12" stroke-linecap="round" stroke-linejoin="round" />
</svg>`;

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    sanitize: zh ? "净化 SVG" : "Sanitize SVG",
    sample: zh ? "载入示例" : "Load sample",
    upload: zh ? "导入 SVG 文件" : "Upload SVG file",
    reset: zh ? "重置" : "Reset",
    source: zh ? "SVG 原文" : "SVG source",
    placeholder: zh
      ? "粘贴 SVG；只有净化结果会被预览"
      : "Paste SVG; only the sanitized result will be previewed",
    privacy: zh
      ? "解析和净化完全在当前浏览器进行。原文、文件名、文本节点、URL 和结果不进入历史、预设或工作区。"
      : "Parsing and sanitization stay in this browser. Source, file names, text nodes, URLs, and results are excluded from history, presets, and the workspace.",
    boundary: zh
      ? "预览只加载重新构建的 allowlist SVG。首版移除 CSS/style、脚本、foreignObject、事件、外部或 data 引用、动画、滤镜和未知内容；这不等同于证明原文件可信。"
      : "Preview loads only the rebuilt allowlist SVG. Version one removes CSS/style, scripts, foreignObject, events, external or data references, animation, filters, and unknown content. This does not prove the original file is trustworthy.",
    limits: zh
      ? "最多 2 MiB、50,000 个元素、200,000 个属性和 256 层嵌套。"
      : "Up to 2 MiB, 50,000 elements, 200,000 attributes, and 256 levels of nesting.",
    result: zh ? "净化结果" : "Sanitized result",
    preview: zh ? "安全预览" : "Safe preview",
    output: zh ? "净化 SVG" : "Sanitized SVG",
    safe: zh ? "已按首版策略净化" : "Sanitized by the version-one policy",
    unchanged: zh ? "未发现需移除内容" : "No removals were required",
    changed: zh ? "已移除不允许内容" : "Disallowed content was removed",
    elements: zh ? "移除元素" : "elements removed",
    attributes: zh ? "移除属性" : "attributes removed",
    comments: zh ? "移除注释" : "comments removed",
    diagnostics: zh ? "移除诊断" : "Removal diagnostics",
    noDiagnostics: zh ? "没有移除诊断。" : "No removal diagnostics.",
    showing: zh
      ? `界面最多显示前 ${maximumVisibleDiagnostics} 项；报告最多保留 ${maximumSvgDiagnostics} 项。`
      : `The UI shows the first ${maximumVisibleDiagnostics} items; the report retains up to ${maximumSvgDiagnostics}.`,
    copySvg: zh ? "复制 SVG" : "Copy SVG",
    downloadSvg: zh ? "下载 SVG" : "Download SVG",
    downloadReport: zh ? "下载报告" : "Download report",
    copied: zh ? "已复制净化 SVG" : "Sanitized SVG copied",
    copyFailed: zh ? "复制失败" : "Copy failed",
    downloaded: zh ? "已开始下载" : "Download started",
    empty: zh ? "输入 SVG 后运行净化。" : "Enter SVG, then run sanitization.",
    invalidFile: zh
      ? "文件必须是 2 MiB 内的有效 UTF-8 SVG 文本。"
      : "The file must be valid UTF-8 SVG text within 2 MiB.",
  };
}

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  if (error.code === "EMPTY_INPUT") return "请输入 SVG 原文。";
  if (error.code === "LIMIT_EXCEEDED")
    return "SVG 超过 2 MiB、50,000 个元素、200,000 个属性、256 层嵌套或 4 MiB 输出限制。";
  if (error.path === "root") return "XML 根元素必须是 SVG。";
  return "SVG 必须是无 NUL、DOCTYPE、ENTITY、处理指令且结构良好的 XML。";
}

function usePreviewUrl(result: SanitizedSvg | null) {
  const [url, setUrl] = React.useState("");
  React.useEffect(() => {
    if (!result) {
      setUrl("");
      return;
    }
    const next = URL.createObjectURL(
      new Blob([result.svg.content], { type: result.svg.mediaType }),
    );
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [result]);
  return url;
}

export function SvgSanitizer({ locale }: { locale: Locale }) {
  const copy = copyFor(locale);
  const [source, setSource] = React.useState("");
  const [result, setResult] = React.useState<SanitizedSvg | null>(null);
  const [error, setError] = React.useState<ToolError | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const previewUrl = usePreviewUrl(result);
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

  function run() {
    const next = sanitizeSvg(source);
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
      <div className="bg-muted/20 flex flex-wrap gap-2 border-b p-3">
        <Button type="button" size="sm" onClick={run}>
          <Play />
          {copy.sanitize}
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
            htmlFor="svg-sanitizer-source"
            className="text-xs font-semibold"
          >
            {copy.source}
          </label>
          <Textarea
            id="svg-sanitizer-source"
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
            <span className="mr-auto flex items-center gap-2 text-xs font-semibold">
              <Eye className="size-4" />
              {copy.result}
            </span>
            <Button
              size="sm"
              variant="ghost"
              disabled={!result}
              onClick={async () => {
                if (!result) return;
                try {
                  await copyText(result.svg.content, locale);
                  toast.success(copy.copied);
                } catch {
                  toast.error(copy.copyFailed);
                }
              }}
            >
              <Clipboard />
              {copy.copySvg}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={!result}
              onClick={() => {
                if (!result) return;
                downloadText(
                  result.svg.content,
                  result.svg.fileName,
                  result.svg.mediaType,
                );
                toast.success(copy.downloaded);
              }}
            >
              <Download />
              {copy.downloadSvg}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={!result}
              onClick={() => {
                if (!result) return;
                downloadText(
                  result.report.content,
                  result.report.fileName,
                  result.report.mediaType,
                );
                toast.success(copy.downloaded);
              }}
            >
              <FileJson2 />
              {copy.downloadReport}
            </Button>
          </div>
          {result ? (
            <div
              className="flex flex-1 flex-col gap-4 overflow-auto p-3"
              data-testid="svg-sanitizer-result"
            >
              <div className="flex flex-wrap items-center gap-2">
                <strong>{copy.safe}</strong>
                <Badge variant="outline">
                  {result.changed ? copy.changed : copy.unchanged}
                </Badge>
              </div>
              <dl className="grid grid-cols-3 gap-2 text-center text-xs">
                <Metric
                  label={copy.elements}
                  value={result.analysis.removedElements}
                />
                <Metric
                  label={copy.attributes}
                  value={result.analysis.removedAttributes}
                />
                <Metric
                  label={copy.comments}
                  value={result.analysis.removedComments}
                />
              </dl>
              <div className="space-y-2">
                <h2 className="flex items-center gap-2 text-xs font-semibold">
                  <Eye className="size-4" />
                  {copy.preview}
                </h2>
                <div className="flex min-h-48 items-center justify-center overflow-hidden rounded-md border bg-[linear-gradient(45deg,var(--muted)_25%,transparent_25%,transparent_75%,var(--muted)_75%),linear-gradient(45deg,var(--muted)_25%,transparent_25%,transparent_75%,var(--muted)_75%)] bg-[length:24px_24px] bg-[position:0_0,12px_12px] p-4">
                  {previewUrl ? (
                    <img
                      src={previewUrl}
                      alt={copy.preview}
                      className="max-h-72 max-w-full"
                      referrerPolicy="no-referrer"
                    />
                  ) : null}
                </div>
              </div>
              <div className="space-y-2">
                <h2 className="text-xs font-semibold">{copy.diagnostics}</h2>
                {result.diagnostics.length ? (
                  <ol className="max-h-56 divide-y overflow-auto rounded-md border">
                    {result.diagnostics
                      .slice(0, maximumVisibleDiagnostics)
                      .map((item, index) => (
                        <li
                          key={`${item.code}-${index}`}
                          className="p-2 text-xs"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <code>{item.code}</code>
                            <span className="text-muted-foreground">
                              {item.path}
                            </span>
                          </div>
                          <p className="mt-1">{item.message}</p>
                        </li>
                      ))}
                  </ol>
                ) : (
                  <p className="text-muted-foreground text-xs">
                    {copy.noDiagnostics}
                  </p>
                )}
                <p className="text-muted-foreground text-xs">{copy.showing}</p>
              </div>
              <div className="space-y-2">
                <h2 className="text-xs font-semibold">{copy.output}</h2>
                <pre
                  className="bg-muted/35 max-h-80 overflow-auto rounded-md border p-3 text-xs"
                  aria-label={copy.output}
                  tabIndex={0}
                >
                  <code>{result.svg.content}</code>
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
