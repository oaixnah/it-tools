"use client";

import {
  Clipboard,
  Download,
  FileSearch,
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToolFileInput } from "@/components/layout/tool-workspace-provider";
import type { Locale } from "@/lib/i18n/config";
import type {
  FileTypeDiagnosticCode,
  FileTypeInspectionResult,
  FileTypeWorkerRequest,
} from "@/lib/tools/file-inspection/types";
import type { ToolError, ToolExecutor } from "@/lib/tools/types";
import { copyText, downloadText } from "../text/text-tool-shared";
import { FileTypeBatch } from "./file-type-batch";
import { fileInspectionWorkerExecutor } from "./worker-executor";

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    inputType: zh ? "输入类型" : "Input type",
    singleFile: zh ? "单文件" : "Single file",
    batchFiles: zh ? "批量文件" : "File batch",
    choose: zh ? "选择文件" : "Choose file",
    selected: zh ? "已选择文件" : "Selected file",
    inspect: zh ? "检查文件类型" : "Inspect file type",
    cancel: zh ? "取消" : "Cancel",
    clear: zh ? "清空" : "Clear",
    copy: zh ? "复制 JSON 报告" : "Copy JSON report",
    download: zh ? "下载 JSON" : "Download JSON",
    downloaded: zh ? "已开始下载" : "Download started",
    inputTitle: zh ? "本地文件" : "Local file",
    inputDescription: zh
      ? "选择一个文件；只读取最多 64 KiB 文件头。"
      : "Choose one file; only up to 64 KiB of its header is read.",
    privacy: zh
      ? "文件可从兼容工具在当前应用内存中接收；文件名、原始字节、预览和报告不上传、不记录、不持久化。"
      : "A file can arrive from a compatible tool through current app memory. Its name, raw bytes, preview, and report are never uploaded, logged, or persisted.",
    empty: zh ? "选择文件后开始检查。" : "Choose a file to begin.",
    resultTitle: zh ? "文件类型报告" : "File type report",
    resultDescription: zh
      ? "Magic Number 是主要证据；扩展名和浏览器 MIME 仅用于比较。"
      : "Magic Number is the primary evidence; extension and browser MIME are compared only.",
    fileSize: zh ? "文件大小" : "File size",
    extension: zh ? "扩展名声明" : "Extension claim",
    mime: zh ? "浏览器 MIME 声明" : "Browser MIME claim",
    magic: "Magic Number",
    confidence: zh ? "置信度" : "Confidence",
    inspected: zh ? "已检查字节" : "Inspected bytes",
    diagnostics: zh ? "诊断" : "Diagnostics",
    none: zh ? "无" : "None",
    unknown: zh ? "未知" : "Unknown",
    recognized: zh ? "已识别" : "Recognized",
    unrecognized: zh ? "未识别" : "Unrecognized",
  };
}

const consistencyCopy: Record<
  Locale,
  Record<FileTypeInspectionResult["report"]["consistency"], string>
> = {
  zh: {
    matched: "声明一致",
    conflict: "声明冲突",
    "magic-only": "仅 Magic 可识别",
    unverified: "声明未经验证",
    ambiguous: "Magic 结果不唯一",
    unknown: "未知类型",
  },
  en: {
    matched: "Claims match",
    conflict: "Claims conflict",
    "magic-only": "Magic only",
    unverified: "Claims unverified",
    ambiguous: "Ambiguous magic",
    unknown: "Unknown type",
  },
};

const diagnosticCopy: Record<Locale, Record<FileTypeDiagnosticCode, string>> = {
  zh: {
    EMPTY_FILE: "文件为空，没有可检查的内容。",
    TRUNCATED_SIGNATURE: "文件头看起来像已知签名，但数据不足。",
    UNKNOWN_SIGNATURE: "文件头没有匹配首版签名表。",
    AMBIGUOUS_MAGIC: "文件头同时匹配多个不同格式。",
    UNRECOGNIZED_EXTENSION: "扩展名不在首版映射表中。",
    UNRECOGNIZED_MIME: "浏览器 MIME 不在首版映射表中。",
    CLAIM_CONFLICT: "扩展名或浏览器 MIME 与 Magic Number 不一致。",
  },
  en: {
    EMPTY_FILE: "The file is empty and has no content to inspect.",
    TRUNCATED_SIGNATURE:
      "The header resembles a known signature but is incomplete.",
    UNKNOWN_SIGNATURE:
      "The header does not match this version's signature table.",
    AMBIGUOUS_MAGIC: "The header matches more than one distinct format.",
    UNRECOGNIZED_EXTENSION:
      "The extension is not in this version's mapping table.",
    UNRECOGNIZED_MIME:
      "The browser MIME is not in this version's mapping table.",
    CLAIM_CONFLICT:
      "The extension or browser MIME conflicts with Magic Number.",
  },
};

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  if (error.code === "CANCELLED") return "文件检查已取消。";
  if (error.path === "timeout") return "文件检查超过 30 秒安全时限。";
  if (error.path === "worker")
    return "文件检查组件不可用；请先联网打开并使用一次此工具。";
  if (error.path === "file") return "无法读取所选文件。";
  return "无法检查该文件。";
}

function ClaimValue({
  value,
  recognized,
  none,
  recognizedLabel,
  unrecognizedLabel,
}: {
  value: string | null;
  recognized: boolean;
  none: string;
  recognizedLabel: string;
  unrecognizedLabel: string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="font-mono text-sm">{value ?? none}</span>
      {value ? (
        <Badge variant="outline">
          {recognized ? recognizedLabel : unrecognizedLabel}
        </Badge>
      ) : null}
    </div>
  );
}

