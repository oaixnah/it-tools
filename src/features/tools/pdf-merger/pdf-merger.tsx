"use client";

import {
  ArrowDown,
  ArrowUp,
  Download,
  FilePlus2,
  Files,
  Play,
  ShieldCheck,
  Square,
  Trash2,
  X,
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
  maximumPdfFiles,
  maximumPdfTotalInputBytes,
  type PdfMergeResult,
  type PdfMergeWorkerRequest,
} from "@/lib/tools/pdf-pages/types";
import type { ToolError, ToolExecutor } from "@/lib/tools/types";
import { pdfMergeWorkerExecutor } from "../pdf-pages-worker-executor";

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    choose: zh ? "添加 PDF" : "Add PDFs",
    merge: zh ? "合并 PDF" : "Merge PDFs",
    cancel: zh ? "取消" : "Cancel",
    clear: zh ? "清空" : "Clear",
    remove: zh ? "移除" : "Remove",
    moveUp: zh ? "上移" : "Move up",
    moveDown: zh ? "下移" : "Move down",
    download: zh ? "下载合并 PDF" : "Download merged PDF",
    downloaded: zh ? "已开始下载" : "Download started",
    inputTitle: zh ? "PDF 文件与顺序" : "PDF files and order",
    inputDescription: zh
      ? "按列表顺序合并 2–20 个 PDF；可在处理前调整顺序。"
      : "Merge 2–20 PDFs in list order. Reorder them before processing.",
    empty: zh ? "至少添加两个 PDF 文件。" : "Add at least two PDF files.",
    privacy: zh
      ? "文件只在此浏览器的可取消 Worker 中处理，不上传、不记录，也不进入草稿、历史或工作区。"
      : "Files are processed only in a cancellable browser Worker. They are never uploaded, logged, or written to drafts, history, or the workspace.",
    limits: zh
      ? "单文件 25 MiB、总计 75 MiB、最多 2,000 页；加密或损坏的 PDF 会被拒绝。"
      : "25 MiB per file, 75 MiB total, and 2,000 pages. Encrypted or malformed PDFs are rejected.",
    resultTitle: zh ? "合并结果" : "Merged result",
    resultDescription: zh
      ? "生成固定名 merged.pdf；任何 PDF 修改都会使现有数字签名失效。"
      : "Produces the fixed name merged.pdf. Any PDF modification invalidates existing digital signatures.",
    noResult: zh
      ? "合并完成后可在这里下载结果。"
      : "Merge files to download the result here.",
    files: zh ? "文件" : "files",
    pages: zh ? "页" : "pages",
    fileTooLarge: zh
      ? "每个 PDF 不能超过 25 MiB。"
      : "Each PDF must not exceed 25 MiB.",
    tooMany: zh ? "一次最多选择 20 个 PDF。" : "Choose at most 20 PDFs.",
    totalTooLarge: zh
      ? "所选 PDF 总计不能超过 75 MiB。"
      : "Selected PDFs must not exceed 75 MiB in total.",
  };
}

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  if (error.code === "CANCELLED") return "PDF 合并已取消。";
  if (error.path === "timeout") return "PDF 合并超过 60 秒安全时限。";
  if (error.path === "pages") return "所选 PDF 总页数超过 2,000 页。";
  if (error.path === "output") return "合并结果超过 100 MiB 输出上限。";
  if (error.path === "files")
    return "请检查 PDF 数量、格式、加密状态或文件结构。";
  return "无法合并所选 PDF。";
}

