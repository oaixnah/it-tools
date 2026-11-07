"use client";

import { Clipboard, Download, Eraser, FlaskConical, Play } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { useToolExecutionHistory } from "@/components/layout/tool-history-provider";
import {
  useToolTextOutput,
  useToolWorkspaceTextField,
} from "@/components/layout/tool-workspace-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { Locale } from "@/lib/i18n/config";
import { generateColorPalette } from "@/lib/tools/color-palette-generator/transform";
import type {
  ColorPaletteRequest,
  ColorPaletteResult,
  PaletteRole,
  PaletteScheme,
} from "@/lib/tools/color-palette-generator/types";
import type { ToolError } from "@/lib/tools/types";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { copyText, downloadText } from "../text/text-tool-shared";

const sampleRequest: ColorPaletteRequest = {
  seed: "#336699",
  scheme: "analogous",
  steps: "5",
};

const schemes: PaletteScheme[] = [
  "monochromatic",
  "analogous",
  "complementary",
  "triadic",
];

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    generate: zh ? "生成调色板" : "Generate palette",
    sample: zh ? "载入示例" : "Load sample",
    clear: zh ? "清空" : "Clear",
    input: zh ? "生成设置" : "Generation settings",
    seed: zh ? "种子 HEX（不透明）" : "Seed HEX (opaque)",
    scheme: zh ? "配色方案" : "Palette scheme",
    steps: zh ? "每组步数（3–12）" : "Steps per group (3–12)",
    gamutNotice: zh
      ? "每个和声色按 OKLCH 从浅到深生成；超出 sRGB 的颜色仅降低 chroma，并明确标记。"
      : "Each harmony color becomes a light-to-dark OKLCH scale. Out-of-sRGB colors reduce chroma only and are marked.",
    result: zh ? "生成结果" : "Generated palette",
    empty: zh
      ? "选择种子色、方案和步数后生成调色板。"
      : "Choose a seed, scheme, and step count to generate a palette.",
    mappedSummary: (count: number) =>
      zh
        ? `${count} 个颜色已映射到 sRGB 色域。`
        : `${count} colors were mapped into the sRGB gamut.`,
    mapped: zh ? "已映射" : "Mapped",
    copySwatch: (hex: string) => (zh ? `复制颜色 ${hex}` : `Copy color ${hex}`),
    copyCss: zh ? "复制 CSS" : "Copy CSS",
    copyJson: zh ? "复制 JSON" : "Copy JSON",
    downloadCss: zh ? "下载 CSS" : "Download CSS",
    downloadJson: zh ? "下载 JSON" : "Download JSON",
    copied: zh ? "已复制到剪贴板" : "Copied to clipboard",
    copyFailed: zh ? "复制失败" : "Copy failed",
    downloaded: zh ? "已开始下载" : "Download started",
    schemes: {
      monochromatic: zh ? "单色" : "Monochromatic",
      analogous: zh ? "类似色" : "Analogous",
      complementary: zh ? "互补色" : "Complementary",
      triadic: zh ? "三角色" : "Triadic",
    } satisfies Record<PaletteScheme, string>,
    roles: {
      base: zh ? "基础色" : "Base",
      left: zh ? "左侧类似色（−30°）" : "Left analogous (−30°)",
      right: zh ? "右侧类似色（+30°）" : "Right analogous (+30°)",
      complement: zh ? "互补色（+180°）" : "Complement (+180°)",
      "triad-2": zh ? "三角色二（+120°）" : "Triad two (+120°)",
      "triad-3": zh ? "三角色三（+240°）" : "Triad three (+240°)",
    } satisfies Record<PaletteRole, string>,
    errors: {
      seed: zh
        ? "请使用不透明的 #RGB 或 #RRGGBB 颜色。"
        : "Use an opaque #RGB or #RRGGBB color.",
      stepsEmpty: zh ? "请输入步数。" : "Enter a step count.",
      stepsInteger: zh ? "步数必须是整数。" : "Enter a whole number of steps.",
      stepsRange: zh
        ? "步数必须在 3 到 12 之间。"
        : "The step count must be between 3 and 12.",
      scheme: zh ? "请选择支持的配色方案。" : "Choose a supported scheme.",
    },
  };
}

function isPaletteRequest(value: unknown): value is ColorPaletteRequest {
  if (!value || typeof value !== "object") return false;
  const request = value as Partial<ColorPaletteRequest>;
  return (
    typeof request.seed === "string" &&
    typeof request.steps === "string" &&
    typeof request.scheme === "string" &&
    schemes.includes(request.scheme as PaletteScheme)
  );
}

function localizedError(error: ToolError, locale: Locale) {
  const copy = copyFor(locale);
  if (error.path === "seed") return copy.errors.seed;
  if (error.path === "scheme") return copy.errors.scheme;
  if (error.path === "steps") {
    if (error.code === "EMPTY_INPUT") return copy.errors.stepsEmpty;
    if (error.code === "INVALID_INPUT") return copy.errors.stepsInteger;
    return copy.errors.stepsRange;
  }
  return error.message;
}

