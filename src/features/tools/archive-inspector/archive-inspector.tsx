"use client";

import {
  Archive,
  Clipboard,
  Download,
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
import type {
  ArchiveDiagnosticCode,
  ArchiveInspectionResult,
  ArchiveWorkerRequest,
} from "@/lib/tools/file-inspection/archive-types";
import type { ToolError, ToolExecutor } from "@/lib/tools/types";
import { useToolFileInput } from "@/components/layout/tool-workspace-provider";
import { copyText, downloadText } from "../text/text-tool-shared";
import { archiveInspectionWorkerExecutor } from "./worker-executor";

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    choose: zh ? "选择归档文件" : "Choose archive",
    selected: zh ? "已选择文件" : "Selected file",
    inspect: zh ? "检查归档" : "Inspect archive",
    cancel: zh ? "取消" : "Cancel",
    clear: zh ? "清空" : "Clear",
    copy: zh ? "复制 JSON 报告" : "Copy JSON report",
    download: zh ? "下载 JSON" : "Download JSON",
    downloaded: zh ? "已开始下载" : "Download started",
    inputTitle: zh ? "本地归档文件" : "Local archive file",
    inputDescription: zh
      ? "只读检查 ZIP、TAR 或 Gzip 的结构元数据，不解压内容。"
      : "Read ZIP, TAR, or Gzip structure metadata without extracting content.",
    privacy: zh
      ? "归档可从兼容工具在当前应用内存中接收；归档、条目名称和报告不上传、不记录、不持久化。"
      : "An archive can arrive from a compatible tool through current app memory. The archive, entry names, and report are never uploaded, logged, or persisted.",
    limits: zh
      ? "最多列出 10,000 个条目并读取 8 MiB 目录或头部数据。"
      : "Lists at most 10,000 entries and reads at most 8 MiB of directory or header data.",
    empty: zh ? "选择归档文件后开始检查。" : "Choose an archive to begin.",
    resultTitle: zh ? "归档结构报告" : "Archive structure report",
    resultDescription: zh
      ? "报告仅包含结构元数据；加密条目只标记，不尝试破解。"
      : "The report contains structure metadata only. Encrypted entries are flagged, never cracked.",
    format: zh ? "格式" : "Format",
    fileSize: zh ? "文件大小" : "File size",
    inspectedBytes: zh ? "已检查元数据" : "Inspected metadata",
    declaredEntries: zh ? "声明条目数" : "Declared entries",
    listedEntries: zh ? "已列出条目" : "Listed entries",
    encryptedEntries: zh ? "加密条目" : "Encrypted entries",
    entries: zh ? "条目" : "Entries",
    entryTable: zh ? "可滚动归档条目表" : "Scrollable archive entry table",
    path: zh ? "路径" : "Path",
    kind: zh ? "类型" : "Kind",
    size: zh ? "原始大小" : "Original size",
    compressed: zh ? "压缩大小" : "Compressed size",
    method: zh ? "方法" : "Method",
    modified: zh ? "修改时间" : "Modified",
    encrypted: zh ? "加密" : "Encrypted",
    yes: zh ? "是" : "Yes",
    no: zh ? "否" : "No",
    none: zh ? "无" : "None",
    unknown: zh ? "未知" : "Unknown",
    diagnostics: zh ? "诊断" : "Diagnostics",
  };
}

