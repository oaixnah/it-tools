"use client";

import {
  Download,
  FileOutput,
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
  type PdfMetadataRemoveResult,
  type PdfMetadataRemoveWorkerRequest,
} from "@/lib/tools/pdf-pages/types";
import type { ToolError, ToolExecutor } from "@/lib/tools/types";
import {
  useToolFileInput,
  useToolFileOutput,
} from "@/components/layout/tool-workspace-provider";
import { pdfMetadataRemoveWorkerExecutor } from "../pdf-pages-worker-executor";
import { downloadPdfBlob } from "../pdf-workbench-shared";

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    choose: zh ? "选择 PDF" : "Choose PDF",
    replace: zh ? "更换 PDF" : "Replace PDF",
    remove: zh ? "清除元数据" : "Remove metadata",
    cancel: zh ? "取消" : "Cancel",
    clear: zh ? "清空" : "Clear",
    download: zh ? "下载已清除 PDF" : "Download cleared PDF",
    downloaded: zh ? "已开始下载" : "Download started",
    inputTitle: zh ? "源 PDF" : "Source PDF",
    inputDescription: zh
      ? "删除文档 Info 字典和目录 XMP 元数据。"
      : "Remove the document Info dictionary and catalog XMP metadata.",
    empty: zh ? "选择一个 PDF 开始清除。" : "Choose one PDF to clear.",
    privacy: zh
      ? "PDF 与结果只保留在当前应用内存中；结果可发送到兼容 PDF 工具，不上传、不记录、不持久化。"
      : "The PDF and result stay only in current app memory. The result can be sent to compatible PDF tools and is never uploaded, logged, or persisted.",
    limits: zh
      ? "25 MiB、2,000 页、100 MiB 输出和 60 秒；写入会使现有数字签名失效。"
      : "25 MiB, 2,000 pages, 100 MiB output, and 60 seconds. Writing invalidates existing digital signatures.",
    resultTitle: zh ? "清除结果" : "Removal result",
    resultDescription: zh
      ? "固定输出 metadata-cleared.pdf；这不是法证级脱敏。"
      : "Produces metadata-cleared.pdf. This is not forensic sanitization.",
    disclaimer: zh
      ? "不检查页面内容、附件、表单、批注或任意私有对象。"
      : "Page content, attachments, forms, annotations, and arbitrary private objects are not inspected.",
    noResult: zh
      ? "清除完成后可在这里下载。"
      : "Remove metadata to download the result here.",
    pages: zh ? "页" : "pages",
    info: zh ? "Info 已删除" : "Info removed",
    xmp: zh ? "XMP 已删除" : "XMP removed",
    untouched: zh ? "源文件未包含" : "not present",
    fileTooLarge: zh
      ? "PDF 不能超过 25 MiB。"
      : "The PDF must not exceed 25 MiB.",
  };
}

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  if (error.path === "timeout") return "PDF 元数据清除超过 60 秒安全时限。";
  if (error.path === "output") return "清除结果超过 100 MiB 输出上限。";
  if (error.path === "file") return "请选择有效、未加密且在资源上限内的 PDF。";
  return "无法清除所选 PDF 的元数据。";
}

export function PdfMetadataRemover({
  locale,
  executor = pdfMetadataRemoveWorkerExecutor,
}: {
  locale: Locale;
  executor?: ToolExecutor<
    PdfMetadataRemoveWorkerRequest,
    PdfMetadataRemoveResult
  >;
}) {
  const c = copyFor(locale);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const controllerRef = React.useRef<AbortController | null>(null);
  const [file, setFile] = React.useState<File | null>(null);
  const [result, setResult] = React.useState<PdfMetadataRemoveResult | null>(
    null,
  );
  const [error, setError] = React.useState<string | null>(null);
  const [running, setRunning] = React.useState(false);
  React.useEffect(() => () => controllerRef.current?.abort(), []);
  useToolFileInput(file, selectFile);
  useToolFileOutput(
    result
      ? {
          blob: result.blob,
          fileName: result.fileName,
          mediaType: "application/pdf",
        }
      : null,
  );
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
  function selectFile(next: File) {
    cancel();
    if (next.size > maximumPdfFileBytes) {
      setFile(null);
      setResult(null);
      setError(c.fileTooLarge);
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
  async function remove() {
    if (!file) return;
    cancel();
    const controller = new AbortController();
    controllerRef.current = controller;
    setRunning(true);
    setError(null);
    const next = await executor.execute(
      { task: "remove-metadata", file },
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
  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-2">
      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>{c.inputTitle}</CardTitle>
          <CardDescription>{c.inputDescription}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <input
            ref={inputRef}
            className="sr-only"
            type="file"
            accept=".pdf,application/pdf"
            aria-label={c.choose}
            onChange={chooseFile}
          />
          <Button
            className="w-full"
            variant="outline"
            onClick={() => inputRef.current?.click()}
          >
            <FileUp />
            {file ? c.replace : c.choose}
          </Button>
          {file ? (
            <div className="bg-muted/35 rounded-md border p-3">
              <p className="font-mono text-sm break-all">{file.name}</p>
              <p className="text-muted-foreground mt-1 text-xs">
                {file.size.toLocaleString()} bytes
              </p>
            </div>
          ) : (
            <p className="text-muted-foreground text-sm">{c.empty}</p>
          )}
          <div className="flex flex-wrap gap-2">
            {running ? (
              <Button variant="destructive" onClick={cancel}>
                <Square />
                {c.cancel}
              </Button>
            ) : (
              <Button disabled={!file} onClick={() => void remove()}>
                <Play />
                {c.remove}
              </Button>
            )}
            <Button variant="ghost" disabled={!file && !result} onClick={clear}>
              <Trash2 />
              {c.clear}
            </Button>
          </div>
          <p className="flex items-start gap-2 text-xs text-emerald-700 dark:text-emerald-300">
            <ShieldCheck className="mt-0.5 size-4 shrink-0" />
            {c.privacy}
          </p>
          <p className="text-muted-foreground text-xs">{c.limits}</p>
          {error ? (
            <p role="alert" className="text-destructive text-sm">
              {error}
            </p>
          ) : null}
        </CardContent>
      </Card>
      <Card className="min-w-0" aria-live="polite">
        <CardHeader>
          <CardTitle>{c.resultTitle}</CardTitle>
          <CardDescription>{c.resultDescription}</CardDescription>
        </CardHeader>
        <CardContent>
          {!result ? (
            <div className="text-muted-foreground flex min-h-64 flex-col items-center justify-center gap-2 text-center text-sm">
              <FileOutput className="size-8" />
              {c.noResult}
            </div>
          ) : (
            <div className="space-y-4" data-testid="pdf-metadata-remove-result">
              <div className="flex flex-wrap gap-2">
                <Badge variant="local">
                  {result.pageCount} {c.pages}
                </Badge>
                <Badge variant="outline">
                  {result.removedInfo ? c.info : c.untouched}
                </Badge>
                <Badge variant="outline">
                  {result.removedXmpMetadata ? c.xmp : c.untouched}
                </Badge>
                <Badge variant="outline">
                  {result.outputBytes.toLocaleString()} bytes
                </Badge>
              </div>
              <p className="text-muted-foreground text-sm">{c.disclaimer}</p>
              <code className="bg-muted/35 block rounded-md border p-3 text-sm">
                {result.fileName}
              </code>
              <Button
                variant="outline"
                onClick={() => {
                  downloadPdfBlob(result.blob, result.fileName);
                  toast.success(c.downloaded);
                }}
              >
                <Download />
                {c.download}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
