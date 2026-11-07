"use client";

import {
  Clipboard,
  Download,
  Eraser,
  FlaskConical,
  Plus,
  Play,
  Trash2,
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
import { generateCssGradient } from "@/lib/tools/css-gradient-generator/transform";
import type {
  CssGradientRequest,
  CssGradientResult,
  GradientStopRequest,
  RadialGradientPosition,
  RadialGradientShape,
} from "@/lib/tools/css-gradient-generator/types";
import type { ToolError } from "@/lib/tools/types";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { copyText, downloadText } from "../text/text-tool-shared";

const sampleRequest: CssGradientRequest = {
  kind: "linear",
  angle: "135",
  stops: [
    { color: "#336699", position: "0" },
    { color: "#8B5CF6CC", position: "50" },
    { color: "#FFCC00", position: "100" },
  ],
};

const radialShapes: RadialGradientShape[] = ["circle", "ellipse"];
const radialPositions: RadialGradientPosition[] = [
  "center",
  "top",
  "top-right",
  "right",
  "bottom-right",
  "bottom",
  "bottom-left",
  "left",
  "top-left",
];

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    generate: zh ? "生成渐变" : "Generate gradient",
    sample: zh ? "载入示例" : "Load sample",
    clear: zh ? "清空" : "Clear",
    input: zh ? "渐变设置" : "Gradient settings",
    type: zh ? "渐变类型" : "Gradient type",
    linear: zh ? "线性" : "Linear",
    radial: zh ? "径向" : "Radial",
    angle: zh ? "角度（0–360°）" : "Angle (0–360°)",
    shape: zh ? "径向形状" : "Radial shape",
    circle: zh ? "圆形" : "Circle",
    ellipse: zh ? "椭圆" : "Ellipse",
    position: zh ? "径向位置" : "Radial position",
    stops: zh ? "色标（2–12）" : "Color stops (2–12)",
    stop: (index: number) => (zh ? `色标 ${index}` : `Stop ${index}`),
    color: zh ? "HEX 颜色" : "HEX color",
    stopPosition: zh ? "位置（%）" : "Position (%)",
    removeStop: zh ? "移除色标" : "Remove stop",
    addStop: zh ? "添加色标" : "Add stop",
    sortingNotice: zh
      ? "生成时按位置稳定排序；同位置色标保留输入顺序，可生成硬边。"
      : "Stops are stably sorted by position. Equal positions preserve input order for hard edges.",
    result: zh ? "生成结果" : "Generated gradient",
    empty: zh
      ? "设置渐变类型和至少两个色标后生成预览。"
      : "Set a gradient type and at least two stops to generate a preview.",
    preview: zh ? "渐变预览" : "Gradient preview",
    normalizedStops: zh ? "规范化色标顺序" : "Normalized stop order",
    sourceStop: (index: number) =>
      zh ? `原色标 ${index}` : `Source stop ${index}`,
    copyCss: zh ? "复制 CSS" : "Copy CSS",
    copyJson: zh ? "复制 JSON" : "Copy JSON",
    downloadCss: zh ? "下载 CSS" : "Download CSS",
    downloadJson: zh ? "下载 JSON" : "Download JSON",
    copied: zh ? "已复制到剪贴板" : "Copied to clipboard",
    copyFailed: zh ? "复制失败" : "Copy failed",
    downloaded: zh ? "已开始下载" : "Download started",
    positions: {
      center: zh ? "居中" : "Center",
      top: zh ? "顶部" : "Top",
      "top-right": zh ? "右上" : "Top right",
      right: zh ? "右侧" : "Right",
      "bottom-right": zh ? "右下" : "Bottom right",
      bottom: zh ? "底部" : "Bottom",
      "bottom-left": zh ? "左下" : "Bottom left",
      left: zh ? "左侧" : "Left",
      "top-left": zh ? "左上" : "Top left",
    } satisfies Record<RadialGradientPosition, string>,
    errors: {
      type: zh ? "请选择支持的渐变类型。" : "Choose a supported gradient type.",
      angleEmpty: zh ? "请输入角度。" : "Enter an angle.",
      angleInvalid: zh
        ? "角度必须是有限十进制数。"
        : "Enter a finite decimal angle.",
      angleRange: zh
        ? "角度必须在 0 到 360 之间。"
        : "The angle must be between 0 and 360.",
      shape: zh ? "请选择支持的径向形状。" : "Choose a supported radial shape.",
      radialPosition: zh
        ? "请选择支持的径向位置。"
        : "Choose a supported radial position.",
      stopCount: zh ? "请使用 2 到 12 个色标。" : "Use between 2 and 12 stops.",
      colorEmpty: zh ? "请输入色标颜色。" : "Enter a stop color.",
      colorInvalid: zh
        ? "请使用 #RGB、#RGBA、#RRGGBB 或 #RRGGBBAA。"
        : "Use #RGB, #RGBA, #RRGGBB, or #RRGGBBAA.",
      positionEmpty: zh ? "请输入色标位置。" : "Enter a stop position.",
      positionInvalid: zh
        ? "色标位置必须是有限十进制数。"
        : "Enter a finite decimal stop position.",
      positionRange: zh
        ? "色标位置必须在 0 到 100 之间。"
        : "The stop position must be between 0 and 100.",
    },
  };
}

