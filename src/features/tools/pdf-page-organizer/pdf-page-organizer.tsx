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
import { Input } from "@/components/ui/input";
import type { Locale } from "@/lib/i18n/config";
import {
  maximumPdfFileBytes,
  type PdfOrganizeResult,
  type PdfOrganizeWorkerRequest,
} from "@/lib/tools/pdf-pages/types";
import type { ToolError, ToolExecutor } from "@/lib/tools/types";
import { pdfOrganizeWorkerExecutor } from "../pdf-pages-worker-executor";
import { downloadPdfBlob } from "../pdf-workbench-shared";

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    choose: zh ? "选择 PDF" : "Choose PDF",
    replace: zh ? "更换 PDF" : "Replace PDF",
    organize: zh ? "整理页面" : "Organize pages",
    cancel: zh ? "取消" : "Cancel",
    clear: zh ? "清空" : "Clear",
    download: zh ? "下载整理 PDF" : "Download organized PDF",
    downloaded: zh ? "已开始下载" : "Download started",
    inputTitle: zh ? "源 PDF 与页面指令" : "Source PDF and page instructions",
    inputDescription: zh
      ? "按声明顺序重排、删除、复制并旋转页面；未写入指令的页面会被删除。"
      : "Reorder, delete, duplicate, and rotate pages in declared order. Omitted pages are deleted.",
    instructions: zh ? "页面指令" : "Page instructions",
    placeholder: "3@90,1-2@180,1",
    instructionsHelp: zh
      ? "用英文逗号分隔页或范围；追加 @90、@180 或 @270 旋转，重复声明即可复制，最多输出 2,000 页。"
      : "Separate pages or ranges with commas. Add @90, @180, or @270 to rotate; repeat to duplicate. Produces at most 2,000 pages.",
    empty: zh
      ? "选择一个 PDF 后输入页面指令。"
      : "Choose one PDF and enter page instructions.",
    privacy: zh
      ? "文件、页面指令和结果只保留在当前浏览器内存中，不上传、不记录，也不进入历史或工作区。"
      : "The file, page instructions, and result remain only in browser memory. They are never uploaded, logged, or written to history or the workspace.",
    limits: zh
      ? "单文件 25 MiB、最多输出 2,000 页、输出 100 MiB；加密或损坏的 PDF 会被拒绝。"
      : "25 MiB input, 2,000 output pages, and 100 MiB output. Encrypted or malformed PDFs are rejected.",
    resultTitle: zh ? "整理结果" : "Organization result",
    resultDescription: zh
      ? "生成固定名 organized-pages.pdf；修改会使现有数字签名失效。"
      : "Produces organized-pages.pdf. Modification invalidates existing digital signatures.",
    noResult: zh
      ? "整理完成后可在这里下载结果。"
      : "Organize pages to download the result here.",
    sourcePages: zh ? "源页数" : "source pages",
    outputPages: zh ? "输出页数" : "output pages",
    order: zh ? "输出页面映射" : "Output page map",
    output: zh ? "输出" : "Output",
    source: zh ? "源页" : "source",
    rotate: zh ? "旋转" : "rotate",
    final: zh ? "最终" : "final",
    fileTooLarge: zh
      ? "PDF 不能超过 25 MiB。"
      : "The PDF must not exceed 25 MiB.",
  };
}

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  if (error.code === "CANCELLED") return "PDF 页面整理已取消。";
  if (error.path === "timeout") return "PDF 页面整理超过 60 秒安全时限。";
  if (error.path?.startsWith("instructions"))
    return "页面指令无效、越界或展开后超过 2,000 页。";
  if (error.path === "output") return "整理结果超过 100 MiB 输出上限。";
  if (error.path === "file") return "请选择有效、未加密且在资源上限内的 PDF。";
  return "无法整理所选 PDF 页面。";
}

export function PdfPageOrganizer({
  locale,
  executor = pdfOrganizeWorkerExecutor,
}: {
  locale: Locale;
  executor?: ToolExecutor<PdfOrganizeWorkerRequest, PdfOrganizeResult>;
}) {
  const copy = copyFor(locale);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const controllerRef = React.useRef<AbortController | null>(null);
  const [file, setFile] = React.useState<File | null>(null);
  const [instructions, setInstructions] = React.useState("1");
  const [result, setResult] = React.useState<PdfOrganizeResult | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [running, setRunning] = React.useState(false);
  const number = new Intl.NumberFormat(locale === "zh" ? "zh-CN" : "en");

  React.useEffect(() => () => controllerRef.current?.abort(), []);

  function chooseFile(event: React.ChangeEvent<HTMLInputElement>) {
    const next = event.target.files?.[0] ?? null;
    event.target.value = "";
    controllerRef.current?.abort();
    setRunning(false);
    if (next && next.size > maximumPdfFileBytes) {
      setFile(null);
      setResult(null);
      setError(copy.fileTooLarge);
      return;
    }
    setFile(next);
    setResult(null);
    setError(null);
  }

  async function organize() {
    if (!file || !instructions.trim()) return;
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setRunning(true);
    setError(null);
    const next = await executor.execute(
      { task: "organize", file, instructions },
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
    setInstructions("1");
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
          <label className="block space-y-2 text-sm font-medium">
            <span>{copy.instructions}</span>
            <Input
              value={instructions}
              placeholder={copy.placeholder}
              aria-label={copy.instructions}
              onChange={(event) => {
                setInstructions(event.target.value);
                setResult(null);
                setError(null);
              }}
            />
            <span className="text-muted-foreground block text-xs font-normal">
              {copy.instructionsHelp}
            </span>
          </label>
          <div className="flex flex-wrap gap-2">
            {running ? (
              <Button variant="destructive" onClick={cancel}>
                <Square />
                {copy.cancel}
              </Button>
            ) : (
              <Button
                disabled={!file || !instructions.trim()}
                onClick={() => void organize()}
              >
                <Play />
                {copy.organize}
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
              <FileOutput className="size-8" />
              {copy.noResult}
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap gap-2">
                <Badge variant="local">
                  {number.format(result.sourcePageCount)} {copy.sourcePages}
                </Badge>
                <Badge variant="outline">
                  {number.format(result.outputPageCount)} {copy.outputPages}
                </Badge>
                <Badge variant="outline">
                  {number.format(result.outputBytes)} bytes
                </Badge>
              </div>
              <div>
                <h2 className="text-muted-foreground mb-2 text-xs font-semibold">
                  {copy.order}
                </h2>
                <ol className="bg-muted/35 max-h-40 space-y-1 overflow-auto rounded-md border p-3 font-mono text-xs">
                  {result.pages.map((page, index) => (
                    <li key={`${index}-${page.sourcePage}`}>
                      {copy.output} {index + 1} ← {copy.source}{" "}
                      {page.sourcePage} · {copy.rotate} +{page.rotation}° ·{" "}
                      {copy.final} {page.outputRotation}°
                    </li>
                  ))}
                </ol>
              </div>
              <code className="bg-muted/35 block rounded-md border p-3 text-sm">
                {result.fileName}
              </code>
              <Button
                variant="outline"
                onClick={() => {
                  downloadPdfBlob(result.blob, result.fileName);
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