const diagnosticCopy: Record<Locale, Record<ArchiveDiagnosticCode, string>> = {
  zh: {
    EMPTY_FILE: "文件为空，没有可检查的归档结构。",
    UNSUPPORTED_FORMAT: "文件不是首版支持的 ZIP、TAR 或 Gzip 格式。",
    TRUNCATED_ARCHIVE: "归档结构被截断，无法继续安全读取。",
    CORRUPT_STRUCTURE: "归档目录或头部结构无效。",
    ENCRYPTED_ENTRY: "归档包含加密条目；本工具不会解密或破解。",
    RESOURCE_LIMIT: "已达到 10,000 条目或 8 MiB 元数据安全上限。",
    UNSUPPORTED_ZIP64: "归档使用当前版本不完整支持的 ZIP64 元数据。",
    UNSUPPORTED_MULTIDISK: "当前版本不支持多磁盘 ZIP。",
    NAME_ENCODING_FALLBACK:
      "部分 ZIP 条目名称缺少 UTF-8 标记，已使用安全替代解码。",
  },
  en: {
    EMPTY_FILE: "The file is empty and has no archive structure to inspect.",
    UNSUPPORTED_FORMAT:
      "The file is not a ZIP, TAR, or Gzip archive supported by this version.",
    TRUNCATED_ARCHIVE:
      "The archive structure is truncated and cannot be read safely.",
    CORRUPT_STRUCTURE: "The archive directory or header structure is invalid.",
    ENCRYPTED_ENTRY:
      "The archive contains encrypted entries. This tool never decrypts or cracks them.",
    RESOURCE_LIMIT:
      "The 10,000-entry or 8 MiB metadata safety limit was reached.",
    UNSUPPORTED_ZIP64:
      "The archive uses ZIP64 metadata not fully supported by this version.",
    UNSUPPORTED_MULTIDISK:
      "Multi-disk ZIP archives are not supported by this version.",
    NAME_ENCODING_FALLBACK:
      "Some ZIP entry names lack a UTF-8 flag and use safe fallback decoding.",
  },
};

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  if (error.code === "CANCELLED") return "归档检查已取消。";
  if (error.path === "timeout") return "归档检查超过 30 秒安全时限。";
  if (error.path === "worker")
    return "文件检查组件不可用；请先联网打开并使用一次此工具。";
  if (error.path === "metadata") return "归档元数据超过 8 MiB 安全上限。";
  if (error.path === "file") return "无法读取所选归档文件。";
  return "无法检查该归档。";
}

