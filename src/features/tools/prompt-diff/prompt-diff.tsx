"use client";

import {
  ArrowLeftRight,
  Clipboard,
  Download,
  Eraser,
  FileDiff,
  LoaderCircle,
  Play,
  ShieldCheck,
  Square,
} from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { compactCheckboxLabelClasses } from "@/components/ui/control-size";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { Locale } from "@/lib/i18n/config";
import {
  promptDiffMaxUtf8BytesPerSide,
  type PromptDiffRequest,
  type PromptDiffResult,
} from "@/lib/tools/ai-development/prompt-diff-types";
import type { TextDiffGranularity } from "@/lib/tools/text-diff/types";
import type { ToolError, ToolExecutor } from "@/lib/tools/types";
import { cn } from "@/lib/utils";
import { copyText, downloadText } from "../text/text-tool-shared";
import { promptDiffWorkerExecutor } from "./worker-executor";
import { ToolErrorAlert, ToolResultEmpty } from "../tool-feedback-shared";

const samples = {
  left: "You are a concise coding assistant.\nReturn JSON with a summary field.\n",
  right:
    "You are a concise TypeScript coding assistant.\nReturn valid JSON with summary and risks fields.\n",
};

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    granularity: zh ? "差异粒度" : "Granularity",
    lines: zh ? "行级" : "Lines",
    words: zh ? "词级" : "Words",
    ignoreWhitespace: zh ? "忽略空白" : "Ignore whitespace",
    normalizeLineEndings: zh ? "统一换行符" : "Normalize line endings",
    swap: zh ? "交换" : "Swap",
    compare: zh ? "比较 Prompt" : "Compare prompts",
    cancel: zh ? "取消" : "Cancel",
    clear: zh ? "清空" : "Clear",
    comparing: zh ? "本地比较中…" : "Comparing locally…",
    original: zh ? "原始 Prompt" : "Original prompt",
    revised: zh ? "修订 Prompt" : "Revised prompt",
    placeholder: zh ? "粘贴 Prompt…" : "Paste a prompt…",
    privacy: zh
      ? "两个 Prompt 与可视差异仅保留在当前页面内存中，不上传、不进入历史或工作区。"
      : "Both prompts and the visual diff stay only in this page's memory: no upload, history, or workspace persistence.",
    limit: zh
      ? "每侧最多 1 MiB UTF-8；大小写始终敏感，复杂度超限时安全停止。"
      : "Each side is limited to 1 MiB of UTF-8; comparison is always case-sensitive and stops safely at the complexity limit.",
    result: zh ? "Prompt 差异" : "Prompt difference",
    empty: zh
      ? "比较后在此显示差异。"
      : "Compare the prompts to see their difference.",
    added: zh ? "新增" : "Added",
    removed: zh ? "删除" : "Removed",
    changed: zh ? "修改" : "Changed",
    unchanged: zh ? "未变" : "Unchanged",
    diffRegion: zh ? "可聚焦 Prompt 差异" : "Focusable prompt difference",
    reportNotice: zh
      ? "JSON 报告只含计数、选项和统计，不含 Prompt 或差异文本。"
      : "The JSON report contains only counts, options, and statistics—never prompt or diff text.",
    copyReport: zh ? "复制脱敏报告" : "Copy redacted report",
    downloadReport: zh ? "下载脱敏报告" : "Download redacted report",
    downloaded: zh ? "已开始下载" : "Download started",
  };
}

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  if (error.code === "EMPTY_INPUT") return "请至少输入一个 Prompt 版本。";
  if (error.code === "CANCELLED") return "Prompt 比较已取消。";
  if (error.code === "LIMIT_EXCEEDED" && error.path)
    return `${error.path === "left" ? "原始" : "修订"} Prompt 不能超过 1 MiB UTF-8。`;
  if (error.code === "LIMIT_EXCEEDED")
    return "Prompt 差异过于复杂，已安全停止。";
  if (error.code === "INVALID_INPUT")
    return "Prompt 不能包含空字节等二进制内容。";
  return "无法完成 Prompt 比较。";
}