function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function PdfMerger({
  locale,
  executor = pdfMergeWorkerExecutor,
}: {
  locale: Locale;
  executor?: ToolExecutor<PdfMergeWorkerRequest, PdfMergeResult>;
}) {
  const copy = copyFor(locale);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const controllerRef = React.useRef<AbortController | null>(null);
  const [files, setFiles] = React.useState<File[]>([]);
  const [result, setResult] = React.useState<PdfMergeResult | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [running, setRunning] = React.useState(false);
  const number = new Intl.NumberFormat(locale === "zh" ? "zh-CN" : "en");

  React.useEffect(() => () => controllerRef.current?.abort(), []);

  function chooseFiles(event: React.ChangeEvent<HTMLInputElement>) {
    const added = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (added.length === 0) return;
    const next = [...files, ...added];
    if (next.length > maximumPdfFiles) {
      setError(copy.tooMany);
      return;
    }
    if (next.some((file) => file.size > maximumPdfFileBytes)) {
      setError(copy.fileTooLarge);
      return;
    }
    if (
      next.reduce((total, file) => total + file.size, 0) >
      maximumPdfTotalInputBytes
    ) {
      setError(copy.totalTooLarge);
      return;
    }
    controllerRef.current?.abort();
    setRunning(false);
    setFiles(next);
    setResult(null);
    setError(null);
  }

  function move(index: number, direction: -1 | 1) {
    const destination = index + direction;
    if (destination < 0 || destination >= files.length) return;
    const next = [...files];
    [next[index], next[destination]] = [next[destination], next[index]];
    setFiles(next);
    setResult(null);
  }

  function remove(index: number) {
    setFiles(files.filter((_, candidate) => candidate !== index));
    setResult(null);
    setError(null);
  }

  async function merge() {
    if (files.length < 2) return;
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setRunning(true);
    setError(null);
    const next = await executor.execute(
      { task: "merge", files },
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
    setFiles([]);
    setResult(null);
    setError(null);
  }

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
            multiple
            accept=".pdf,application/pdf"
            aria-label={copy.choose}
            onChange={chooseFiles}
          />
          <Button
            className="w-full"
            variant="outline"
            onClick={() => inputRef.current?.click()}
          >
            <FilePlus2 />
            {copy.choose}
          </Button>
          {files.length === 0 ? (
            <p className="text-muted-foreground text-sm">{copy.empty}</p>
          ) : (
            <ol className="divide-y rounded-md border">
              {files.map((file, index) => (
                <li
                  key={`${file.name}-${file.size}-${file.lastModified}-${index}`}
                  className="flex min-w-0 items-center gap-2 px-3 py-2"
                >
                  <span className="text-muted-foreground w-5 shrink-0 text-xs">
                    {index + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-mono text-sm">
                      {file.name}
                    </span>
                    <span className="text-muted-foreground text-xs">
                      {number.format(file.size)} bytes
                    </span>
                  </span>
                  <Button
                    size="icon"
                    className="size-8"
                    variant="ghost"
                    disabled={index === 0}
                    aria-label={`${copy.moveUp}: ${file.name}`}
                    onClick={() => move(index, -1)}
                  >
                    <ArrowUp />
                  </Button>
                  <Button
                    size="icon"
                    className="size-8"
                    variant="ghost"
                    disabled={index === files.length - 1}
                    aria-label={`${copy.moveDown}: ${file.name}`}
                    onClick={() => move(index, 1)}
                  >
                    <ArrowDown />
                  </Button>
                  <Button
                    size="icon"
                    className="size-8"
                    variant="ghost"
                    aria-label={`${copy.remove}: ${file.name}`}
                    onClick={() => remove(index)}
                  >
                    <X />
                  </Button>
                </li>
              ))}
            </ol>
          )}
          <div className="flex flex-wrap gap-2">
            {running ? (
              <Button variant="destructive" onClick={cancel}>
                <Square />
                {copy.cancel}
              </Button>
            ) : (
              <Button disabled={files.length < 2} onClick={() => void merge()}>
                <Play />
                {copy.merge}
              </Button>
            )}
            <Button
              variant="ghost"
              disabled={files.length === 0}
              onClick={clear}
            >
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
              <Files className="size-8" />
              {copy.noResult}
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap gap-2">
                <Badge variant="local">
                  {result.sourceFileCount} {copy.files}
                </Badge>
                <Badge variant="outline">
                  {number.format(result.pageCount)} {copy.pages}
                </Badge>
                <Badge variant="outline">
                  {number.format(result.outputBytes)} bytes
                </Badge>
              </div>
              <code className="bg-muted/35 block rounded-md border p-3 text-sm">
                {result.fileName}
              </code>
              <Button
                variant="outline"
                onClick={() => {
                  downloadBlob(result.blob, result.fileName);
                  toast.success(copy.downloaded);
                }}
              >
                <Download />
                {copy.download}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
