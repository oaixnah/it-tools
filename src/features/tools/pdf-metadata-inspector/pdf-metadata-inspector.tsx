"use client";

import {
  Clipboard,
  Download,
  FileJson2,
  FileUp,
  Play,
  ShieldCheck,
  Square,
  Trash2,
} from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { Locale } from "@/lib/i18n/config";
import {
  maximumPdfFileBytes,
  type PdfMetadataInspectResult,
  type PdfMetadataInspectWorkerRequest,
} from "@/lib/tools/pdf-pages/types";
import type { ToolError, ToolExecutor } from "@/lib/tools/types";
import { useToolFileInput } from "@/components/layout/tool-workspace-provider";
import { pdfMetadataInspectWorkerExecutor } from "../pdf-pages-worker-executor";
import { copyText, downloadText } from "../text/text-tool-shared";

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    choose: zh ? "选择 PDF" : "Choose PDF",
    replace: zh ? "更换 PDF" : "Replace PDF",
    inspect: zh ? "检查元数据" : "Inspect metadata",
    cancel: zh ? "取消" : "Cancel",
    clear: zh ? "清空" : "Clear",
    copy: zh ? "复制 JSON" : "Copy JSON",
    download: zh ? "下载 JSON 报告" : "Download JSON report",
    copied: zh ? "已复制" : "Copied",
    downloaded: zh ? "已开始下载" : "Download started",
    copyFailed: zh ? "复制失败" : "Copy failed",
    inputTitle: zh ? "源 PDF" : "Source PDF",
    inputDescription: zh
      ? "只读检查标准文档信息和目录 XMP 元数据是否存在。"
      : "Read standard document information and detect catalog XMP metadata without modifying the PDF.",
    empty: zh ? "选择一个 PDF 开始检查。" : "Choose one PDF to inspect.",
    privacy: zh
      ? "PDF 可从兼容工具在当前应用内存中接收；文件、文件名和元数据不上传、不记录，也不持久化。"
      : "A PDF can arrive from a compatible tool through current app memory. The file, file name, and metadata are never uploaded, logged, or persisted.",
    limits: zh
      ? "单文件 25 MiB、最多 2,000 页、60 秒；加密或损坏的 PDF 会被拒绝。"
      : "25 MiB, 2,000 pages, and 60 seconds. Encrypted or malformed PDFs are rejected.",
    resultTitle: zh ? "元数据报告" : "Metadata report",
    resultDescription: zh
      ? "固定输出 pdf-metadata-report.json；只报告标准 Info 字段与 XMP 存在性，不是法证扫描。"
      : "Produces pdf-metadata-report.json. It reports standard Info fields and XMP presence, not a forensic scan.",
    noResult: zh
      ? "检查完成后在这里查看报告。"
      : "Inspect a PDF to view its report here.",
    pages: zh ? "页" : "pages",
    xmp: zh ? "目录 XMP" : "Catalog XMP",
    present: zh ? "存在" : "present",
    absent: zh ? "未发现" : "not found",
    none: zh ? "未设置" : "Not set",
    fileTooLarge: zh
      ? "PDF 不能超过 25 MiB。"
      : "The PDF must not exceed 25 MiB.",
    fields: {
      title: zh ? "标题" : "Title",
      author: zh ? "作者" : "Author",
      subject: zh ? "主题" : "Subject",
      keywords: zh ? "关键词" : "Keywords",
      creator: "Creator",
      producer: "Producer",
      creationDate: zh ? "创建日期" : "Creation date",
      modificationDate: zh ? "修改日期" : "Modification date",
    },
  };
}

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  if (error.code === "CANCELLED") return "PDF 元数据检查已取消。";
  if (error.path === "timeout") return "PDF 元数据检查超过 60 秒安全时限。";
  if (error.path === "output") return "元数据报告超过输出上限。";
  if (error.path === "file") return "请选择有效、未加密且在资源上限内的 PDF。";
  return "无法检查所选 PDF 的元数据。";
}