export function PromptDiff({
  locale,
  executor = promptDiffWorkerExecutor,
}: {
  locale: Locale;
  executor?: ToolExecutor<PromptDiffRequest, PromptDiffResult>;
}) {
  const copy = copyFor(locale);
  const controllerRef = React.useRef<AbortController | null>(null);
  const [left, setLeft] = React.useState(samples.left);
  const [right, setRight] = React.useState(samples.right);
  const [granularity, setGranularity] =
    React.useState<TextDiffGranularity>("line");
  const [ignoreWhitespace, setIgnoreWhitespace] = React.useState(false);
  const [normalizeLineEndings, setNormalizeLineEndings] = React.useState(true);
  const [result, setResult] = React.useState<PromptDiffResult | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [running, setRunning] = React.useState(false);

  React.useEffect(() => () => controllerRef.current?.abort(), []);

  function invalidate() {
    setResult(null);
    setError(null);
  }

  async function compare() {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setRunning(true);
    setError(null);
    const next = await executor.execute(
      {
        task: "prompt-diff",
        left,
        right,
        granularity,
        ignoreWhitespace,
        normalizeLineEndings,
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

  function cancel() {
    controllerRef.current?.abort();
    controllerRef.current = null;
    setRunning(false);
  }

  function clear() {
    cancel();
    setLeft("");
    setRight("");
    invalidate();
  }

  function swap() {
    setLeft(right);
    setRight(left);
    invalidate();
  }

  const number = new Intl.NumberFormat(locale === "zh" ? "zh-CN" : "en");
  const leftBytes = React.useMemo(
    () => new TextEncoder().encode(left).length,
    [left],
  );
  const rightBytes = React.useMemo(
    () => new TextEncoder().encode(right).length,
    [right],
  );

  return (
    <div className="flex min-h-[calc(100svh-6rem)] min-w-0 flex-col gap-4">
      <Card>
        <CardContent className="flex flex-wrap items-center gap-3 p-3">
          <label className="inline-flex items-center gap-1.5 text-xs">
            <span>{copy.granularity}</span>
            <Select
              value={granularity}
              disabled={running}
              onValueChange={(value) => {
                setGranularity(value as TextDiffGranularity);
                invalidate();
              }}
            >
              <SelectTrigger
                aria-label={copy.granularity}
                controlSize="sm"
                className="w-28"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="line">{copy.lines}</SelectItem>
                <SelectItem value="word">{copy.words}</SelectItem>
              </SelectContent>
            </Select>
          </label>
          <label className={compactCheckboxLabelClasses}>
            <Checkbox
              aria-label={copy.ignoreWhitespace}
              checked={ignoreWhitespace}
              disabled={running}
              onCheckedChange={(checked) => {
                setIgnoreWhitespace(checked === true);
                invalidate();
              }}
            />
            <span>{copy.ignoreWhitespace}</span>
          </label>
          <label className={compactCheckboxLabelClasses}>
            <Checkbox
              aria-label={copy.normalizeLineEndings}
              checked={normalizeLineEndings}
              disabled={running}
              onCheckedChange={(checked) => {
                setNormalizeLineEndings(checked === true);
                invalidate();
              }}
            />
            <span>{copy.normalizeLineEndings}</span>
          </label>
          <Button type="button" size="sm" variant="outline" onClick={swap}>
            <ArrowLeftRight />
            {copy.swap}
          </Button>
          {running ? (
            <Button
              type="button"
              size="sm"
              variant="destructive"
              onClick={cancel}
            >
              <Square />
              {copy.cancel}
            </Button>
          ) : (
            <Button type="button" size="sm" onClick={() => void compare()}>
              <Play />
              {copy.compare}
            </Button>
          )}
          <Button type="button" size="sm" variant="ghost" onClick={clear}>
            <Eraser />
            {copy.clear}
          </Button>
          {running ? (
            <span role="status" className="flex items-center gap-1 text-xs">
              <LoaderCircle className="size-3.5 animate-spin" />
              {copy.comparing}
            </span>
          ) : null}
        </CardContent>
      </Card>

      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        {[
          {
            key: "left",
            label: copy.original,
            value: left,
            bytes: leftBytes,
            setValue: setLeft,
          },
          {
            key: "right",
            label: copy.revised,
            value: right,
            bytes: rightBytes,
            setValue: setRight,
          },
        ].map((side) => (
          <Card key={side.key} className="min-w-0">
            <CardHeader className="pb-3">
              <CardTitle className="flex justify-between gap-2 text-sm">
                <span>{side.label}</span>
                <span className="text-muted-foreground font-mono text-xs font-normal">
                  {number.format(side.bytes)} /{" "}
                  {number.format(promptDiffMaxUtf8BytesPerSide)} bytes
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Textarea
                aria-label={side.label}
                className="min-h-72 resize-y font-mono text-xs"
                value={side.value}
                disabled={running}
                placeholder={copy.placeholder}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                onChange={(event) => {
                  side.setValue(event.target.value);
                  invalidate();
                }}
              />
            </CardContent>
          </Card>
        ))}
      </div>

      <p className="flex items-start gap-2 px-1 text-xs text-emerald-700 dark:text-emerald-300">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" />
        {copy.privacy}
      </p>
      <p className="text-muted-foreground px-1 text-xs">{copy.limit}</p>
      {error ? (
        <ToolErrorAlert variant="plain" className="px-1">
          {error}
        </ToolErrorAlert>
      ) : null}

      <Card className="min-w-0">
        <CardHeader className="border-b">
          <CardTitle className="flex flex-wrap items-center gap-3 text-sm">
            <span>{copy.result}</span>
            {result ? (
              <>
                <span className="text-emerald-700 dark:text-emerald-300">
                  +{result.summary.added} {copy.added}
                </span>
                <span className="text-red-700 dark:text-red-300">
                  −{result.summary.removed} {copy.removed}
                </span>
                <span className="text-amber-700 dark:text-amber-300">
                  ~{result.summary.changed} {copy.changed}
                </span>
                <span className="text-muted-foreground">
                  ={result.summary.unchanged} {copy.unchanged}
                </span>
              </>
            ) : null}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {!result ? (
            <ToolResultEmpty className="min-h-56 text-left">
              <FileDiff className="size-8" />
              {copy.empty}
            </ToolResultEmpty>
          ) : (
            <>
              <pre
                className="max-h-[34rem] min-h-56 overflow-auto p-4 font-mono text-xs whitespace-pre-wrap"
                role="region"
                aria-label={copy.diffRegion}
                tabIndex={0}
              >
                {result.segments.map((segment, index) => (
                  <span
                    key={`${index}-${segment.kind}`}
                    className={cn(
                      segment.kind === "added" &&
                        "bg-emerald-100 text-emerald-950 dark:bg-emerald-950 dark:text-emerald-100",
                      segment.kind === "removed" &&
                        "bg-red-100 text-red-950 dark:bg-red-950 dark:text-red-100",
                    )}
                  >
                    {segment.value}
                  </span>
                ))}
              </pre>
              <div className="flex flex-wrap items-center gap-2 border-t p-3">
                <p className="text-muted-foreground mr-auto text-xs">
                  {copy.reportNotice}
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void copyText(result.reportJson, locale)}
                >
                  <Clipboard />
                  {copy.copyReport}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    downloadText(
                      result.reportJson,
                      "prompt-diff-report.json",
                      "application/json;charset=utf-8",
                    );
                    toast.success(copy.downloaded);
                  }}
                >
                  <Download />
                  {copy.downloadReport}
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
