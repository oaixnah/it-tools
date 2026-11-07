"use client";

import {
  Binary,
  ChevronLeft,
  ChevronRight,
  Clipboard,
  Download,
  FileUp,
  Play,
  ShieldCheck,
  SkipBack,
  SkipForward,
  Square,
  Trash2,
} from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useToolFileInput } from "@/components/layout/tool-workspace-provider";
import type { Locale } from "@/lib/i18n/config";
import { parseHexOffset } from "@/lib/tools/file-inspection/hex";
import type {
  HexPageResult,
  HexPageWorkerRequest,
} from "@/lib/tools/file-inspection/hex-types";
import type { ToolError, ToolExecutor } from "@/lib/tools/types";
import { copyText, downloadText } from "../text/text-tool-shared";
import { hexPageWorkerExecutor } from "./worker-executor";

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    choose: zh ? "选择文件" : "Choose file",
    selected: zh ? "已选择文件" : "Selected file",
    view: zh ? "查看页面" : "View page",
    cancel: zh ? "取消" : "Cancel",
    clear: zh ? "清空" : "Clear",
    inputTitle: zh ? "本地二进制文件" : "Local binary file",
    inputDescription: zh
      ? "每次只读取从指定偏移开始的最多 256 字节。"
      : "Reads at most 256 bytes starting at the selected offset.",
    privacy: zh
      ? "文件可从兼容工具在当前应用内存中接收；文件和页面内容不上传、不记录、不持久化。"
      : "A file can arrive from a compatible tool through current app memory. The file and page content are never uploaded, logged, or persisted.",
    empty: zh
      ? "选择文件后查看第一页。"
      : "Choose a file to view its first page.",
    offset: zh
      ? "起始偏移（十进制或 0x Hex）"
      : "Start offset (decimal or 0x Hex)",
    resultTitle: zh ? "十六进制页面" : "Hex page",
    resultDescription: zh
      ? "固定每行 16 字节；不可打印 ASCII 显示为点号。"
      : "Fixed at 16 bytes per row; non-printable ASCII is shown as a dot.",
    address: zh ? "地址" : "Address",
    hex: "Hex",
    ascii: "ASCII",
    tableRegion: zh ? "可滚动十六进制页面数据" : "Scrollable Hex page data",
    pageMeta: zh ? "页面范围" : "Page range",
    bytesRead: zh ? "已读取字节" : "Bytes read",
    first: zh ? "首页" : "First page",
    previous: zh ? "上一页" : "Previous page",
    next: zh ? "下一页" : "Next page",
    last: zh ? "末页" : "Last page",
    copy: zh ? "复制当前页" : "Copy current page",
    download: zh ? "下载当前页" : "Download current page",
    downloaded: zh ? "已开始下载" : "Download started",
    emptyFile: zh
      ? "文件为空，没有可显示的字节。"
      : "The file is empty and has no bytes to display.",
  };
}

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  if (error.code === "CANCELLED") return "十六进制页面读取已取消。";
  if (error.path === "offset")
    return "偏移必须是文件范围内的安全十进制或 0x 十六进制整数。";
  if (error.path === "timeout") return "页面读取超过 30 秒安全时限。";
  if (error.path === "worker")
    return "文件检查组件不可用；请先联网打开并使用一次此工具。";
  if (error.path === "file") return "无法读取所选文件。";
  return "无法读取该十六进制页面。";
}

