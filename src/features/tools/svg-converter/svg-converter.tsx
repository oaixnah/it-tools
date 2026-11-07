"use client";

import {
  Clipboard,
  Download,
  Eraser,
  FileUp,
  Play,
  ShieldCheck,
  Square,
} from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { Locale } from "@/lib/i18n/config";
import type {
  SvgPngResult,
  SvgPngWorkerRequest,
} from "@/lib/tools/image-transformation/types";
import {
  createSvgDataUri,
  createSvgPngPlan,
} from "@/lib/tools/svg-safety/convert";
import { decodeSanitizedSvgBitmap } from "@/lib/tools/svg-safety/browser";
import { svgTextFilePolicy } from "@/lib/tools/svg-safety/file-import";
import {
  maximumSvgInputBytes,
  type SvgConversionMode,
  type SvgDataUriResult,
  type SvgPngPlan,
} from "@/lib/tools/svg-safety/types";
import type { ToolError, ToolExecutor } from "@/lib/tools/types";
import { svgPngWorkerExecutor } from "../image-transformation-worker-executor";
import {
  downloadImageBlob,
  useImageObjectUrl,
} from "../image-workbench-shared";
import {
  strictTextFileErrorMessage,
  TextFileOverwriteDialog,
  useStrictTextFileImport,
} from "../text/strict-text-file-import";
import { copyText, downloadText } from "../text/text-tool-shared";

const sample = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 120" width="160" height="120">
  <defs>
    <linearGradient id="paint" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" fill="#0f766e" />
      <stop offset="1" fill="#2563eb" />
    </linearGradient>
  </defs>
  <rect x="8" y="8" width="144" height="104" rx="24" fill="url(#paint)" />
  <text x="80" y="68" text-anchor="middle" fill="#ffffff" font-size="24">SVG</text>
