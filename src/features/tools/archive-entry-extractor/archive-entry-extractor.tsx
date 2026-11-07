"use client";

import {
  ArchiveRestore,
  Download,
  FileArchive,
  FileInput,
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
  maximumArchiveExtractionInputBytes,
  type ArchiveExtractionListing,
  type ArchiveExtractionRequest,
  type ArchiveExtractionResult,
  type ExtractedArchiveEntry,
} from "@/lib/tools/archive-workflows/types";
import type { ToolError, ToolExecutor } from "@/lib/tools/types";
import {
  useToolFileInput,
  useToolFileOutput,
} from "@/components/layout/tool-workspace-provider";
import { downloadArchiveBlob } from "../archive-workflow-shared";
import { archiveExtractionWorkerExecutor } from "../archive-workflow-worker-executor";

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    choose: zh ? "选择归档文件" : "Choose archive",
    inspect: zh ? "列出可提取文件" : "List extractable files",
    extract: zh ? "提取所选文件" : "Extract selected file",
    cancel: zh ? "取消" : "Cancel",
    clear: zh ? "清空" : "Clear",
    download: zh ? "下载提取文件" : "Download extracted file",
    downloaded: zh ? "已开始下载" : "Download started",
    inputTitle: zh ? "归档与条目选择" : "Archive and entry selection",
    inputDescription: zh
      ? "安全列出 ZIP、TAR、Gzip 或 TAR.GZ 中的普通文件，再选择一个条目提取。"
      : "Safely list regular files in ZIP, TAR, Gzip, or TAR.GZ, then select one entry to extract.",
    privacy: zh
      ? "归档可从兼容工具在当前应用内存中接收；路径和提取字节不上传、不记录、不持久化，提取结果可继续发送。"
      : "An archive can arrive from a compatible tool through current app memory. Paths and extracted bytes are never uploaded, logged, or persisted, and the extracted result can be sent onward.",
    limits: zh
      ? "归档 100 MiB、10,000 条目、展开总量 100 MiB、单次输出 50 MiB；链接、加密、ZIP64 与危险路径会被拒绝。"
      : "100 MiB archive, 10,000 entries, 100 MiB expanded total, and 50 MiB per output. Links, encryption, ZIP64, and unsafe paths are rejected.",
    noFile: zh
      ? "选择一个受支持的归档文件。"
      : "Choose a supported archive file.",
    entriesTitle: zh ? "可提取普通文件" : "Extractable regular files",
    noEntries: zh
      ? "列出归档后在这里选择条目。"
      : "List the archive to choose an entry here.",
    resultTitle: zh ? "提取结果" : "Extracted result",
    resultDescription: zh
      ? "源路径仅用于当前选择；下载名固定为 extracted-entry.bin。"
      : "The source path is used only for current selection. The download name is fixed to extracted-entry.bin.",
    noResult: zh
      ? "提取完成后可在这里下载固定名文件。"
      : "Extract an entry to download the fixed-name file here.",
    gzipPayload: zh ? "Gzip 载荷" : "Gzip payload",
    fileTooLarge: zh
      ? "归档文件不能超过 100 MiB。"
      : "The archive file must not exceed 100 MiB.",
  };
}

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  if (error.code === "CANCELLED") return "归档处理已取消。";
  if (error.path === "timeout") return "归档处理超过 60 秒安全时限。";
  if (error.path === "entryIndex")
    return "所选条目无法安全提取或完整性校验失败。";
  if (error.path === "entries")
    return "归档含危险路径、重复路径、链接、特殊条目或超出资源上限。";
  if (error.path === "format")
    return "仅支持无加密的 ZIP、TAR、Gzip 或 TAR.GZ，且不支持 ZIP64 或多磁盘归档。";
  return "无法安全读取所选归档文件。";
}

