"use client";

import {
  ArrowLeftRight,
  Clipboard,
  Download,
  Eraser,
  FlaskConical,
  Play,
} from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { useToolExecutionHistory } from "@/components/layout/tool-history-provider";
import {
  useToolTextOutput,
  useToolWorkspaceTextField,
} from "@/components/layout/tool-workspace-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { Locale } from "@/lib/i18n/config";
import {
  checkContrast,
  swapContrastColors,
} from "@/lib/tools/contrast-checker/transform";
import type {
  ContrastCheckRequest,
  ContrastCheckResult,
  ContrastLevelResult,
} from "@/lib/tools/contrast-checker/types";
import type { ToolError } from "@/lib/tools/types";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { copyText, downloadText } from "../text/text-tool-shared";

const sampleRequest: ContrastCheckRequest = {
  foreground: "#1D4ED8",
  foregroundAlpha: "1",
  background: "#FFFFFF",
};

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    check: zh ? "检查对比度" : "Check contrast",
    sample: zh ? "载入示例" : "Load sample",
    clear: zh ? "清空" : "Clear",
    swap: zh ? "交换颜色" : "Swap colors",
    input: zh ? "颜色输入" : "Color input",
    foreground: zh ? "前景 HEX" : "Foreground HEX",
    alpha: zh ? "前景 Alpha（0–1）" : "Foreground Alpha (0–1)",
    background: zh ? "背景 HEX（不透明）" : "Background HEX (opaque)",
    alphaNotice: zh
      ? "四位或八位前景 HEX 中的 Alpha 优先于独立字段；背景必须不透明。"
      : "Alpha embedded in four- or eight-digit foreground HEX takes precedence. The background must be opaque.",
    result: zh ? "WCAG 2.2 结果" : "WCAG 2.2 result",
    empty: zh
      ? "输入前景色和背景色并检查后，将在这里显示对比度等级。"
      : "Enter foreground and background colors to see their contrast levels.",
    preview: zh ? "实际文字预览" : "Rendered text preview",
    previewNormal: zh ? "普通文本示例" : "Normal text sample",
    previewLarge: zh ? "大文本示例" : "Large text sample",
    ratio: zh ? "对比度" : "Contrast ratio",
    effective: zh ? "合成前景色" : "Composited foreground",
    normal: zh ? "普通文本" : "Normal text",
    large: zh ? "大文本" : "Large text",
    largeDefinition: zh
      ? "大文本指至少 18pt 的常规文本，或至少 14pt 的粗体文本。"
      : "Large text means at least 18pt regular or 14pt bold.",
    pass: zh ? "通过" : "Pass",
    fail: zh ? "未通过" : "Fail",
    copyJson: zh ? "复制 JSON" : "Copy JSON",
    downloadJson: zh ? "下载 JSON" : "Download JSON",
    copied: zh ? "已复制到剪贴板" : "Copied to clipboard",
    copyFailed: zh ? "复制失败" : "Copy failed",
    downloaded: zh ? "已开始下载" : "Download started",
    errors: {
      foreground: zh
        ? "请使用 #RGB、#RGBA、#RRGGBB 或 #RRGGBBAA。"
        : "Use #RGB, #RGBA, #RRGGBB, or #RRGGBBAA.",
      background: zh
        ? "背景必须使用不透明的 #RGB 或 #RRGGBB。"
        : "Use an opaque #RGB or #RRGGBB background.",
      empty: zh ? "请输入颜色值。" : "Enter a color value.",
      alpha: zh
        ? "前景 Alpha 必须在 0 到 1 之间。"
        : "Alpha must be between 0 and 1.",
      number: zh ? "请输入有限十进制数。" : "Enter a finite decimal number.",
    },
  };
}

function isContrastRequest(value: unknown): value is ContrastCheckRequest {
  if (!value || typeof value !== "object") return false;
  const request = value as Partial<ContrastCheckRequest>;
  return (
    typeof request.foreground === "string" &&
    typeof request.foregroundAlpha === "string" &&
    typeof request.background === "string"
  );
}