export function ArchiveInspector({
  locale,
  executor = archiveInspectionWorkerExecutor,
}: {
  locale: Locale;
  executor?: ToolExecutor<ArchiveWorkerRequest, ArchiveInspectionResult>;
}) {
  const copy = copyFor(locale);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const controllerRef = React.useRef<AbortController | null>(null);
  const [file, setFile] = React.useState<File | null>(null);
  const [result, setResult] = React.useState<ArchiveInspectionResult | null>(
    null,
  );
  const [error, setError] = React.useState<string | null>(null);
  const [running, setRunning] = React.useState(false);

  React.useEffect(() => () => controllerRef.current?.abort(), []);

  useToolFileInput(file, selectFile);

  function selectFile(next: File) {
    controllerRef.current?.abort();
    setRunning(false);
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
      { task: "archive", file },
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

  const number = new Intl.NumberFormat(locale === "zh" ? "zh-CN" : "en");
  const report = result?.report;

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
            accept=".zip,.tar,.tgz,.gz,application/zip,application/gzip,application/x-tar"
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
          <div className="flex flex-wrap gap-2">
            {running ? (
              <Button onClick={cancel} variant="destructive">
                <Square />
                {copy.cancel}
              </Button>
            ) : (
              <Button onClick={() => void inspect()} disabled={!file}>
                <Play />
                {copy.inspect}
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
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle>{copy.resultTitle}</CardTitle>
            {report ? <Badge variant="outline">{report.format}</Badge> : null}
          </div>
          <CardDescription>{copy.resultDescription}</CardDescription>
        </CardHeader>
        <CardContent>
          {!report ? (
            <div className="text-muted-foreground flex min-h-56 flex-col items-center justify-center gap-2 text-center text-sm">
              <Archive className="size-8" />
              {copy.empty}
            </div>
          ) : (
            <div className="min-w-0 space-y-5">
              <dl className="grid gap-3 text-sm sm:grid-cols-2 xl:grid-cols-3">
                {[
                  [copy.format, report.format],
                  [copy.fileSize, `${number.format(report.fileSize)} bytes`],
                  [
                    copy.inspectedBytes,
                    `${number.format(report.inspectedBytes)} bytes`,
                  ],
                  [
                    copy.declaredEntries,
                    report.declaredEntryCount === null
                      ? copy.unknown
                      : number.format(report.declaredEntryCount),
                  ],
                  [copy.listedEntries, number.format(report.listedEntryCount)],
                  [
                    copy.encryptedEntries,
                    number.format(report.encryptedEntryCount),
                  ],
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-muted-foreground text-xs">{label}</dt>
                    <dd className="mt-1 font-mono">{value}</dd>
                  </div>
                ))}
              </dl>

              <section>
                <h3 className="text-sm font-semibold">{copy.entries}</h3>
                {report.entries.length ? (
                  <div
                    className="mt-2 max-h-[28rem] overflow-auto rounded-md border"
                    role="region"
                    aria-label={copy.entryTable}
                    tabIndex={0}
                  >
                    <table className="w-full min-w-[52rem] text-left text-sm">
                      <thead className="bg-muted sticky top-0">
                        <tr>
                          <th className="px-3 py-2">#</th>
                          <th className="px-3 py-2">{copy.path}</th>
                          <th className="px-3 py-2">{copy.kind}</th>
                          <th className="px-3 py-2">{copy.size}</th>
                          <th className="px-3 py-2">{copy.compressed}</th>
                          <th className="px-3 py-2">{copy.method}</th>
                          <th className="px-3 py-2">{copy.modified}</th>
                          <th className="px-3 py-2">{copy.encrypted}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {report.entries.map((entry) => (
                          <tr
                            key={entry.index}
                            className="border-t"
                            data-testid="archive-entry"
                          >
                            <td className="px-3 py-2 font-mono">
                              {entry.index + 1}
                            </td>
                            <td className="max-w-80 px-3 py-2 font-mono break-all">
                              {entry.path ?? copy.none}
                            </td>
                            <td className="px-3 py-2">{entry.kind}</td>
                            <td className="px-3 py-2 font-mono">
                              {entry.uncompressedSize === null
                                ? copy.unknown
                                : number.format(entry.uncompressedSize)}
                            </td>
                            <td className="px-3 py-2 font-mono">
                              {entry.compressedSize === null
                                ? copy.unknown
                                : number.format(entry.compressedSize)}
                            </td>
                            <td className="px-3 py-2">{entry.method}</td>
                            <td className="px-3 py-2 font-mono">
                              {entry.modifiedAt ?? copy.unknown}
                            </td>
                            <td className="px-3 py-2">
                              {entry.encrypted ? copy.yes : copy.no}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-muted-foreground mt-2 text-sm">
                    {copy.none}
                  </p>
                )}
              </section>

              <section>
                <h3 className="text-sm font-semibold">{copy.diagnostics}</h3>
                {report.diagnostics.length ? (
                  <ul className="mt-2 space-y-2">
                    {report.diagnostics.map((item, index) => (
                      <li
                        key={`${item.code}-${item.entryIndex ?? "file"}-${index}`}
                        className="bg-muted/35 rounded-md border p-3 text-sm"
                      >
                        <Badge variant="outline">{item.code}</Badge>
                        <p className="mt-2">
                          {diagnosticCopy[locale][item.code]}
                        </p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-muted-foreground mt-2 text-sm">
                    {copy.none}
                  </p>
                )}
              </section>

              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  onClick={() =>
                    void copyText(result.reportJson, locale).then(() =>
                      toast.success(copy.copy),
                    )
                  }
                >
                  <Clipboard />
                  {copy.copy}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    downloadText(
                      result.reportJson,
                      "archive-report.json",
                      "application/json;charset=utf-8",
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
