"use client";

import {
  Clipboard,
  Download,
  Eraser,
  FlaskConical,
  Play,
  TriangleAlert,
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { Locale } from "@/lib/i18n/config";
import { convertColor } from "@/lib/tools/color-converter/transform";
import type {
  ColorConversionRequest,
  ColorConversionResult,
  ColorModel,
} from "@/lib/tools/color-converter/types";
import type { ToolError } from "@/lib/tools/types";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { copyText, downloadText } from "../text/text-tool-shared";

type ColorState = {
  [Model in ColorModel]: Extract<ColorConversionRequest, { model: Model }>;
};

const models: ColorModel[] = ["hex", "rgb", "hsl", "hsv", "cmyk", "oklch"];

function initialState(): ColorState {
  return {
    hex: { model: "hex", hex: "#336699", alpha: "1" },
    rgb: { model: "rgb", r: "51", g: "102", b: "153", alpha: "1" },
    hsl: { model: "hsl", h: "210", s: "50", l: "40", alpha: "1" },
    hsv: { model: "hsv", h: "210", s: "66.667", v: "60", alpha: "1" },
    cmyk: {
      model: "cmyk",
      c: "66.667",
      m: "33.333",
      y: "0",
      k: "40",
      alpha: "1",
    },
    oklch: {
      model: "oklch",
      l: "0.499314",
      c: "0.098664",
      h: "250.433",
      alpha: "1",
    },
  };
}

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    model: zh ? "输入颜色模型" : "Input color model",
    convert: zh ? "转换" : "Convert",
    sample: zh ? "载入示例" : "Load sample",
    clear: zh ? "清空" : "Clear",
    input: zh ? "结构化输入" : "Structured input",
    result: zh ? "转换结果" : "Conversion result",
    preview: zh ? "颜色预览" : "Color preview",
    empty: zh
      ? "输入颜色并点击转换后，将在这里显示六种颜色表示。"
      : "Enter a color and choose Convert to see all six representations.",
    alpha: zh ? "Alpha（0–1）" : "Alpha (0–1)",
    hex: "HEX",
    embeddedAlpha: zh
      ? "四位或八位 HEX 中的 Alpha 优先于单独的 Alpha 字段。"
      : "Alpha embedded in four- or eight-digit HEX takes precedence.",
    cmykNotice: zh
      ? "CMYK 是无 ICC 配置的通用数学近似；超出 sRGB 色域的 OKLCH 会被阻止，不会静默裁剪。"
      : "CMYK is a generic mathematical approximation without an ICC profile. Out-of-sRGB OKLCH input is blocked instead of silently clipped.",
    copy: zh ? "复制" : "Copy",
    copyCss: zh ? "复制 CSS" : "Copy CSS",
    copyJson: zh ? "复制 JSON" : "Copy JSON",
    downloadCss: zh ? "下载 CSS" : "Download CSS",
    downloadJson: zh ? "下载 JSON" : "Download JSON",
    copied: zh ? "已复制到剪贴板" : "Copied to clipboard",
    copyFailed: zh ? "复制失败" : "Copy failed",
    downloaded: zh ? "已开始下载" : "Download started",
    fields: {
      r: "R (0–255)",
      g: "G (0–255)",
      b: "B (0–255)",
      h: zh ? "H（0–360°）" : "H (0–360°)",
      s: "S (0–100%)",
      l: "L (0–100%)",
      v: "V (0–100%)",
      c: "C (0–100%)",
      m: "M (0–100%)",
      y: "Y (0–100%)",
      k: "K (0–100%)",
      oklchL: "L (0–1)",
      oklchC: zh ? "C（≥ 0）" : "C (≥ 0)",
    },
    errors: {
      empty: zh ? "请输入值。" : "Enter a value.",
      number: zh ? "请输入有限十进制数。" : "Enter a finite decimal number.",
      range: zh ? "输入值超出允许范围。" : "The value is outside its range.",
      hex: zh
        ? "请使用 #RGB、#RGBA、#RRGGBB 或 #RRGGBBAA。"
        : "Use #RGB, #RGBA, #RRGGBB, or #RRGGBBAA.",
      gamut: zh
        ? "此 OKLCH 颜色超出 sRGB 色域；未进行裁剪。"
        : "This OKLCH color is outside the sRGB gamut; no clipping was applied.",
    },
  };
}

function fieldNames(request: ColorConversionRequest) {
  switch (request.model) {
    case "hex":
      return ["hex"] as const;
    case "rgb":
      return ["r", "g", "b"] as const;
    case "hsl":
      return ["h", "s", "l"] as const;
    case "hsv":
      return ["h", "s", "v"] as const;
    case "cmyk":
      return ["c", "m", "y", "k"] as const;
    case "oklch":
      return ["l", "c", "h"] as const;
  }
}

