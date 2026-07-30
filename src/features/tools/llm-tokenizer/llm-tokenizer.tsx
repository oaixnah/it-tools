"use client";

import {
  Braces,
  Clipboard,
  Download,
  Eraser,
  LoaderCircle,
  Play,
  ShieldCheck,
  Square,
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
import { Textarea } from "@/components/ui/textarea";
import type { Locale } from "@/lib/i18n/config";
import { openAiModelCatalog } from "@/lib/tools/ai-development/catalog";
import {
  tokenizerMaxUtf8Bytes,
  type TokenizerRequest,
  type TokenizerResult,
} from "@/lib/tools/ai-development/tokenizer-types";
import type { OpenAiModelId } from "@/lib/tools/ai-development/types";
import type { ToolError, ToolExecutor } from "@/lib/tools/types";
import { copyText, downloadText } from "../text/text-tool-shared";
import { tokenizerWorkerExecutor } from "./worker-executor";

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    inputTitle: zh ? "纯文本输入" : "Plain-text input",
    inputDescription: zh
      ? "选择版本化模型并在本地计算 o200k_base Token。"
      : "Choose a versioned model and count o200k_base tokens locally.",
    model: zh ? "OpenAI 模型" : "OpenAI model",
    text: zh ? "待计数文本" : "Text to count",
    placeholder: zh
      ? "粘贴 Prompt 或其他纯文本…"
      : "Paste a prompt or other plain text…",
    count: zh ? "计算 Token" : "Count tokens",
    cancel: zh ? "取消" : "Cancel",
    clear: zh ? "清空" : "Clear",
    counting: zh ? "本地计算中…" : "Counting locally…",
    privacy: zh
      ? "文本与报告仅保留在当前页面内存中，不上传、不进入历史或工作区。"
      : "Text and reports stay only in this page's memory: no upload, history, or workspace persistence.",
    limit: zh
      ? "输入上限为 1 MiB UTF-8；Worker 最长运行 30 秒。"
      : "Input is limited to 1 MiB of UTF-8 data; the Worker has a 30-second ceiling.",
    boundaryTitle: zh ? "计数边界" : "Counting boundary",
    boundary: zh
      ? "这是纯文本本地计数，不包含图片、文件、消息边界、工具 Schema 或完整 API 请求开销。"
      : "This is local plain-text counting. It excludes images, files, message framing, tool schemas, and other full API request overhead.",
    resultTitle: zh ? "Token 与上下文报告" : "Token and context report",
    resultDescription: zh
      ? "目录日期、模型上限与编码器均来自版本化离线契约。"
      : "Catalog date, model limits, and encoding come from the versioned offline contract.",
    empty: zh ? "输入文本并开始计算。" : "Enter text and start counting.",
    tokens: zh ? "Token 数" : "Tokens",
    characters: zh ? "Unicode 字符" : "Unicode characters",
    bytes: zh ? "UTF-8 字节" : "UTF-8 bytes",
    contextWindow: zh ? "上下文窗口" : "Context window",
    remaining: zh ? "剩余上下文" : "Remaining context",
    maxOutput: zh ? "最大输出" : "Maximum output",
    contextUsage: zh ? "上下文占比" : "Context usage",
    catalogAsOf: zh ? "目录日期" : "Catalog as of",
    encoding: zh ? "编码器" : "Encoding",
    scope: zh ? "范围" : "Scope",
    plainTextOnly: zh ? "仅纯文本" : "Plain text only",
    copy: zh ? "复制 JSON 报告" : "Copy JSON report",
    download: zh ? "下载 JSON" : "Download JSON",
    downloaded: zh ? "已开始下载" : "Download started",
  };
}

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  if (error.code === "EMPTY_INPUT") return "请输入需要计数的纯文本。";
  if (error.path === "modelId") return "请选择版本化目录中的模型。";
  if (error.path === "text") return "纯文本不能超过 1 MiB UTF-8 数据。";
  if (error.code === "CANCELLED") return "Token 计算已取消。";
  if (error.path === "worker")
    return "Tokenizer 运行时不可用；请先联网打开并使用一次此工具。";
  if (error.code === "LIMIT_EXCEEDED") return "Token 计算超过 30 秒安全时限。";
  return "本地 Tokenizer 无法完成计数。";
}

function reportJson(result: TokenizerResult) {
  return JSON.stringify(result, null, 2);
}