</svg>`;

type ConversionResult =
  | { kind: "data-uri"; value: SvgDataUriResult }
  | { kind: "png"; value: SvgPngResult; plan: SvgPngPlan };

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    run: zh ? "转换 SVG" : "Convert SVG",
    cancel: zh ? "取消" : "Cancel",
    sample: zh ? "载入示例" : "Load sample",
    upload: zh ? "导入 SVG 文件" : "Upload SVG file",
    reset: zh ? "重置" : "Reset",
    mode: zh ? "转换模式" : "Conversion mode",
    dataUri: "Data URI",
    png: "PNG",
    width: zh ? "PNG 宽度" : "PNG width",
    height: zh ? "PNG 高度" : "PNG height",
    source: zh ? "SVG 原文" : "SVG source",
    placeholder: zh
      ? "粘贴 SVG；转换只消费安全净化结果"
      : "Paste SVG; conversion consumes only the sanitized result",
    privacy: zh
      ? "解析、净化和转换完全在当前浏览器进行。原文、文件名、文本节点、URL、Data URI 与 PNG 不进入历史、预设或工作区。"
      : "Parsing, sanitization, and conversion stay in this browser. Source, file names, text nodes, URLs, Data URIs, and PNG bytes are excluded from history, presets, and the workspace.",
    boundary: zh
      ? "Data URI 使用净化 SVG 的 UTF-8 Base64；PNG 只把净化 SVG 解码出的 ImageBitmap 转移到现有可取消图片 Worker。"
      : "Data URI uses UTF-8 Base64 of the sanitized SVG. PNG transfers only an ImageBitmap decoded from the sanitized SVG to the existing cancellable image Worker.",
    limits: zh
      ? "SVG 最多 2 MiB；PNG 每边 1–8192、最多 40 MP、25 MiB 输出和 30 秒；Data URI 最多 4 MiB。"
      : "SVG up to 2 MiB; PNG sides 1–8192, 40 MP, 25 MiB output, and 30 seconds; Data URI up to 4 MiB.",
    result: zh ? "转换结果" : "Conversion result",
    sanitized: zh ? "输出已先净化" : "Output was sanitized first",
    unchanged: zh ? "源内容符合 allowlist" : "Source matched the allowlist",
    removed: zh ? "已移除不允许内容" : "Disallowed content was removed",
    preview: zh ? "结果预览" : "Result preview",
    dataOutput: zh ? "Data URI 输出" : "Data URI output",
    copy: zh ? "复制 Data URI" : "Copy Data URI",
    download: zh ? "下载结果" : "Download result",
    copied: zh ? "已复制 Data URI" : "Data URI copied",
    copyFailed: zh ? "复制失败" : "Copy failed",
    downloaded: zh ? "已开始下载" : "Download started",
    empty: zh ? "输入 SVG 后运行转换。" : "Enter SVG, then convert it.",
    invalidFile: zh
      ? "文件必须是 2 MiB 内的有效 UTF-8 SVG 文本。"
      : "The file must be valid UTF-8 SVG text within 2 MiB.",
  };
}

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  if (error.code === "EMPTY_INPUT") return "请输入 SVG 原文。";
  if (error.code === "CANCELLED") return "转换已取消。";
  if (error.path === "width") return "PNG 宽度必须是 1–8192 的整数。";
  if (error.path === "height") return "PNG 高度必须是 1–8192 的整数。";
  if (error.path === "dimensions") return "PNG 总像素不能超过 40 MP。";
  if (error.path === "timeout") return "PNG 转换超过 30 秒。";
  if (error.path === "output") return "转换结果超过输出上限。";
  if (error.path === "root") return "XML 根元素必须是 SVG。";
  return "SVG 必须结构良好并满足首版安全策略与资源上限。";
}

export function SvgConverter({
  locale,
  executor = svgPngWorkerExecutor,
  decodeBitmap = decodeSanitizedSvgBitmap,
}: {
  locale: Locale;
  executor?: ToolExecutor<SvgPngWorkerRequest, SvgPngResult>;
  decodeBitmap?: (svg: string) => Promise<ImageBitmap>;
}) {
  const copy = copyFor(locale);
  const [source, setSource] = React.useState("");
  const [mode, setMode] = React.useState<SvgConversionMode>("data-uri");
  const [width, setWidth] = React.useState("512");
  const [height, setHeight] = React.useState("512");
  const [result, setResult] = React.useState<ConversionResult | null>(null);
  const [error, setError] = React.useState<ToolError | null>(null);
  const [running, setRunning] = React.useState(false);
  const controllerRef = React.useRef<AbortController | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const pngUrl = useImageObjectUrl(
    result?.kind === "png" ? result.value.blob : null,
  );

  React.useEffect(() => () => controllerRef.current?.abort(), []);

  function invalidate(change: () => void) {
    controllerRef.current?.abort();
    controllerRef.current = null;
    setRunning(false);
    change();
    setResult(null);
    setError(null);
    fileImport.clearFileError();
  }

  const fileImport = useStrictTextFileImport({
    locale,
    value: source,
    targetLabel: copy.source,
    policy: svgTextFilePolicy,
    maximumBytes: maximumSvgInputBytes,
    errorMessage: (fileError) =>
      fileError === "FILE_TOO_LARGE" ||
      fileError === "INVALID_UTF8" ||
      fileError === "READ_FAILED"
        ? copy.invalidFile
        : strictTextFileErrorMessage(fileError, locale),
    onImport: (value) => invalidate(() => setSource(value)),
  });

  async function run() {
    if (mode === "data-uri") {
      const next = createSvgDataUri(source);
      if (!next.ok) {
        setResult(null);
        setError(next.error);
        return;
      }
      setResult({ kind: "data-uri", value: next.value });
      setError(null);
      return;
    }
    const plan = createSvgPngPlan(source, Number(width), Number(height));
    if (!plan.ok) {
      setResult(null);
      setError(plan.error);
      return;
    }
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setRunning(true);
    setResult(null);
    setError(null);
    let bitmap: ImageBitmap;
    try {
      bitmap = await decodeBitmap(plan.value.svg);
    } catch {
      controllerRef.current = null;
      setRunning(false);
      setError({
        code: "INVALID_INPUT",
        message: "The sanitized SVG could not be decoded by this browser.",
        path: "bitmap",
      });
      return;
    }
    if (controller.signal.aborted) {
      bitmap.close();
      return;
    }
    const next = await executor.execute(
      {
        task: "svg-png",
        bitmap,
        width: plan.value.width,
        height: plan.value.height,
      },
      { signal: controller.signal },
    );
    if (controller.signal.aborted) return;
    controllerRef.current = null;
    setRunning(false);
    if (!next.ok) {
      if (next.error.code !== "CANCELLED") setError(next.error);
      return;
    }
    setResult({ kind: "png", value: next.value, plan: plan.value });
  }

  const sanitization =
    result?.kind === "data-uri" ? result.value : result?.plan;

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-muted/20 flex flex-wrap items-center gap-2 border-b p-3">
        {running ? (
          <Button
            type="button"
            size="sm"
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
          <Button type="button" size="sm" onClick={() => void run()}>
            <Play />
            {copy.run}
          </Button>
        )}
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => invalidate(() => setSource(sample))}
        >
          {copy.sample}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => fileInputRef.current?.click()}
        >
          <FileUp />
          {copy.upload}
        </Button>
        <input
          ref={fileInputRef}
          className="sr-only"
          type="file"
          accept={fileImport.accept}
          aria-label={copy.upload}
          onChange={(event) => void fileImport.upload(event)}
        />
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() =>
            invalidate(() => {
              setSource("");
              setMode("data-uri");
              setWidth("512");
              setHeight("512");
            })
          }
        >
          <Eraser />
          {copy.reset}
        </Button>
      </div>
      <div className="space-y-1 border-b px-3 py-2 text-xs">
        <p className="flex items-start gap-2 text-emerald-700 dark:text-emerald-300">
          <ShieldCheck className="mt-0.5 size-4 shrink-0" />
          {copy.privacy}
        </p>
        <p className="text-muted-foreground pl-6">{copy.boundary}</p>
        <p className="text-muted-foreground pl-6">{copy.limits}</p>
      </div>
      <div className="block lg:grid lg:flex-1 lg:grid-cols-2 lg:divide-x">
        <section className="flex min-h-96 flex-col gap-3 p-3">
          <div
            className="flex flex-wrap items-center gap-2"
            role="group"
            aria-label={copy.mode}
          >
            {(["data-uri", "png"] as const).map((value) => (
              <Button
                key={value}
                type="button"
                size="sm"
                variant="outline"
                className={
                  mode === value
                    ? "border-primary bg-accent text-accent-foreground"
                    : undefined
                }
                aria-pressed={mode === value}
                onClick={() => invalidate(() => setMode(value))}
              >
                {value === "data-uri" ? copy.dataUri : copy.png}
              </Button>
            ))}
          </div>
          {mode === "png" ? (
            <div className="grid grid-cols-2 gap-3">
              <label className="grid gap-1 text-xs font-semibold">
                {copy.width}
                <Input
                  type="number"
                  controlSize="sm"
                  min={1}
                  max={8192}
                  value={width}
                  aria-label={copy.width}
                  onChange={(event) =>
                    invalidate(() => setWidth(event.target.value))
                  }
                />
              </label>
              <label className="grid gap-1 text-xs font-semibold">
                {copy.height}
                <Input
                  type="number"
                  controlSize="sm"
                  min={1}
                  max={8192}
                  value={height}
                  aria-label={copy.height}
                  onChange={(event) =>
                    invalidate(() => setHeight(event.target.value))
                  }
                />
              </label>
            </div>
          ) : null}
          <label
            htmlFor="svg-converter-source"
            className="text-xs font-semibold"
          >
            {copy.source}
          </label>
          <Textarea
            id="svg-converter-source"
            value={source}
            placeholder={copy.placeholder}
            className="min-h-96 flex-1 resize-none font-mono text-xs"
            spellCheck={false}
            aria-invalid={Boolean(error || fileImport.fileError)}
            onChange={(event) =>
              invalidate(() => setSource(event.target.value))
            }
          />
          {fileImport.fileError ? (
            <p role="alert" className="text-destructive text-sm">
              {fileImport.fileError}
            </p>
          ) : null}
          {error ? (
            <p role="alert" className="text-destructive text-sm">
              {error.message === copy.invalidFile
                ? copy.invalidFile
                : localizedError(error, locale)}
            </p>
          ) : null}
        </section>

        <section className="flex min-h-96 flex-col">
          <div className="bg-muted/35 flex min-h-10 items-center gap-2 border-b px-3 py-2">
            <span className="mr-auto text-xs font-semibold">{copy.result}</span>
            {result?.kind === "data-uri" ? (
              <Button
                size="sm"
                variant="ghost"
                onClick={async () => {
                  try {
                    await copyText(result.value.artifact.content, locale);
                    toast.success(copy.copied);
                  } catch {
                    toast.error(copy.copyFailed);
                  }
                }}
              >
                <Clipboard />
                {copy.copy}
              </Button>
            ) : null}
            <Button
              size="sm"
              variant="ghost"
              disabled={!result}
              onClick={() => {
                if (!result) return;
                if (result.kind === "data-uri")
                  downloadText(
                    result.value.artifact.content,
                    result.value.artifact.fileName,
                    result.value.artifact.mediaType,
                  );
                else
                  downloadImageBlob(result.value.blob, result.value.fileName);
                toast.success(copy.downloaded);
              }}
            >
              <Download />
              {copy.download}
            </Button>
          </div>
          {result && sanitization ? (
            <div
              className="flex flex-1 flex-col gap-4 overflow-auto p-3"
              data-testid="svg-converter-result"
            >
              <div className="flex flex-wrap items-center gap-2">
                <strong>{copy.sanitized}</strong>
                <Badge variant="outline">
                  {sanitization.changedBySanitization
                    ? copy.removed
                    : copy.unchanged}
                </Badge>
                <Badge>{result.kind === "png" ? copy.png : copy.dataUri}</Badge>
              </div>
              {result.kind === "data-uri" ? (
                <div className="space-y-2">
                  <h2 className="text-xs font-semibold">{copy.dataOutput}</h2>
                  <Textarea
                    readOnly
                    value={result.value.artifact.content}
                    aria-label={copy.dataOutput}
                    className="min-h-48 font-mono text-xs"
                  />
                  <img
                    src={result.value.artifact.content}
                    alt={copy.preview}
                    referrerPolicy="no-referrer"
                    className="bg-checkerboard max-h-72 w-full rounded-md border object-contain p-3"
                  />
                </div>
              ) : pngUrl ? (
                <div className="space-y-2">
                  <div className="flex flex-wrap gap-2">
                    <Badge variant="local">
                      {result.value.outputWidth} × {result.value.outputHeight}
                    </Badge>
                    <Badge variant="outline">
                      {result.value.outputBytes} bytes
                    </Badge>
                  </div>
                  <img
                    src={pngUrl}
                    alt={copy.preview}
                    className="bg-checkerboard max-h-[32rem] w-full rounded-md border object-contain"
                  />
                </div>
              ) : null}
            </div>
          ) : (
            <p className="text-muted-foreground m-auto max-w-md p-6 text-center text-sm">
              {copy.empty}
            </p>
          )}
        </section>
      </div>
      <TextFileOverwriteDialog {...fileImport.overwriteDialogProps} />
    </div>
  );
}
