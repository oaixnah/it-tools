"use client";

import {
  Clipboard,
  Download,
  FileText,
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
import { Textarea } from "@/components/ui/textarea";
import { useToolFileInput } from "@/components/layout/tool-workspace-provider";
import type { Locale } from "@/lib/i18n/config";
import type {
  EncodingEvidence,
  TextEncodingDiagnosticCode,
  TextEncodingInspectionResult,
  TextEncodingWorkerRequest,
} from "@/lib/tools/file-inspection/text-encoding-types";
import type { ToolError, ToolExecutor } from "@/lib/tools/types";
import { copyText, downloadText } from "../text/text-tool-shared";
import { textEncodingWorkerExecutor } from "./worker-executor";

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    choose: zh ? "选择文件" : "Choose file",
    selected: zh ? "已选择文件" : "Selected file",
    inspect: zh ? "检查文本编码" : "Inspect text encoding",
    cancel: zh ? "取消" : "Cancel",
    clear: zh ? "清空" : "Clear",
    copy: zh ? "复制 JSON 报告" : "Copy JSON report",
    download: zh ? "下载 JSON" : "Download JSON",
    downloaded: zh ? "已开始下载" : "Download started",
    inputTitle: zh ? "本地文本文件" : "Local text file",
    inputDescription: zh
      ? "最多读取文件开头 256 KiB；预览最多使用 16 KiB。"
      : "Reads at most the first 256 KiB; the preview uses at most 16 KiB.",
    privacy: zh
      ? "文件可从兼容工具在当前应用内存中接收；文件名、原始字节和预览文本不上传、不记录、不持久化，报告仍不含这些内容。"
      : "A file can arrive from a compatible tool through current app memory. Its name, raw bytes, and preview text are never uploaded, logged, or persisted, and remain excluded from the report.",
    empty: zh ? "选择文件后开始检查。" : "Choose a file to begin.",
    resultTitle: zh ? "文本编码报告" : "Text encoding report",
    resultDescription: zh
      ? "BOM 与严格 Unicode 验证优先；统计候选只作为启发式证据。"
      : "BOM and strict Unicode validation take priority; statistical candidates remain heuristic.",
    primary: zh ? "主结论" : "Primary conclusion",
    evidence: zh ? "证据" : "Evidence",
    bom: "BOM",
    strictUtf8: zh ? "严格 UTF-8" : "Strict UTF-8",
    likelyBinary: zh ? "疑似二进制" : "Likely binary",
    candidates: zh ? "统计与结构候选" : "Structural and statistical candidates",
    diagnostics: zh ? "诊断" : "Diagnostics",
    preview: zh ? "只读预览" : "Read-only preview",
    previewDescription: zh
      ? "预览不会进入复制或下载的报告。"
      : "The preview is never included in copied or downloaded reports.",
    none: zh ? "无" : "None",
    yes: zh ? "是" : "Yes",
    no: zh ? "否" : "No",
    unavailable: zh
      ? "没有安全可用的文本预览。"
      : "No safe text preview is available.",
    confidence: zh ? "置信度" : "Confidence",
    language: zh ? "语言" : "Language",
    previewMeta: zh ? "预览字符" : "Preview characters",
  };
}

const evidenceCopy: Record<Locale, Record<EncodingEvidence, string>> = {
  zh: {
    bom: "BOM 确定证据",
    strict: "严格 Unicode 验证",
    structural: "无 BOM 结构推断",
    heuristic: "统计候选",
    ambiguous: "ASCII 歧义",
    none: "无结论",
  },
  en: {
    bom: "BOM evidence",
    strict: "Strict Unicode validation",
    structural: "No-BOM structural inference",
    heuristic: "Statistical candidate",
    ambiguous: "ASCII ambiguity",
    none: "No conclusion",
  },
};

const diagnosticCopy: Record<
  Locale,
  Record<TextEncodingDiagnosticCode, string>
> = {
  zh: {
    EMPTY_FILE: "文件为空。",
    SHORT_SAMPLE: "样本较短，结论可能有限。",
    ASCII_AMBIGUOUS: "纯 ASCII 可由多种兼容编码表示。",
    NO_BOM_INFERENCE: "该结论没有 BOM，只能视为推断。",
    TRUNCATED_CODE_UNIT: "切片末尾的不完整 UTF 码元已安全移除。",
    INVALID_UNICODE_SEQUENCE: "样本含有不符合声明 Unicode 编码的序列。",
    LOW_CONFIDENCE: "统计候选置信度较低。",
    LIKELY_BINARY: "控制字符或 NUL 分布显示该文件可能是二进制。",
    UNSUPPORTED_PREVIEW_ENCODING: "浏览器不支持用该候选生成严格预览。",
    PREVIEW_TRUNCATED: "预览已按安全上限截断。",
  },
  en: {
    EMPTY_FILE: "The file is empty.",
    SHORT_SAMPLE: "The sample is short, so conclusions may be limited.",
    ASCII_AMBIGUOUS:
      "Pure ASCII can be represented by multiple compatible encodings.",
    NO_BOM_INFERENCE: "This conclusion has no BOM and remains an inference.",
    TRUNCATED_CODE_UNIT:
      "An incomplete UTF code unit at the slice boundary was safely removed.",
    INVALID_UNICODE_SEQUENCE:
      "The sample contains a sequence invalid for the claimed Unicode encoding.",
    LOW_CONFIDENCE: "The statistical candidate has low confidence.",
    LIKELY_BINARY:
      "The control-character or NUL distribution suggests binary data.",
    UNSUPPORTED_PREVIEW_ENCODING:
      "The browser cannot create a strict preview for this candidate.",
    PREVIEW_TRUNCATED: "The preview was truncated at its safety limit.",
  },
};

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  if (error.code === "CANCELLED") return "文本编码检查已取消。";
  if (error.path === "timeout") return "文本编码检查超过 30 秒安全时限。";
  if (error.path === "worker")
    return "文件检查组件不可用；请先联网打开并使用一次此工具。";
  if (error.path === "file") return "无法读取所选文件。";
  return "无法检查该文件的文本编码。";
}