function localizedError(error: ToolError, locale: Locale) {
  const copy = copyFor(locale);
  if (error.code === "EMPTY_INPUT") return copy.errors.empty;
  if (error.path === "foreground") return copy.errors.foreground;
  if (error.path === "background") return copy.errors.background;
  if (error.path === "foregroundAlpha") {
    return error.code === "INVALID_INPUT"
      ? copy.errors.number
      : copy.errors.alpha;
  }
  return error.message;
}

function LevelRow({
  label,
  value,
  copy,
}: {
  label: string;
  value: ContrastLevelResult;
  copy: ReturnType<typeof copyFor>;
}) {
  const status = (passed: boolean) => (
    <span
      className={
        passed
          ? "text-emerald-700 dark:text-emerald-300"
          : "text-red-700 dark:text-red-300"
      }
    >
      {passed ? copy.pass : copy.fail}
    </span>
  );
  return (
    <div className="grid grid-cols-[1fr_auto_auto] items-center gap-4 rounded-md border p-3 text-sm">
      <span className="font-medium">{label}</span>
      <span>AA · {status(value.aa)}</span>
      <span>AAA · {status(value.aaa)}</span>
    </div>
  );
}

export function ContrastChecker({ locale }: { locale: Locale }) {
  const copy = copyFor(locale);
  const [request, setRequest] =
    React.useState<ContrastCheckRequest>(sampleRequest);
  const [result, setResult] = React.useState<ContrastCheckResult | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  const workspaceId = React.useId();

  useToolTextOutput(result?.json ?? "");
  const applyWorkspaceForeground = React.useCallback((value: string) => {
    setRequest((current) => ({ ...current, foreground: value }));
    setResult(null);
    setError(null);
  }, []);
  useToolWorkspaceTextField({
    id: workspaceId,
    readOnly: false,
    value: request.foreground,
    apply: applyWorkspaceForeground,
  });

  const execute = React.useCallback(
    (nextRequest: ContrastCheckRequest, record: boolean) => {
      const startedAt = Date.now();
      const next = checkContrast(nextRequest);
      if (!next.ok) {
        setResult(null);
        setError(localizedError(next.error, locale));
        return;
      }
      setResult(next.value);
      setError(null);
      if (record) {
        void recordSuccess({
          action: "check",
          startedAt,
          input: nextRequest,
          output: next.value,
          detail: `${next.value.ratio}:1`,
          snapshot: {
            version: 1,
            kind: "contrast-checker",
            state: nextRequest,
          },
        });
      }
    },
    [locale, recordSuccess],
  );

  React.useEffect(
    () =>
      registerRestore({
        kind: "contrast-checker",
        hasContent: () =>
          Boolean(
            result ||
            request.foreground ||
            request.background ||
            request.foregroundAlpha,
          ),
        restore: (snapshot: ToolHistorySnapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "contrast-checker" ||
            !isContrastRequest(snapshot.state)
          )
            return;
          setRequest(snapshot.state);
          execute(snapshot.state, false);
        },
      }),
    [execute, registerRestore, request, result],
  );

  function update(field: keyof ContrastCheckRequest, value: string) {
    setRequest((current) => ({ ...current, [field]: value }));
    setResult(null);
    setError(null);
  }

  function loadSample() {
    setRequest(sampleRequest);
    setResult(null);
    setError(null);
  }

  function clear() {
    setRequest({ foreground: "", foregroundAlpha: "", background: "" });
    setResult(null);
    setError(null);
  }

  function swap() {
    setRequest((current) => swapContrastColors(current));
    setResult(null);
    setError(null);
  }

  async function copyJson() {
    if (!result) return;
    try {
      await copyText(result.json, locale);
      toast.success(copy.copied);
    } catch {
      toast.error(copy.copyFailed);
    }
  }

  function downloadJson() {
    if (!result) return;
    downloadText(result.json, "contrast-report.json");
    toast.success(copy.downloaded);
  }

  const onShortcut = (event: React.KeyboardEvent) => {
    if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
      event.preventDefault();
      execute(request, true);
    }
  };

  return (
    <div
      className="flex min-h-[calc(100svh-6rem)] flex-col border-b"
      onKeyDown={onShortcut}
    >
      <div className="bg-muted/20 flex flex-wrap gap-2 border-b p-3">
        <Button type="button" size="sm" onClick={() => execute(request, true)}>
          <Play />
          {copy.check}
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={swap}>
          <ArrowLeftRight />
          {copy.swap}
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={loadSample}>
          <FlaskConical />
          {copy.sample}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={clear}>
          <Eraser />
          {copy.clear}
        </Button>
      </div>

      <div className="grid flex-1 lg:grid-cols-2 lg:divide-x">
        <section className="flex min-h-72 flex-col gap-4 p-3">
          <h2 className="text-xs font-semibold">{copy.input}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className="text-xs font-medium">{copy.foreground}</span>
              <Input
                aria-label={copy.foreground}
                className="font-mono"
                value={request.foreground}
                onChange={(event) => update("foreground", event.target.value)}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-medium">{copy.background}</span>
              <Input
                aria-label={copy.background}
                className="font-mono"
                value={request.background}
                onChange={(event) => update("background", event.target.value)}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-medium">{copy.alpha}</span>
              <Input
                aria-label={copy.alpha}
                className="font-mono"
                inputMode="decimal"
                value={request.foregroundAlpha}
                onChange={(event) =>
                  update("foregroundAlpha", event.target.value)
                }
              />
            </label>
          </div>
          <p className="text-muted-foreground text-xs">{copy.alphaNotice}</p>
          {error ? (
            <div
              role="alert"
              className="border-destructive/40 bg-destructive/10 text-destructive rounded-md border p-3 text-sm"
            >
              {error}
            </div>
          ) : null}
        </section>

        <section
          className="flex min-h-96 flex-col gap-4 p-3"
          aria-live="polite"
        >
          <h2 className="text-xs font-semibold">{copy.result}</h2>
          {result ? (
            <>
              <div>
                <h3 className="mb-2 text-xs font-medium">{copy.preview}</h3>
                <div
                  data-testid="contrast-preview"
                  className="space-y-2 rounded-md border p-5"
                  style={{
                    backgroundColor: result.background,
                    color: result.foreground,
                  }}
                >
                  <p>{copy.previewNormal}</p>
                  <p className="text-2xl">{copy.previewLarge}</p>
                </div>
              </div>
              <div className="grid gap-1 rounded-md border p-4">
                <span className="text-muted-foreground text-xs">
                  {copy.ratio}
                </span>
                <strong className="text-3xl" data-testid="contrast-ratio">
                  {result.ratio}:1
                </strong>
                <span className="text-muted-foreground text-xs">
                  {copy.effective}: {result.effectiveForeground}
                </span>
              </div>
              <div className="grid gap-2">
                <LevelRow
                  label={copy.normal}
                  value={result.normalText}
                  copy={copy}
                />
                <LevelRow
                  label={copy.large}
                  value={result.largeText}
                  copy={copy}
                />
              </div>
              <p className="text-muted-foreground text-xs">
                {copy.largeDefinition}
              </p>
              <label className="flex flex-col gap-1">
                <span className="text-xs font-medium">JSON</span>
                <Textarea
                  aria-label="JSON report"
                  className="min-h-56 font-mono text-xs"
                  readOnly
                  value={result.json}
                />
              </label>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void copyJson()}
                >
                  <Clipboard />
                  {copy.copyJson}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={downloadJson}
                >
                  <Download />
                  {copy.downloadJson}
                </Button>
              </div>
            </>
          ) : (
            <p className="text-muted-foreground text-sm">{copy.empty}</p>
          )}
        </section>
      </div>
    </div>
  );
}