function isGradientStop(value: unknown): value is GradientStopRequest {
  if (!value || typeof value !== "object") return false;
  const stop = value as Partial<GradientStopRequest>;
  return typeof stop.color === "string" && typeof stop.position === "string";
}

function isGradientRequest(value: unknown): value is CssGradientRequest {
  if (!value || typeof value !== "object") return false;
  const request = value as Partial<CssGradientRequest>;
  if (!Array.isArray(request.stops) || !request.stops.every(isGradientStop))
    return false;
  if (request.kind === "linear")
    return typeof (request as { angle?: unknown }).angle === "string";
  if (request.kind === "radial") {
    const radial = request as {
      shape?: unknown;
      position?: unknown;
    };
    return (
      radialShapes.includes(radial.shape as RadialGradientShape) &&
      radialPositions.includes(radial.position as RadialGradientPosition)
    );
  }
  return false;
}

function localizedError(error: ToolError, locale: Locale) {
  const copy = copyFor(locale);
  if (error.path === "kind") return copy.errors.type;
  if (error.path === "shape") return copy.errors.shape;
  if (error.path === "position") return copy.errors.radialPosition;
  if (error.path === "stops") return copy.errors.stopCount;
  if (error.path === "angle") {
    if (error.code === "EMPTY_INPUT") return copy.errors.angleEmpty;
    if (error.code === "INVALID_INPUT") return copy.errors.angleInvalid;
    return copy.errors.angleRange;
  }
  if (error.path?.endsWith(".color")) {
    return error.code === "EMPTY_INPUT"
      ? copy.errors.colorEmpty
      : copy.errors.colorInvalid;
  }
  if (error.path?.endsWith(".position")) {
    if (error.code === "EMPTY_INPUT") return copy.errors.positionEmpty;
    if (error.code === "INVALID_INPUT") return copy.errors.positionInvalid;
    return copy.errors.positionRange;
  }
  return error.message;
}

function clearedRequest(): CssGradientRequest {
  return {
    kind: "linear",
    angle: "",
    stops: [
      { color: "", position: "" },
      { color: "", position: "" },
    ],
  };
}