function labelFor(
  model: ColorModel,
  field: string,
  copy: ReturnType<typeof copyFor>,
) {
  if (model === "hex") return copy.hex;
  if (model === "oklch" && field === "l") return copy.fields.oklchL;
  if (model === "oklch" && field === "c") return copy.fields.oklchC;
  return copy.fields[field as keyof typeof copy.fields];
}

function isColorRequest(value: unknown): value is ColorConversionRequest {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<ColorConversionRequest>;
  if (!models.includes(candidate.model as ColorModel)) return false;
  const fields = fieldNames(candidate as ColorConversionRequest);
  return (
    fields.every(
      (field) =>
        typeof (candidate as unknown as Record<string, unknown>)[field] ===
        "string",
    ) &&
    typeof (candidate as unknown as Record<string, unknown>).alpha === "string"
  );
}

function resultRequest(
  model: ColorModel,
  result: ColorConversionResult,
): ColorConversionRequest {
  switch (model) {
    case "hex":
      return { model, hex: result.hex, alpha: result.alpha };
    case "rgb":
      return { model, ...result.rgb, alpha: result.alpha };
    case "hsl":
      return { model, ...result.hsl, alpha: result.alpha };
    case "hsv":
      return { model, ...result.hsv, alpha: result.alpha };
    case "cmyk":
      return { model, ...result.cmyk, alpha: result.alpha };
    case "oklch":
      return { model, ...result.oklch, alpha: result.alpha };
  }
}

function emptyRequest(model: ColorModel): ColorConversionRequest {
  switch (model) {
    case "hex":
      return { model, hex: "", alpha: "" };
    case "rgb":
      return { model, r: "", g: "", b: "", alpha: "" };
    case "hsl":
      return { model, h: "", s: "", l: "", alpha: "" };
    case "hsv":
      return { model, h: "", s: "", v: "", alpha: "" };
    case "cmyk":
      return { model, c: "", m: "", y: "", k: "", alpha: "" };
    case "oklch":
      return { model, l: "", c: "", h: "", alpha: "" };
  }
}

function outputRows(result: ColorConversionResult) {
  return [
    ["HEX", result.hex],
    [
      "RGB",
      `rgb(${result.rgb.r} ${result.rgb.g} ${result.rgb.b} / ${result.alpha})`,
    ],
    [
      "HSL",
      `hsl(${result.hsl.h} ${result.hsl.s}% ${result.hsl.l}% / ${result.alpha})`,
    ],
    [
      "HSV",
      `hsv(${result.hsv.h} ${result.hsv.s}% ${result.hsv.v}% / ${result.alpha})`,
    ],
    [
      "CMYK",
      `cmyk(${result.cmyk.c}% ${result.cmyk.m}% ${result.cmyk.y}% ${result.cmyk.k}% / ${result.alpha})`,
    ],
    [
      "OKLCH",
      `oklch(${result.oklch.l} ${result.oklch.c} ${result.oklch.h} / ${result.alpha})`,
    ],
  ] as const;
}

function localizedError(error: ToolError, locale: Locale) {
  const copy = copyFor(locale);
  if (error.path === "hex.hex" && error.code === "INVALID_INPUT")
    return copy.errors.hex;
  if (error.path === "oklch.c" && error.code === "UNSUPPORTED_VALUE")
    return copy.errors.gamut;
  if (error.code === "EMPTY_INPUT") return copy.errors.empty;
  if (error.code === "INVALID_INPUT") return copy.errors.number;
  if (error.code === "UNSUPPORTED_VALUE") return copy.errors.range;
  return error.message;
}