export function ArchiveEntryExtractor({
  locale,
  executor = archiveExtractionWorkerExecutor,
}: {
  locale: Locale;
  executor?: ToolExecutor<ArchiveExtractionRequest, ArchiveExtractionResult>;
}) {
  const copy = copyFor(locale);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const controllerRef = React.useRef<AbortController | null>(null);
  const [file, setFile] = React.useState<File | null>(null);
  const [listing, setListing] = React.useState<ArchiveExtractionListing | null>(
    null,
  );
  const [selectedIndex, setSelectedIndex] = React.useState<number | null>(null);
  const [result, setResult] = React.useState<ExtractedArchiveEntry | null>(
    null,
  );
  const [error, setError] = React.useState<string | null>(null);
  const [running, setRunning] = React.useState<"list" | "extract" | null>(null);
  const number = new Intl.NumberFormat(locale === "zh" ? "zh-CN" : "en");

  React.useEffect(() => () => controllerRef.current?.abort(), []);
  useToolFileInput(file, selectFile);
  useToolFileOutput(
    result
      ? {
          blob: result.blob,
          fileName: result.fileName,
          mediaType: result.mimeType,
        }
      : null,
  );

  function cancel() {
    controllerRef.current?.abort();
    controllerRef.current = null;
    setRunning(null);
  }

  function selectFile(next: File) {
    if (next.size > maximumArchiveExtractionInputBytes) {
      setError(copy.fileTooLarge);
      return;
    }
    cancel();
    setFile(next);
    setListing(null);
    setSelectedIndex(null);
    setResult(null);
    setError(null);
  }

  function chooseFile(event: React.ChangeEvent<HTMLInputElement>) {
    const next = event.target.files?.[0] ?? null;
    event.target.value = "";
    if (next) selectFile(next);
  }

  function clear() {
    cancel();
    setFile(null);
    setListing(null);
    setSelectedIndex(null);
    setResult(null);
    setError(null);
  }

  async function execute(request: ArchiveExtractionRequest) {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setRunning(request.action);
    setError(null);
    const next = await executor.execute(request, { signal: controller.signal });
    if (controller.signal.aborted) return;
    controllerRef.current = null;
    setRunning(null);
    if (!next.ok) {
      if (request.action === "list") {
        setListing(null);
        setSelectedIndex(null);
      }
      setResult(null);
      if (next.error.code !== "CANCELLED")
        setError(localizedError(next.error, locale));
      return;
    }
    if (next.value.kind === "listing") {
      setListing(next.value);
      setSelectedIndex(next.value.entries[0]?.index ?? null);
      setResult(null);
    } else {
      setResult(next.value);
    }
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
            accept=".zip,.tar,.gz,.tgz,application/zip,application/x-tar,application/gzip"
            aria-label={copy.choose}
            onChange={chooseFile}
          />
          <Button
            className="w-full"
            variant="outline"
            onClick={() => inputRef.current?.click()}
          >
            <FileInput />
            {copy.choose}
          </Button>
          {file ? (
            <div className="rounded-md border px-3 py-2">
              <p className="truncate font-mono text-sm">{file.name}</p>
              <p className="text-muted-foreground text-xs">
                {number.format(file.size)} bytes
              </p>
            </div>
          ) : (
            <p className="text-muted-foreground text-sm">{copy.noFile}</p>
          )}
          <div className="flex flex-wrap gap-2">
            {running ? (
              <Button variant="destructive" onClick={cancel}>
                <Square />
                {copy.cancel}
              </Button>
            ) : (
              <Button
                disabled={!file}
                onClick={() =>
                  file &&
                  void execute({
                    task: "archive-extract",
                    action: "list",
                    file,
                  })
                }
              >
                <ArchiveRestore />
                {copy.inspect}
              </Button>
            )}
            <Button variant="ghost" disabled={!file} onClick={clear}>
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

          <fieldset className="space-y-2">
            <legend className="font-medium">{copy.entriesTitle}</legend>
            {!listing ? (
              <p className="text-muted-foreground text-sm">{copy.noEntries}</p>
            ) : (
              <div
                role="region"
                aria-label={copy.entriesTitle}
                tabIndex={0}
                className="max-h-72 divide-y overflow-auto rounded-md border"
              >
                {listing.entries.map((entry) => {
                  const id = `archive-entry-${entry.index}`;
                  return (
                    <label
                      key={entry.index}
                      htmlFor={id}
                      className="flex cursor-pointer items-start gap-3 px-3 py-2"
                    >
                      <Input
                        id={id}
                        type="radio"
                        name="archive-entry"
                        className="mt-1 size-4 w-4 shrink-0 cursor-pointer p-0 shadow-none"
                        checked={selectedIndex === entry.index}
                        onChange={() => {
                          setSelectedIndex(entry.index);
                          setResult(null);
                          setError(null);
                        }}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block font-mono text-sm break-all">
                          {entry.path ?? copy.gzipPayload}
                        </span>
                        <span className="text-muted-foreground text-xs">
                          {number.format(entry.bytes)} bytes
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          </fieldset>
          <Button
            disabled={!file || selectedIndex === null || running !== null}
            onClick={() =>
              file &&
              selectedIndex !== null &&
              void execute({
                task: "archive-extract",
                action: "extract",
                file,
                entryIndex: selectedIndex,
              })
            }
          >
            <Play />
            {copy.extract}
          </Button>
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
              <FileArchive className="size-8" />
              {copy.noResult}
            </div>
          ) : (
            <div className="space-y-5" data-testid="archive-extraction-result">
              <div className="flex flex-wrap gap-2">
                <Badge variant="local">{result.format}</Badge>
                <Badge variant="outline">
                  {number.format(result.outputBytes)} bytes
                </Badge>
              </div>
              {result.sourcePath ? (
                <p className="font-mono text-sm break-all">
                  {result.sourcePath}
                </p>
              ) : null}
              <code className="bg-muted/35 block rounded-md border p-3 text-sm">
                {result.fileName}
              </code>
              <Button
                variant="outline"
                onClick={() => {
                  downloadArchiveBlob(result.blob, result.fileName);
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