export function PdfMetadataInspector({
  locale,
  executor = pdfMetadataInspectWorkerExecutor,
}: {
  locale: Locale;
  executor?: ToolExecutor<
    PdfMetadataInspectWorkerRequest,
    PdfMetadataInspectResult
  >;
}) {
  const copy = copyFor(locale);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const controllerRef = React.useRef<AbortController | null>(null);
  const [file, setFile] = React.useState<File | null>(null);
  const [result, setResult] = React.useState<PdfMetadataInspectResult | null>(
    null,
  );
  const [error, setError] = React.useState<string | null>(null);
  const [running, setRunning] = React.useState(false);
  const number = new Intl.NumberFormat(locale === "zh" ? "zh-CN" : "en");

  React.useEffect(() => () => controllerRef.current?.abort(), []);

  useToolFileInput(file, selectFile);

  function selectFile(next: File) {
    controllerRef.current?.abort();
    setRunning(false);
    if (next.size > maximumPdfFileBytes) {
      setFile(null);
      setResult(null);
      setError(copy.fileTooLarge);
      return;
    }
    setFile(next);
    setResult(null);
    setError(null);
  }

  function chooseFile(event: React.ChangeEvent<HTMLInputElement>) {
    const next = event.target.files?.[0] ?? null;
    event.target.value = "";
    if (next) selectFile(next);
  }

  async function inspect() {
    if (!file) return;
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setRunning(true);
    setError(null);
    const next = await executor.execute(
      { task: "inspect-metadata", file },
      { signal: controller.signal },
    );
    if (controller.signal.aborted) return;
    controllerRef.current = null;
    setRunning(false);
    if (!next.ok) {
      setResult(null);
      if (next.error.code !== "CANCELLED")
        setError(localizedError(next.error, locale));
      return;
    }
    setResult(next.value);
  }

  function cancel() {
    controllerRef.current?.abort();
    controllerRef.current = null;
    setRunning(false);
  }

  function clear() {
    cancel();
    setFile(null);
    setResult(null);
    setError(null);
  }

  const fields = result
    ? (Object.keys(copy.fields) as (keyof typeof copy.fields)[]).map((key) => ({
        label: copy.fields[key],
        value: result.report[key],
      }))
    : [];

  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-2">
      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>{copy.inputTitle}</CardTitle>
          <CardDescription>{copy.inputDescription}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <input
            ref={inputRef}
            className="sr-only"
            type="file"
            accept=".pdf,application/pdf"
            aria-label={copy.choose}
            onChange={chooseFile}
          />
          <Button
            className="w-full"
            variant="outline"
            onClick={() => inputRef.current?.click()}
          >
            <FileUp />
            {file ? copy.replace : copy.choose}
          </Button>
          {file ? (
            <div className="bg-muted/35 rounded-md border p-3">
              <p className="font-mono text-sm break-all">{file.name}</p>
              <p className="text-muted-foreground mt-1 text-xs">
                {number.format(file.size)} bytes
              </p>
            </div>
          ) : (
            <p className="text-muted-foreground text-sm">{copy.empty}</p>
          )}
          <div className="flex flex-wrap gap-2">
            {running ? (
              <Button variant="destructive" onClick={cancel}>
                <Square />
                {copy.cancel}
              </Button>
            ) : (
              <Button disabled={!file} onClick={() => void inspect()}>
                <Play />
                {copy.inspect}
              </Button>
            )}
            <Button variant="ghost" disabled={!file && !result} onClick={clear}>
              <Trash2 />
              {copy.clear}
            </Button>
          </div>
          <p className="flex items-start gap-2 text-xs text-emerald-700 dark:text-emerald-300">
            <ShieldCheck className="mt-0.5 size-4 shrink-0" />
            {copy.privacy}
          </p>
          <p className="text-muted-foreground text-xs">{copy.limits}</p>
          {error ? (
            <p role="alert" className="text-destructive text-sm">
              {error}
            </p>
          ) : null}
        </CardContent>
      </Card>

      <Card className="min-w-0" aria-live="polite">
        <CardHeader>
          <CardTitle>{copy.resultTitle}</CardTitle>
          <CardDescription>{copy.resultDescription}</CardDescription>
        </CardHeader>
        <CardContent>
          {!result ? (
            <div className="text-muted-foreground flex min-h-64 flex-col items-center justify-center gap-2 text-center text-sm">
              <FileJson2 className="size-8" />
              {copy.noResult}
            </div>
          ) : (
            <div className="space-y-4" data-testid="pdf-metadata-report">
              <div className="flex flex-wrap gap-2">
                <Badge variant="local">
                  {number.format(result.report.pageCount)} {copy.pages}
                </Badge>
                <Badge variant="outline">
                  {copy.xmp}:{" "}
                  {result.report.hasXmpMetadata ? copy.present : copy.absent}
                </Badge>
              </div>
              <dl className="divide-y rounded-md border">
                {fields.map((field) => (
                  <div
                    key={field.label}
                    className="grid gap-1 p-3 sm:grid-cols-3"
                  >
                    <dt className="text-muted-foreground text-xs font-semibold">
                      {field.label}
                    </dt>
                    <dd className="text-sm break-words sm:col-span-2">
                      {field.value ?? copy.none}
                    </dd>
                  </div>
                ))}
              </dl>
              <code className="bg-muted/35 block rounded-md border p-3 text-sm">
                {result.fileName}
              </code>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  onClick={async () => {
                    try {
                      await copyText(result.reportJson, locale);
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
                  variant="outline"
                  onClick={() => {
                    downloadText(
                      result.reportJson,
                      result.fileName,
                      "application/json",
                    );
                    toast.success(copy.downloaded);
                  }}
                >
                  <Download />
                  {copy.download}
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