export function CssGradientGenerator({ locale }: { locale: Locale }) {
  const copy = copyFor(locale);
  const [request, setRequest] =
    React.useState<CssGradientRequest>(sampleRequest);
  const [result, setResult] = React.useState<CssGradientResult | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  const workspaceId = React.useId();

  useToolTextOutput(result?.json ?? "");
  const applyWorkspaceColor = React.useCallback((value: string) => {
    setRequest((current) => ({
      ...current,
      stops: current.stops.map((stop, index) =>
        index === 0 ? { ...stop, color: value } : stop,
      ),
    }));
    setResult(null);
    setError(null);
  }, []);
  useToolWorkspaceTextField({
    id: workspaceId,
    readOnly: false,
    value: request.stops[0]?.color ?? "",
    apply: applyWorkspaceColor,
  });

  const execute = React.useCallback(
    (nextRequest: CssGradientRequest, record: boolean) => {
      const startedAt = Date.now();
      const next = generateCssGradient(nextRequest);
      if (!next.ok) {
        setResult(null);
        setError(localizedError(next.error, locale));
        return;
      }
      setResult(next.value);
      setError(null);
      if (record) {
        void recordSuccess({
          action: next.value.kind,
          startedAt,
          input: nextRequest,
          output: next.value,
          detail: `${next.value.kind} · ${next.value.stops.length} stops`,
          snapshot: {
            version: 1,
            kind: "css-gradient-generator",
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
        kind: "css-gradient-generator",
        hasContent: () =>
          Boolean(
            result ||
            (request.kind === "linear" && request.angle) ||
            request.stops.some((stop) => stop.color || stop.position),
          ),
        restore: (snapshot: ToolHistorySnapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "css-gradient-generator" ||
            !isGradientRequest(snapshot.state)
          )
            return;
          setRequest(snapshot.state);
          execute(snapshot.state, false);
        },
      }),
    [execute, registerRestore, request, result],
  );

  function replaceRequest(next: CssGradientRequest) {
    setRequest(next);
    setResult(null);
    setError(null);
  }

  function updateKind(kind: CssGradientRequest["kind"]) {
    replaceRequest(
      kind === "linear"
        ? { kind, angle: "135", stops: request.stops }
        : {
            kind,
            shape: "circle",
            position: "center",
            stops: request.stops,
          },
    );
  }

  function updateStop(
    index: number,
    field: keyof GradientStopRequest,
    value: string,
  ) {
    replaceRequest({
      ...request,
      stops: request.stops.map((stop, stopIndex) =>
        stopIndex === index ? { ...stop, [field]: value } : stop,
      ),
    });
  }

  function addStop() {
    if (request.stops.length >= 12) return;
    replaceRequest({
      ...request,
      stops: [...request.stops, { color: "#808080", position: "50" }],
    });
  }

  function removeStop(index: number) {
    if (request.stops.length <= 2) return;
    replaceRequest({
      ...request,
      stops: request.stops.filter((_stop, stopIndex) => stopIndex !== index),
    });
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
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => replaceRequest(sampleRequest)}
        >
          <FlaskConical />
          {copy.sample}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => replaceRequest(clearedRequest())}
        >
          <Eraser />
          {copy.clear}
        </Button>
      </div>

      <div className="grid flex-1 lg:grid-cols-[24rem_minmax(0,1fr)] lg:divide-x">
        <section className="flex min-h-72 min-w-0 flex-col gap-4 p-3">
          <h2 className="text-xs font-semibold">{copy.input}</h2>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium">{copy.type}</span>
            <Select
              value={request.kind}
              onValueChange={(value) =>
                updateKind(value as CssGradientRequest["kind"])
              }
            >
              <SelectTrigger aria-label={copy.type} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="linear">{copy.linear}</SelectItem>
                <SelectItem value="radial">{copy.radial}</SelectItem>
              </SelectContent>
            </Select>
          </label>

          {request.kind === "linear" ? (
            <label className="flex flex-col gap-1">
              <span className="text-xs font-medium">{copy.angle}</span>
              <Input
                aria-label={copy.angle}
                inputMode="decimal"
                min={0}
                max={360}
                value={request.angle}
                onChange={(event) =>
                  replaceRequest({ ...request, angle: event.target.value })
                }
              />
            </label>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              <label className="flex min-w-0 flex-col gap-1">
                <span className="text-xs font-medium">{copy.shape}</span>
                <Select
                  value={request.shape}
                  onValueChange={(value) =>
                    replaceRequest({
                      ...request,
                      shape: value as RadialGradientShape,
                    })
                  }
                >
                  <SelectTrigger aria-label={copy.shape} className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="circle">{copy.circle}</SelectItem>
                    <SelectItem value="ellipse">{copy.ellipse}</SelectItem>
                  </SelectContent>
                </Select>
              </label>
              <label className="flex min-w-0 flex-col gap-1">
                <span className="text-xs font-medium">{copy.position}</span>
                <Select
                  value={request.position}
                  onValueChange={(value) =>
                    replaceRequest({
                      ...request,
                      position: value as RadialGradientPosition,
                    })
                  }
                >
                  <SelectTrigger aria-label={copy.position} className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {radialPositions.map((position) => (
                      <SelectItem key={position} value={position}>
                        {copy.positions[position]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </label>
            </div>
          )}

          <div className="grid gap-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-medium">{copy.stops}</h3>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={request.stops.length >= 12}
                onClick={addStop}
              >
                <Plus />
                {copy.addStop}
              </Button>
            </div>
            {request.stops.map((stop, index) => (
              <fieldset
                key={index}
                className="grid min-w-0 grid-cols-[minmax(0,1fr)_7rem_auto] items-end gap-2 rounded-md border p-2"
              >
                <legend className="px-1 text-xs font-medium">
                  {copy.stop(index + 1)}
                </legend>
                <label className="flex min-w-0 flex-col gap-1">
                  <span className="text-muted-foreground text-xs">
                    {copy.color}
                  </span>
                  <Input
                    aria-label={`${copy.stop(index + 1)} ${copy.color}`}
                    className="font-mono"
                    value={stop.color}
                    onChange={(event) =>
                      updateStop(index, "color", event.target.value)
                    }
                  />
                </label>
                <label className="flex min-w-0 flex-col gap-1">
                  <span className="text-muted-foreground text-xs">
                    {copy.stopPosition}
                  </span>
                  <Input
                    aria-label={`${copy.stop(index + 1)} ${copy.stopPosition}`}
                    inputMode="decimal"
                    min={0}
                    max={100}
                    value={stop.position}
                    onChange={(event) =>
                      updateStop(index, "position", event.target.value)
                    }
                  />
                </label>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  aria-label={`${copy.removeStop} ${index + 1}`}
                  disabled={request.stops.length <= 2}
                  onClick={() => removeStop(index)}
                >
                  <Trash2 />
                </Button>
              </fieldset>
            ))}
          </div>
          <p className="text-muted-foreground text-xs">{copy.sortingNotice}</p>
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
              <div className="grid gap-2">
                <h3 className="text-sm font-medium">{copy.preview}</h3>
                <div
                  className="h-64 min-h-48 rounded-lg border shadow-inner"
                  data-testid="gradient-preview"
                  style={{ backgroundImage: result.gradient }}
                />
                <code className="bg-muted overflow-x-auto rounded-md p-3 text-xs">
                  {result.gradient}
                </code>
              </div>
              <div className="grid gap-2">
                <h3 className="text-sm font-medium">{copy.normalizedStops}</h3>
                <div
                  className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3"
                  data-testid="normalized-stops"
                >
                  {result.stops.map((stop) => (
                    <div
                      key={`${stop.sourceIndex}-${stop.position}`}
                      className="flex min-w-0 items-center gap-2 rounded-md border p-2"
                    >
                      <span
                        className="size-10 shrink-0 rounded border"
                        style={{ backgroundColor: stop.color }}
                      />
                      <span className="grid min-w-0 gap-0.5">
                        <span className="truncate font-mono text-xs font-medium">
                          {stop.color} · {stop.position}%
                        </span>
                        <span className="text-muted-foreground text-xs">
                          {copy.sourceStop(stop.sourceIndex + 1)}
                        </span>
                      </span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="grid gap-3 xl:grid-cols-2">
                <label className="flex min-w-0 flex-col gap-1">
                  <span className="text-xs font-medium">CSS</span>
                  <Textarea
                    aria-label="CSS gradient"
                    className="min-h-56 font-mono text-xs"
                    readOnly
                    value={result.css}
                  />
                </label>
                <label className="flex min-w-0 flex-col gap-1">
                  <span className="text-xs font-medium">JSON</span>
                  <Textarea
                    aria-label="JSON gradient"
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
                  onClick={() => download(result.css, "css-gradient.css")}
                >
                  <Download />
                  {copy.downloadCss}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => download(result.json, "css-gradient.json")}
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