export function LlmTokenizer({
  locale,
  executor = tokenizerWorkerExecutor,
}: {
  locale: Locale;
  executor?: ToolExecutor<TokenizerRequest, TokenizerResult>;
}) {
  const copy = copyFor(locale);
  const controllerRef = React.useRef<AbortController | null>(null);
  const [modelId, setModelId] = React.useState<OpenAiModelId>(
    openAiModelCatalog.models[0]!.id,
  );
  const [text, setText] = React.useState("");
  const [result, setResult] = React.useState<TokenizerResult | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [running, setRunning] = React.useState(false);

  React.useEffect(() => () => controllerRef.current?.abort(), []);

  async function count() {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setRunning(true);
    setError(null);
    const next = await executor.execute(
      { text, modelId },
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
    setText("");
    setResult(null);
    setError(null);
  }

  const utf8Bytes = React.useMemo(
    () => new TextEncoder().encode(text).length,
    [text],
  );
  const number = new Intl.NumberFormat(locale === "zh" ? "zh-CN" : "en");
  const percent = new Intl.NumberFormat(locale === "zh" ? "zh-CN" : "en", {
    maximumFractionDigits: 6,
  });

  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,0.78fr)_minmax(0,1.22fr)]">
      <div className="min-w-0 space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>{copy.inputTitle}</CardTitle>
            <CardDescription>{copy.inputDescription}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">{copy.model}</span>
              <Select
                value={modelId}
                disabled={running}
                onValueChange={(value) => {
                  setModelId(value as OpenAiModelId);
                  setResult(null);
                  setError(null);
                }}
              >
                <SelectTrigger aria-label={copy.model} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {openAiModelCatalog.models.map((model) => (
                    <SelectItem key={model.id} value={model.id}>
                      {model.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">{copy.text}</span>
              <Textarea
                aria-label={copy.text}
                className="min-h-72 resize-y font-mono text-xs"
                disabled={running}
                value={text}
                onChange={(event) => {
                  setText(event.target.value);
                  setResult(null);
                  setError(null);
                }}
                placeholder={copy.placeholder}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
              />
            </label>
            <div className="text-muted-foreground flex justify-between gap-3 text-xs">
              <span>{number.format(Array.from(text).length)} chars</span>
              <span>
                {number.format(utf8Bytes)} /{" "}
                {number.format(tokenizerMaxUtf8Bytes)} bytes
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {running ? (
                <Button type="button" variant="destructive" onClick={cancel}>
                  <Square />
                  {copy.cancel}
                </Button>
              ) : (
                <Button type="button" onClick={() => void count()}>
                  <Play />
                  {copy.count}
                </Button>
              )}
              <Button
                type="button"
                variant="ghost"
                disabled={!text && !result}
                onClick={clear}
              >
                <Eraser />
                {copy.clear}
              </Button>
              {running ? (
                <span role="status" className="flex items-center gap-1 text-sm">
                  <LoaderCircle className="size-4 animate-spin" />
                  {copy.counting}
                </span>
              ) : null}
            </div>
            {error ? (
              <p role="alert" className="text-destructive text-sm">
                {error}
              </p>
            ) : null}
            <p className="flex items-start gap-2 text-xs text-emerald-700 dark:text-emerald-300">
              <ShieldCheck className="mt-0.5 size-4 shrink-0" />
              {copy.privacy}
            </p>
            <p className="text-muted-foreground text-xs">{copy.limit}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">{copy.boundaryTitle}</CardTitle>
          </CardHeader>
          <CardContent className="text-muted-foreground text-sm">
            {copy.boundary}
          </CardContent>
        </Card>
      </div>

      <Card className="min-w-0" aria-live="polite">
        <CardHeader>
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle>{copy.resultTitle}</CardTitle>
            {result ? (
              <Badge variant="outline">{result.modelLabel}</Badge>
            ) : null}
          </div>
          <CardDescription>{copy.resultDescription}</CardDescription>
        </CardHeader>
        <CardContent>
          {!result ? (
            <div className="text-muted-foreground flex min-h-80 flex-col items-center justify-center gap-2 text-center text-sm">
              <Braces className="size-8" />
              {copy.empty}
            </div>
          ) : (
            <div className="space-y-6">
              <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {[
                  [copy.tokens, number.format(result.tokenCount)],
                  [copy.characters, number.format(result.characterCount)],
                  [copy.bytes, number.format(result.utf8ByteCount)],
                  [copy.contextWindow, number.format(result.contextWindow)],
                  [
                    copy.remaining,
                    number.format(result.remainingContextTokens),
                  ],
                  [copy.maxOutput, number.format(result.maxOutputTokens)],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className="bg-muted/35 rounded-md border p-3"
                  >
                    <dt className="text-muted-foreground text-xs">{label}</dt>
                    <dd className="mt-1 font-mono text-lg font-semibold">
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>

              <section>
                <div className="mb-2 flex justify-between gap-2 text-sm">
                  <h3 className="font-medium">{copy.contextUsage}</h3>
                  <span className="font-mono">
                    {percent.format(result.contextUsedPercent)}%
                  </span>
                </div>
                <div
                  className="bg-muted h-2 overflow-hidden rounded-full"
                  role="progressbar"
                  aria-label={copy.contextUsage}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.min(100, result.contextUsedPercent)}
                >
                  <div
                    className="bg-primary h-full rounded-full"
                    style={{
                      width: `${Math.min(100, result.contextUsedPercent)}%`,
                    }}
                  />
                </div>
              </section>

              <dl className="grid gap-3 text-sm sm:grid-cols-3">
                <div>
                  <dt className="text-muted-foreground text-xs">
                    {copy.catalogAsOf}
                  </dt>
                  <dd className="mt-1 font-mono">{result.catalogAsOf}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground text-xs">
                    {copy.encoding}
                  </dt>
                  <dd className="mt-1 font-mono">{result.encoding}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground text-xs">
                    {copy.scope}
                  </dt>
                  <dd className="mt-1">{copy.plainTextOnly}</dd>
                </div>
              </dl>

              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void copyText(reportJson(result), locale)}
                >
                  <Clipboard />
                  {copy.copy}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    downloadText(
                      reportJson(result),
                      "llm-token-report.json",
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