export function ColorPaletteGenerator({ locale }: { locale: Locale }) {
  const copy = copyFor(locale);
  const [request, setRequest] =
    React.useState<ColorPaletteRequest>(sampleRequest);
  const [result, setResult] = React.useState<ColorPaletteResult | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  const workspaceId = React.useId();

  useToolTextOutput(result?.json ?? "");
  const applyWorkspaceSeed = React.useCallback((value: string) => {
    setRequest((current) => ({ ...current, seed: value }));
    setResult(null);
    setError(null);
  }, []);
  useToolWorkspaceTextField({
    id: workspaceId,
    readOnly: false,
    value: request.seed,
    apply: applyWorkspaceSeed,
  });

  const execute = React.useCallback(
    (nextRequest: ColorPaletteRequest, record: boolean) => {
      const startedAt = Date.now();
      const next = generateColorPalette(nextRequest);
      if (!next.ok) {
        setResult(null);
        setError(localizedError(next.error, locale));
        return;
      }
      setResult(next.value);
      setError(null);
      if (record) {
        const colorCount = next.value.groups.length * next.value.steps;
        void recordSuccess({
          action: next.value.scheme,
          startedAt,
          input: nextRequest,
          output: next.value,
          detail: `${next.value.seed} · ${colorCount}`,
          snapshot: {
            version: 1,
            kind: "color-palette-generator",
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
        kind: "color-palette-generator",
        hasContent: () => Boolean(result || request.seed || request.steps),
        restore: (snapshot: ToolHistorySnapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "color-palette-generator" ||
            !isPaletteRequest(snapshot.state)
          )
            return;
          setRequest(snapshot.state);
          execute(snapshot.state, false);
        },
      }),
    [execute, registerRestore, request, result],
  );

  function update<K extends keyof ColorPaletteRequest>(
    field: K,
    value: ColorPaletteRequest[K],
  ) {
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
    setRequest({ seed: "", scheme: "monochromatic", steps: "" });
    setResult(null);
    setError(null);
  }

  async function copyValue(value: string) {
    try {
      await copyText(value, locale);
      toast.success(copy.copied);
    } catch {
      toast.error(copy.copyFailed);
    }
  }

  function download(value: string, filename: string) {
    downloadText(value, filename);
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
          {copy.generate}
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

      <div className="grid flex-1 lg:grid-cols-[20rem_minmax(0,1fr)] lg:divide-x">
        <section className="flex min-h-72 flex-col gap-4 p-3">
          <h2 className="text-xs font-semibold">{copy.input}</h2>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium">{copy.seed}</span>
            <Input
              aria-label={copy.seed}
              className="font-mono"
              value={request.seed}
              onChange={(event) => update("seed", event.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium">{copy.scheme}</span>
            <Select
              value={request.scheme}
              onValueChange={(value) =>
                update("scheme", value as PaletteScheme)
              }
            >
              <SelectTrigger aria-label={copy.scheme} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {schemes.map((scheme) => (
                  <SelectItem key={scheme} value={scheme}>
                    {copy.schemes[scheme]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium">{copy.steps}</span>
            <Input
              aria-label={copy.steps}
              inputMode="numeric"
              min={3}
              max={12}
              step={1}
              value={request.steps}
              onChange={(event) => update("steps", event.target.value)}
            />
          </label>
          <p className="text-muted-foreground text-xs">{copy.gamutNotice}</p>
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
          className="flex min-h-96 min-w-0 flex-col gap-5 p-3"
          aria-live="polite"
        >
          <h2 className="text-xs font-semibold">{copy.result}</h2>
          {result ? (
            <>
              {result.gamutMappedCount > 0 ? (
                <p
                  className="rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-200"
                  data-testid="gamut-summary"
                >
                  {copy.mappedSummary(result.gamutMappedCount)}
                </p>
              ) : null}
              <div className="grid gap-5" data-testid="palette-groups">
                {result.groups.map((group) => (
                  <section key={group.role} className="grid gap-2">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="text-sm font-medium">
                        {copy.roles[group.role]}
                      </h3>
                      <span className="text-muted-foreground font-mono text-xs">
                        h {group.hue}°
                      </span>
                    </div>
                    <div className="grid grid-cols-[repeat(auto-fit,minmax(7rem,1fr))] gap-2">
                      {group.swatches.map((swatch) => (
                        <button
                          key={swatch.step}
                          type="button"
                          aria-label={copy.copySwatch(swatch.hex)}
                          className="focus-visible:ring-ring min-w-0 overflow-hidden rounded-md border text-left focus-visible:ring-2 focus-visible:outline-none"
                          onClick={() => void copyValue(swatch.hex)}
                        >
                          <span
                            className="block h-20 border-b"
                            style={{ backgroundColor: swatch.hex }}
                          />
                          <span className="grid gap-1 p-2">
                            <span className="font-mono text-xs font-medium">
                              {swatch.hex}
                            </span>
                            <span className="text-muted-foreground font-mono text-[0.6875rem]">
                              {swatch.oklch.l} {swatch.oklch.c} {swatch.oklch.h}
                            </span>
                            {swatch.gamutMapped ? (
                              <span className="text-[0.6875rem] text-amber-700 dark:text-amber-300">
                                {copy.mapped}
                              </span>
                            ) : null}
                          </span>
                        </button>
                      ))}
                    </div>
                  </section>
                ))}
              </div>
              <div className="grid gap-3 xl:grid-cols-2">
                <label className="flex min-w-0 flex-col gap-1">
                  <span className="text-xs font-medium">CSS</span>
                  <Textarea
                    aria-label="CSS palette"
                    className="min-h-56 font-mono text-xs"
                    readOnly
                    value={result.css}
                  />
                </label>
                <label className="flex min-w-0 flex-col gap-1">
                  <span className="text-xs font-medium">JSON</span>
                  <Textarea
                    aria-label="JSON palette"
                    className="min-h-56 font-mono text-xs"
                    readOnly
                    value={result.json}
                  />
                </label>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void copyValue(result.css)}
                >
                  <Clipboard />
                  {copy.copyCss}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void copyValue(result.json)}
                >
                  <Clipboard />
                  {copy.copyJson}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => download(result.css, "color-palette.css")}
                >
                  <Download />
                  {copy.downloadCss}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => download(result.json, "color-palette.json")}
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
