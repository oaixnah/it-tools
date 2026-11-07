"use client";

import {
  Archive,
  Download,
  FilePlus2,
  PackageOpen,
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
import { Input } from "@/components/ui/input";
import type { Locale } from "@/lib/i18n/config";
import {
  maximumArchiveCreationFileBytes,
  maximumArchiveCreationFiles,
  maximumArchiveCreationInputBytes,
  type ArchiveCreationFormat,
  type ArchiveCreationRequest,
  type CreatedArchive,
} from "@/lib/tools/archive-workflows/types";
import type { ToolError, ToolExecutor } from "@/lib/tools/types";
import {
  useToolFileInput,
  useToolFileOutput,
} from "@/components/layout/tool-workspace-provider";
import { downloadArchiveBlob } from "../archive-workflow-shared";
import { archiveCreationWorkerExecutor } from "../archive-workflow-worker-executor";

interface SelectedFile {
  id: number;
  file: File;
  path: string;
}

const formatNames: Record<ArchiveCreationFormat, string> = {
  zip: "ZIP",
  tar: "TAR",
  "tar-gzip": "TAR.GZ",
};

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    choose: zh ? "添加文件" : "Add files",
    create: zh ? "创建归档" : "Create archive",
    cancel: zh ? "取消" : "Cancel",
    clear: zh ? "清空" : "Clear",
    remove: zh ? "移除" : "Remove",
    path: zh ? "归档路径" : "Archive path",
    format: zh ? "输出格式" : "Output format",
    download: zh ? "下载归档" : "Download archive",
    downloaded: zh ? "已开始下载" : "Download started",
    inputTitle: zh ? "文件与归档格式" : "Files and archive format",
    inputDescription: zh
      ? "把 1–100 个普通文件确定性打包为 ZIP、TAR 或 TAR.GZ。"
      : "Package 1–100 regular files deterministically as ZIP, TAR, or TAR.GZ.",
    empty: zh ? "添加至少一个文件。" : "Add at least one file.",
    privacy: zh
      ? "文件可从兼容工具在当前应用内存中接收；文件、路径和结果不上传、不记录、不持久化，归档结果可继续发送。"
      : "A file can arrive from a compatible tool through current app memory. Files, paths, and results are never uploaded, logged, or persisted, and created archives can be sent onward.",
    limits: zh
      ? "最多 100 个文件；单文件 25 MiB、输入与输出各 100 MiB。源时间、权限和所有者不会写入归档。"
      : "Up to 100 files; 25 MiB per file and 100 MiB total input/output. Source timestamps, permissions, and ownership are not stored.",
    resultTitle: zh ? "创建结果" : "Created archive",
    resultDescription: zh
      ? "条目按路径排序，使用固定元数据和固定下载名。"
      : "Entries are path-sorted with fixed metadata and a fixed download name.",
    noResult: zh
      ? "归档创建完成后可在这里下载。"
      : "Create an archive to download it here.",
    files: zh ? "个文件" : "files",
    fileTooLarge: zh
      ? "每个文件不能超过 25 MiB。"
      : "Each file must be no larger than 25 MiB.",
    tooMany: zh ? "一次最多添加 100 个文件。" : "Add at most 100 files.",
    totalTooLarge: zh
      ? "输入文件总计不能超过 100 MiB。"
      : "Input files must not exceed 100 MiB in total.",
  };
}

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  if (error.code === "CANCELLED") return "归档创建已取消。";
  if (error.path === "timeout") return "归档创建超过 60 秒安全时限。";
  if (error.path === "format") return "请选择 ZIP、TAR 或 TAR.GZ。";
  if (error.path === "output") return "归档超过 100 MiB 输出上限。";
  if (error.path?.endsWith(".path"))
    return "归档路径必须唯一、相对且不含穿越、反斜杠或控制字符。";
  return "无法安全创建归档，请检查文件数量、大小和路径。";
}