export function ColorConverter({ locale }: { locale: Locale }) {
  const copy = copyFor(locale);
  const [model, setModel] = React.useState<ColorModel>("hex");
  const [state, setState] = React.useState<ColorState>(initialState);
  const [result, setResult] = React.useState<ColorConversionResult | null>(
    null,
  );
  const [error, setError] = React.useState<string | null>(null);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  const workspaceId = React.useId();
  const request = state[model];

  useToolTextOutput(result?.json ?? "");
  const applyWorkspaceHex = React.useCallback((value: string) => {
    setModel("hex");
    setState((current) => ({
      ...current,
      hex: { model: "hex", hex: value, alpha: current.hex.alpha },
    }));
    setResult(null);
    setError(null);
  }, []);
  useToolWorkspaceTextField({
    id: workspaceId,
    readOnly: false,
    value: state.hex.hex,
    apply: applyWorkspaceHex,
  });

  const execute = React.useCallback(
    (nextRequest: ColorConversionRequest, record: boolean) => {
      const startedAt = Date.now();
      const next = convertColor(nextRequest);
      if (!next.ok) {
        setResult(null);
        setError(localizedError(next.error, locale));
        return;
      }
      setResult(next.value);
      setError(null);
      if (record) {
        void recordSuccess({
          action: nextRequest.model,
          startedAt,
          input: nextRequest,
          output: next.value,
          detail: next.value.hex,
          snapshot: {
            version: 1,
            kind: "color-converter",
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
        kind: "color-converter",
        hasContent: () => Boolean(result || state[model].alpha),
        restore: (snapshot: ToolHistorySnapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "color-converter" ||
            !isColorRequest(snapshot.state)
          )
            return;
          const restored = snapshot.state;
          setModel(restored.model);
          setState((current) => ({
            ...current,
            [restored.model]: restored,
          }));
          execute(restored, false);
        },
      }),
    [execute, model, registerRestore, result, state],
  );

  function update(field: string, value: string) {
    setState((current) => ({
      ...current,
      [model]: { ...current[model], [field]: value },
    }));
    setResult(null);
    setError(null);
  }

  function switchModel(nextModel: ColorModel) {
    if (result) {
      setState((current) => ({
        ...current,
        [nextModel]: resultRequest(nextModel, result),
      }));
    }
    setModel(nextModel);
    setResult(null);
    setError(null);
  }

  function loadSample() {
    setState(initialState());
    setModel("hex");
    setResult(null);
    setError(null);
  }

  function clear() {
    const next = initialState();
    next[model] = emptyRequest(model) as never;
    setState(next);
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
      <div className="bg-muted/20 flex flex-wrap items-end gap-3 border-b p-3">
        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium">{copy.model}</span>
          <Select
            value={model}
            onValueChange={(value) => switchModel(value as ColorModel)}
          >
            <SelectTrigger
              aria-label={copy.model}
              controlSize="sm"
              className="w-40"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {models.map((item) => (
                <SelectItem key={item} value={item}>
                  {item.toUpperCase()}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>
        <Button type="button" size="sm" onClick={() => execute(request, true)}>
          <Play />
          {copy.convert}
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

      <p className="flex items-start gap-2 border-b px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
        <TriangleAlert className="mt-0.5 size-4 shrink-0" />
        {copy.cmykNotice}
      </p>

      <div className="grid flex-1 lg:grid-cols-2 lg:divide-x">
        <section className="flex min-h-72 flex-col gap-4 p-3">
          <h2 className="text-xs font-semibold">{copy.input}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {fieldNames(request).map((field) => (
              <label key={field} className="flex flex-col gap-1">
                <span className="text-xs font-medium">
                  {labelFor(model, field, copy)}
                </span>
                <Input
                  aria-label={labelFor(model, field, copy)}
                  className="font-mono"
                  inputMode={field === "hex" ? "text" : "decimal"}
                  value={(request as unknown as Record<string, string>)[field]}
                  onChange={(event) => update(field, event.target.value)}
                />
              </label>
            ))}
            <label className="flex flex-col gap-1">
              <span className="text-xs font-medium">{copy.alpha}</span>
              <Input
                aria-label={copy.alpha}
                className="font-mono"
                inputMode="decimal"
                value={request.alpha}
                onChange={(event) => update("alpha", event.target.value)}
              />
            </label>
          </div>
          {model === "hex" ? (
            <p className="text-muted-foreground text-xs">
              {copy.embeddedAlpha}
            </p>
          ) : null}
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
                <div className="bg-checkerboard rounded-md border p-3">
                  <div
                    data-testid="color-preview"
                    className="h-24 rounded border"
                    style={{ backgroundColor: result.previewCss }}
                  />
                </div>
              </div>
              <div className="grid gap-2">
                {outputRows(result).map(([label, value]) => (
                  <label key={label} className="flex flex-col gap-1">
                    <span className="text-xs font-medium">{label}</span>
                    <div className="flex gap-2">
                      <Input
                        aria-label={`${label} ${copy.result}`}
                        className="font-mono"
                        readOnly
                        value={value}
                      />
                      <Button
                        type="button"
                        size="icon"
                        variant="outline"
                        aria-label={`${copy.copy} ${label}`}
                        onClick={() => void copyValue(value)}
                      >
                        <Clipboard />
                      </Button>
                    </div>
                  </label>
                ))}
              </div>
              <div className="grid gap-3 xl:grid-cols-2">
                {[
                  ["CSS", result.css],
                  ["JSON", result.json],
                ].map(([label, value]) => (
                  <label key={label} className="flex flex-col gap-1">
                    <span className="text-xs font-medium">{label}</span>
                    <Textarea
                      aria-label={`${label} ${copy.result}`}
                      className="min-h-48 font-mono text-xs"
                      readOnly
                      value={value}
                    />
                  </label>
                ))}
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
                  onClick={() => download(result.css, "color-conversion.css")}
                >
                  <Download />
                  {copy.downloadCss}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => download(result.json, "color-conversion.json")}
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