export function TextEncodingInspector({
  locale,
  executor = textEncodingWorkerExecutor,
}: {
  locale: Locale;
  executor?: ToolExecutor<
    TextEncodingWorkerRequest,
    TextEncodingInspectionResult
  >;
}) {
  const copy = copyFor(locale);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const controllerRef = React.useRef<AbortController | null>(null);
  const [file, setFile] = React.useState<File | null>(null);
  const [result, setResult] =
    React.useState<TextEncodingInspectionResult | null>(null);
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
      { task: "text-encoding", file },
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
  const primaryEvidence = result?.report.primary?.evidence ?? "none";

  return (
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
              <Badge variant={primaryEvidence === "bom" ? "local" : "outline"}>
                {evidenceCopy[locale][primaryEvidence]}
              </Badge>
            ) : null}
          </div>
          <CardDescription>{copy.resultDescription}</CardDescription>
        </CardHeader>
        <CardContent>
          {!result ? (
            <div className="text-muted-foreground flex min-h-56 flex-col items-center justify-center gap-2 text-center text-sm">
              <FileText className="size-8" />
              {copy.empty}
            </div>
          ) : (
            <div className="space-y-5">
              <dl className="grid gap-4 sm:grid-cols-2">
                <div>
                  <dt className="text-muted-foreground text-xs">
                    {copy.primary}
                  </dt>
                  <dd className="mt-1 font-mono text-sm">
                    {result.report.primary?.encoding ?? copy.none}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground text-xs">
                    {copy.evidence}
                  </dt>
                  <dd className="mt-1 text-sm">
                    {evidenceCopy[locale][primaryEvidence]}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground text-xs">{copy.bom}</dt>
                  <dd className="mt-1 font-mono text-sm">
                    {result.report.bom ?? copy.none}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground text-xs">
                    {copy.strictUtf8}
                  </dt>
                  <dd className="mt-1 text-sm">
                    {result.report.strictUtf8 ? copy.yes : copy.no}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground text-xs">
                    {copy.likelyBinary}
                  </dt>
                  <dd className="mt-1 text-sm">
                    {result.report.likelyBinary ? copy.yes : copy.no}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground text-xs">
                    {copy.previewMeta}
                  </dt>
                  <dd className="mt-1 font-mono text-sm">
                    {number.format(result.report.preview.characters)}
                  </dd>
                </div>
              </dl>

              <section>
                <h3 className="text-sm font-semibold">{copy.candidates}</h3>
                {result.report.candidates.length ? (
                  <ul className="mt-2 space-y-2">
                    {result.report.candidates.map((candidate, index) => (
                      <li
                        key={`${candidate.name}-${candidate.source}-${index}`}
                        className="bg-muted/35 rounded-md border p-3 text-sm"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <strong>{candidate.name}</strong>
                          <Badge variant="outline">{candidate.source}</Badge>
                        </div>
                        <p className="text-muted-foreground mt-1 text-xs">
                          {copy.confidence}: {candidate.confidence}
                          {candidate.language
                            ? ` · ${copy.language}: ${candidate.language}`
                            : ""}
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

              <section>
                <h3 className="text-sm font-semibold">{copy.diagnostics}</h3>
                {result.report.diagnostics.length ? (
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
                    {result.report.diagnostics.map((item, index) => (
                      <li key={`${item.code}-${item.path}-${index}`}>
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

              <section>
                <h3 className="text-sm font-semibold">{copy.preview}</h3>
                <p className="text-muted-foreground mt-1 text-xs">
                  {copy.previewDescription}
                </p>
                {result.preview === null ? (
                  <p className="text-muted-foreground mt-2 text-sm">
                    {copy.unavailable}
                  </p>
                ) : (
                  <Textarea
                    className="mt-2 min-h-40 font-mono"
                    aria-label={copy.preview}
                    readOnly
                    value={result.preview}
                  />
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
                      "text-encoding-report.json",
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