export function ArchiveCreator({
  locale,
  executor = archiveCreationWorkerExecutor,
}: {
  locale: Locale;
  executor?: ToolExecutor<ArchiveCreationRequest, CreatedArchive>;
}) {
  const copy = copyFor(locale);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const nextId = React.useRef(1);
  const controllerRef = React.useRef<AbortController | null>(null);
  const [files, setFiles] = React.useState<SelectedFile[]>([]);
  const [format, setFormat] = React.useState<ArchiveCreationFormat>("zip");
  const [result, setResult] = React.useState<CreatedArchive | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [running, setRunning] = React.useState(false);
  const number = new Intl.NumberFormat(locale === "zh" ? "zh-CN" : "en");

  React.useEffect(() => () => controllerRef.current?.abort(), []);
  useToolFileInput(files[0]?.file ?? null, selectTransferredFile);
  useToolFileOutput(
    result
      ? {
          blob: result.blob,
          fileName: result.fileName,
          mediaType: result.mimeType,
        }
      : null,
  );

  function selectTransferredFile(file: File) {
    controllerRef.current?.abort();
    setRunning(false);
    if (file.size > maximumArchiveCreationFileBytes) {
      setError(copy.fileTooLarge);
      return;
    }
    setFiles([
      {
        id: nextId.current++,
        file,
        path: file.name,
      },
    ]);
    setResult(null);
    setError(null);
  }

  function chooseFiles(event: React.ChangeEvent<HTMLInputElement>) {
    const added = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (added.length === 0) return;
    if (files.length + added.length > maximumArchiveCreationFiles) {
      setError(copy.tooMany);
      return;
    }
    if (added.some((file) => file.size > maximumArchiveCreationFileBytes)) {
      setError(copy.fileTooLarge);
      return;
    }
    if (
      [...files.map((entry) => entry.file), ...added].reduce(
        (sum, file) => sum + file.size,
        0,
      ) > maximumArchiveCreationInputBytes
    ) {
      setError(copy.totalTooLarge);
      return;
    }
    const next = added.map((file) => ({
      id: nextId.current++,
      file,
      path: file.webkitRelativePath || file.name,
    }));
    controllerRef.current?.abort();
    setRunning(false);
    setFiles((current) => [...current, ...next]);
    setResult(null);
    setError(null);
  }

  function updatePath(id: number, path: string) {
    setFiles((current) =>
      current.map((entry) => (entry.id === id ? { ...entry, path } : entry)),
    );
    setResult(null);
    setError(null);
  }

  function remove(id: number) {
    setFiles((current) => current.filter((entry) => entry.id !== id));
    setResult(null);
    setError(null);
  }

  function clear() {
    controllerRef.current?.abort();
    controllerRef.current = null;
    setRunning(false);
    setFiles([]);
    setFormat("zip");
    setResult(null);
    setError(null);
  }

  async function create() {
    if (files.length === 0) return;
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setRunning(true);
    setError(null);
    const next = await executor.execute(
      {
        task: "archive-create",
        format,
        files: files.map(({ file, path }) => ({ file, path })),
      },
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
          <CardTitle>{copy.inputTitle}</CardTitle>
          <CardDescription>{copy.inputDescription}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <input
            ref={inputRef}
            className="sr-only"
            type="file"
            multiple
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
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">{copy.format}</legend>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(formatNames) as ArchiveCreationFormat[]).map(
                (candidate) => (
                  <Button
                    key={candidate}
                    type="button"
                    variant={format === candidate ? "default" : "outline"}
                    aria-pressed={format === candidate}
                    onClick={() => {
                      setFormat(candidate);
                      setResult(null);
                      setError(null);
                    }}
                  >
                    {formatNames[candidate]}
                  </Button>
                ),
              )}
            </div>
          </fieldset>
          {files.length === 0 ? (
            <p className="text-muted-foreground text-sm">{copy.empty}</p>
          ) : (
            <ol className="divide-y rounded-md border">
              {files.map((entry, index) => (
                <li key={entry.id} className="space-y-2 px-3 py-3">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="text-muted-foreground w-5 shrink-0 text-xs">
                      {index + 1}
                    </span>
                    <span className="min-w-0 flex-1 truncate font-mono text-sm">
                      {entry.file.name}
                    </span>
                    <span className="text-muted-foreground shrink-0 text-xs">
                      {number.format(entry.file.size)} bytes
                    </span>
                    <Button
                      size="icon"
                      className="size-8"
                      variant="ghost"
                      aria-label={`${copy.remove}: ${entry.file.name}`}
                      onClick={() => remove(entry.id)}
                    >
                      <X />
                    </Button>
                  </div>
                  <Input
                    value={entry.path}
                    aria-label={`${copy.path}: ${entry.file.name}`}
                    onChange={(event) =>
                      updatePath(entry.id, event.target.value)
                    }
                  />
                </li>
              ))}
            </ol>
          )}
          <div className="flex flex-wrap gap-2">
            {running ? (
              <Button
                variant="destructive"
                onClick={() => {
                  controllerRef.current?.abort();
                  controllerRef.current = null;
                  setRunning(false);
                }}
              >
                <Square />
                {copy.cancel}
              </Button>
            ) : (
              <Button
                disabled={files.length === 0}
                onClick={() => void create()}
              >
                <Play />
                {copy.create}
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
              <PackageOpen className="size-8" />
              {copy.noResult}
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap gap-2">
                <Badge variant="local">
                  {number.format(result.entryCount)} {copy.files}
                </Badge>
                <Badge variant="outline">{formatNames[result.format]}</Badge>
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
                  downloadArchiveBlob(result.blob, result.fileName);
                  toast.success(copy.downloaded);
                }}
              >
                <Download />
                {copy.download}
              </Button>
              <p className="text-muted-foreground flex items-center gap-2 text-xs">
                <Archive className="size-4" />
                {number.format(result.inputBytes)} →{" "}
                {number.format(result.outputBytes)} bytes
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