export function HexViewer({
  locale,
  executor = hexPageWorkerExecutor,
}: {
  locale: Locale;
  executor?: ToolExecutor<HexPageWorkerRequest, HexPageResult>;
}) {
  const copy = copyFor(locale);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const controllerRef = React.useRef<AbortController | null>(null);
  const [file, setFile] = React.useState<File | null>(null);
  const [offsetText, setOffsetText] = React.useState("0");
  const [result, setResult] = React.useState<HexPageResult | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [running, setRunning] = React.useState(false);

  React.useEffect(() => () => controllerRef.current?.abort(), []);

  useToolFileInput(file, selectFile);

  function selectFile(next: File) {
    controllerRef.current?.abort();
    setRunning(false);
    setFile(next);
    setOffsetText("0");
    setResult(null);
    setError(null);
  }

  function chooseFile(event: React.ChangeEvent<HTMLInputElement>) {
    const next = event.target.files?.[0] ?? null;
    event.target.value = "";
    if (next) selectFile(next);
  }

  async function loadPage(offset: number) {
    if (!file) return;
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setRunning(true);
    setError(null);
    setOffsetText(String(offset));
    const next = await executor.execute(
      { task: "hex-page", file, offset },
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

  function viewOffset() {
    if (!file) return;
    const parsed = parseHexOffset(offsetText, file.size);
    if (!parsed.ok) {
      setResult(null);
      setError(localizedError(parsed.error, locale));
      return;
    }
    void loadPage(parsed.value);
  }

  function cancel() {
    controllerRef.current?.abort();
    controllerRef.current = null;
    setRunning(false);
  }

  function clear() {
    cancel();
    setFile(null);
    setOffsetText("0");
    setResult(null);
    setError(null);
  }

  const number = new Intl.NumberFormat(locale === "zh" ? "zh-CN" : "en");
  const page = result?.page;
  const pageEnd =
    page && page.readBytes ? page.offset + page.readBytes - 1 : page?.offset;

  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,0.72fr)_minmax(0,1.28fr)]">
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
            aria-label={copy.choose}
            onChange={chooseFile}
          />
          <Button
            className="w-full"
            variant="outline"
            onClick={() => inputRef.current?.click()}
          >
            <FileUp />
            {copy.choose}
          </Button>
          {file ? (
            <div className="bg-muted/35 rounded-md border p-3">
              <p className="text-muted-foreground text-xs">{copy.selected}</p>
              <p className="mt-1 font-mono text-sm break-all">{file.name}</p>
              <p className="text-muted-foreground mt-1 text-xs">
                {number.format(file.size)} bytes
              </p>
            </div>
          ) : (
            <p className="text-muted-foreground text-sm">{copy.empty}</p>
          )}
          <label className="block space-y-1.5 text-sm">
            <span>{copy.offset}</span>
            <Input
              controlSize="sm"
              value={offsetText}
              inputMode="text"
              spellCheck={false}
              disabled={!file || running}
              onChange={(event) => setOffsetText(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") viewOffset();
              }}
            />
          </label>
          <div className="flex flex-wrap gap-2">
            {running ? (
              <Button onClick={cancel} variant="destructive">
                <Square />
                {copy.cancel}
              </Button>
            ) : (
              <Button onClick={viewOffset} disabled={!file}>
                <Play />
                {copy.view}
              </Button>
            )}
            <Button variant="ghost" onClick={clear} disabled={!file && !result}>
              <Trash2 />
              {copy.clear}
            </Button>
          </div>
          <p className="flex items-start gap-2 text-xs text-emerald-700 dark:text-emerald-300">
            <ShieldCheck className="mt-0.5 size-4 shrink-0" />
            {copy.privacy}
          </p>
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
            <div className="text-muted-foreground flex min-h-56 flex-col items-center justify-center gap-2 text-center text-sm">
              <Binary className="size-8" />
              {copy.empty}
            </div>
          ) : (
            <div className="min-w-0 space-y-4">
              <dl className="grid gap-3 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-muted-foreground text-xs">
                    {copy.pageMeta}
                  </dt>
                  <dd className="mt-1 font-mono">
                    {page?.offset}–{pageEnd}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground text-xs">
                    {copy.bytesRead}
                  </dt>
                  <dd className="mt-1 font-mono">
                    {number.format(page?.readBytes ?? 0)}
                  </dd>
                </div>
              </dl>

              {result.rows.length ? (
                <div
                  className="max-w-full overflow-x-auto rounded-md border"
                  role="region"
                  aria-label={copy.tableRegion}
                  tabIndex={0}
                >
                  <table className="min-w-[46rem] border-collapse font-mono text-xs">
                    <thead className="bg-muted/50">
                      <tr>
                        <th className="px-3 py-2 text-left">{copy.address}</th>
                        <th className="px-3 py-2 text-left">{copy.hex}</th>
                        <th className="px-3 py-2 text-left">{copy.ascii}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {result.rows.map((row) => (
                        <tr
                          key={row.offset}
                          data-testid="hex-row"
                          className="border-t"
                        >
                          <td className="px-3 py-1.5 text-sky-700 dark:text-sky-300">
                            {row.address}
                          </td>
                          <td className="px-3 py-1.5 whitespace-pre">
                            {row.hexText}
                          </td>
                          <td className="px-3 py-1.5 whitespace-pre">
                            {row.ascii}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-muted-foreground rounded-md border p-4 text-sm">
                  {copy.emptyFile}
                </p>
              )}

              <div className="flex flex-wrap gap-2" aria-label={copy.pageMeta}>
                <Button
                  size="sm"
                  variant="outline"
                  aria-label={copy.first}
                  disabled={!page?.hasPrevious || running}
                  onClick={() => void loadPage(0)}
                >
                  <SkipBack />
                  {copy.first}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  aria-label={copy.previous}
                  disabled={page?.previousOffset === null || running}
                  onClick={() => void loadPage(page?.previousOffset ?? 0)}
                >
                  <ChevronLeft />
                  {copy.previous}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  aria-label={copy.next}
                  disabled={page?.nextOffset === null || running}
                  onClick={() => void loadPage(page?.nextOffset ?? 0)}
                >
                  <ChevronRight />
                  {copy.next}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  aria-label={copy.last}
                  disabled={!page?.hasNext || running}
                  onClick={() => void loadPage(page?.lastOffset ?? 0)}
                >
                  <SkipForward />
                  {copy.last}
                </Button>
              </div>

              <div className="flex flex-wrap gap-2 border-t pt-4">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!result.pageText}
                  onClick={() => void copyText(result.pageText, locale)}
                >
                  <Clipboard />
                  {copy.copy}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!result.pageText}
                  onClick={() => {
                    downloadText(
                      result.pageText,
                      "hex-page.txt",
                      "text/plain;charset=utf-8",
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