export function FileTypeInspector({
  locale,
  executor = fileInspectionWorkerExecutor,
}: {
  locale: Locale;
  executor?: ToolExecutor<FileTypeWorkerRequest, FileTypeInspectionResult>;
}) {
  const copy = copyFor(locale);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const controllerRef = React.useRef<AbortController | null>(null);
  const [inputKind, setInputKind] = React.useState<"single" | "batch">(
    "single",
  );
  const [file, setFile] = React.useState<File | null>(null);
  const [result, setResult] = React.useState<FileTypeInspectionResult | null>(
    null,
  );
  const [error, setError] = React.useState<string | null>(null);
  const [running, setRunning] = React.useState(false);

  React.useEffect(() => () => controllerRef.current?.abort(), []);

  useToolFileInput(inputKind === "single" ? file : null, selectFile);

  function selectFile(next: File) {
    controllerRef.current?.abort();
    setRunning(false);
    setInputKind("single");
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
      { task: "file-type", file },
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

  return (
    <div className="space-y-4">
      <div className="bg-muted/35 flex flex-wrap items-center gap-2 rounded-md border px-3 py-2">
        <label className="inline-flex items-center gap-1.5 text-xs">
          <span>{copy.inputType}</span>
          <Select
            value={inputKind}
            onValueChange={(value) => {
              clear();
              setInputKind(value as "single" | "batch");
            }}
          >
            <SelectTrigger aria-label={copy.inputType} controlSize="sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="single">{copy.singleFile}</SelectItem>
              <SelectItem value="batch">{copy.batchFiles}</SelectItem>
            </SelectContent>
          </Select>
        </label>
      </div>

      {inputKind === "batch" ? (
        <FileTypeBatch locale={locale} executor={executor} />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
          <Card>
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
                  <p className="text-muted-foreground text-xs">
                    {copy.selected}
                  </p>
                  <p className="mt-1 font-mono text-sm break-all">
                    {file.name}
                  </p>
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
                <Button
                  variant="ghost"
                  onClick={clear}
                  disabled={!file && !result}
                >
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

          <Card aria-live="polite">
            <CardHeader>
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle>{copy.resultTitle}</CardTitle>
                {result ? (
                  <Badge
                    variant={
                      result.report.consistency === "matched"
                        ? "local"
                        : "outline"
                    }
                  >
                    {consistencyCopy[locale][result.report.consistency]}
                  </Badge>
                ) : null}
              </div>
              <CardDescription>{copy.resultDescription}</CardDescription>
            </CardHeader>
            <CardContent>
              {!result ? (
                <div className="text-muted-foreground flex min-h-56 flex-col items-center justify-center gap-2 text-center text-sm">
                  <FileSearch className="size-8" />
                  {copy.empty}
                </div>
              ) : (
                <div className="space-y-5">
                  <dl className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <dt className="text-muted-foreground text-xs">
                        {copy.fileSize}
                      </dt>
                      <dd className="mt-1 font-mono text-sm">
                        {number.format(result.report.fileSize)} bytes
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground text-xs">
                        {copy.inspected}
                      </dt>
                      <dd className="mt-1 font-mono text-sm">
                        {number.format(result.report.magic.inspectedBytes)}{" "}
                        bytes
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground text-xs">
                        {copy.extension}
                      </dt>
                      <dd className="mt-1">
                        <ClaimValue
                          value={result.report.extension.value}
                          recognized={result.report.extension.recognized}
                          none={copy.none}
                          recognizedLabel={copy.recognized}
                          unrecognizedLabel={copy.unrecognized}
                        />
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground text-xs">
                        {copy.mime}
                      </dt>
                      <dd className="mt-1">
                        <ClaimValue
                          value={result.report.declaredMime.value}
                          recognized={result.report.declaredMime.recognized}
                          none={copy.none}
                          recognizedLabel={copy.recognized}
                          unrecognizedLabel={copy.unrecognized}
                        />
                      </dd>
                    </div>
                  </dl>

                  <section>
                    <h3 className="text-sm font-semibold">{copy.magic}</h3>
                    {result.report.magic.matches.length ? (
                      <ul className="mt-2 space-y-2">
                        {result.report.magic.matches.map((item) => (
                          <li
                            key={`${item.typeId}-${item.offset}`}
                            className="bg-muted/35 rounded-md border p-3 text-sm"
                          >
                            <div className="flex flex-wrap items-center gap-2">
                              <strong>{item.label}</strong>
                              <Badge variant="outline">{item.typeId}</Badge>
                            </div>
                            <p className="text-muted-foreground mt-1 font-mono text-xs">
                              {item.mime} · offset {item.offset} ·{" "}
                              {copy.confidence}: {item.confidence}
                            </p>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-muted-foreground mt-2 text-sm">
                        {copy.unknown}
                      </p>
                    )}
                  </section>

                  <section>
                    <h3 className="text-sm font-semibold">
                      {copy.diagnostics}
                    </h3>
                    {result.report.diagnostics.length ? (
                      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
                        {result.report.diagnostics.map((item) => (
                          <li key={`${item.code}-${item.path}`}>
                            {diagnosticCopy[locale][item.code]}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-muted-foreground mt-2 text-sm">
                        {copy.none}
                      </p>
                    )}
                  </section>

                  <div className="flex flex-wrap gap-2 border-t pt-4">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => void copyText(result.reportJson, locale)}
                    >
                      <Clipboard />
                      {copy.copy}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        downloadText(
                          result.reportJson,
                          "file-type-report.json",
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
      )}
    </div>
  );
}
