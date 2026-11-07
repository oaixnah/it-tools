"use client";

import { Download, Eraser, ImageDown, Play, ShieldCheck } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { useToolTextOutput } from "@/components/layout/tool-workspace-provider";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { compactCheckboxLabelClasses } from "@/components/ui/control-size";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { WorkspaceInput } from "@/features/tools/workspace-fields";
import type { Locale } from "@/lib/i18n/config";
import {
  defaultQrCodeOptions,
  maximumQrCodeMargin,
  minimumQrCodeMargin,
} from "@/lib/tools/qr-code/transform";
import type { QrErrorCorrectionLevel } from "@/lib/tools/qr-code/types";
import {
  generateWifiQrCode,
  maximumWifiSsidByteLength,
} from "@/lib/tools/qr-code/wifi-transform";
import type {
  WifiAuthentication,
  WifiQrGenerationInput,
  WifiQrGenerationResult,
} from "@/lib/tools/qr-code/wifi-types";
import type { ToolError } from "@/lib/tools/types";
import { downloadText } from "../text/text-tool-shared";

const authenticationTypes = ["nopass", "WPA", "WEP"] as const;
const errorCorrectionLevels = ["L", "M", "Q", "H"] as const;

function initialState(): WifiQrGenerationInput {
  return {
    version: 1,
    ssid: "",
    authentication: "WPA",
    password: "",
    hidden: false,
    ...defaultQrCodeOptions,
  };
}

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    generate: zh ? "生成 Wi‑Fi 二维码" : "Generate Wi-Fi QR code",
    generating: zh ? "正在生成…" : "Generating…",
    sample: zh ? "载入示例" : "Load sample",
    clear: zh ? "清空" : "Clear",
    ssid: zh ? "网络名称（SSID）" : "Network name (SSID)",
    ssidPlaceholder: zh
      ? "输入 Wi‑Fi 网络名称"
      : "Enter the Wi-Fi network name",
    authentication: zh ? "网络类型" : "Network type",
    authenticationLabels: {
      nopass: zh ? "开放网络（无密码）" : "Open network (no password)",
      WPA: "WPA/WPA2 Personal",
      WEP: "WEP",
    } satisfies Record<WifiAuthentication, string>,
    password: zh ? "Wi‑Fi 密码" : "Wi-Fi password",
    passwordPlaceholder: zh ? "输入网络密码" : "Enter the network password",
    hidden: zh ? "隐藏网络" : "Hidden network",
    errorCorrection: zh ? "纠错级别" : "Error correction level",
    margin: zh ? "边距（模块）" : "Margin (modules)",
    foreground: zh ? "前景色" : "Foreground color",
    background: zh ? "背景色" : "Background color",
    privacy: zh
      ? "网络名称、密码和二维码只在当前浏览器内存中处理，不会上传，也不会保存到草稿、预设或执行历史。"
      : "The network name, password, and QR code are processed only in this browser's memory. Nothing is uploaded or saved to drafts, presets, or execution history.",
    result: zh ? "Wi‑Fi 二维码预览" : "Wi-Fi QR code preview",
    empty: zh
      ? "填写 Wi‑Fi 配置并生成二维码，即可预览和导出 SVG 或 PNG。"
      : "Enter the Wi-Fi configuration and generate a QR code to preview and export SVG or PNG.",
    previewAlt: zh
      ? "生成的 Wi‑Fi 二维码预览"
      : "Generated Wi-Fi QR code preview",
    downloadSvg: zh ? "下载 SVG" : "Download SVG",
    downloadPng: zh ? "下载 PNG" : "Download PNG",
    downloaded: zh ? "已开始下载" : "Download started",
    bytes: zh ? "载荷 UTF-8 字节" : "payload UTF-8 bytes",
    version: zh ? "QR 版本" : "QR version",
    modules: zh ? "模块" : "modules",
    emptySsid: zh ? "请输入网络名称。" : "Enter a network name.",
    longSsid: zh
      ? `网络名称不能超过 ${maximumWifiSsidByteLength} 个 UTF-8 字节。`
      : `Network name must not exceed ${maximumWifiSsidByteLength} UTF-8 bytes.`,
    invalidAuthentication: zh
      ? "请选择开放网络、WPA/WPA2 Personal 或 WEP。"
      : "Choose an open, WPA/WPA2 Personal, or WEP network.",
    emptyPassword: zh
      ? "请输入受保护网络的密码。"
      : "Enter the password for the protected network.",
    invalidPassword: zh
      ? "开放网络不能包含密码。"
      : "Open networks must not include a password.",
    invalidHidden: zh
      ? "隐藏网络设置必须为真或假。"
      : "Hidden network must be true or false.",
    invalidMargin: zh
      ? `边距必须是 ${minimumQrCodeMargin} 到 ${maximumQrCodeMargin} 之间的整数。`
      : `Margin must be an integer from ${minimumQrCodeMargin} to ${maximumQrCodeMargin}.`,
    invalidForeground: zh
      ? "前景色必须是六位十六进制颜色。"
      : "Foreground must be a six-digit hexadecimal color.",
    invalidBackground: zh
      ? "背景色必须是六位十六进制颜色，并且不能与前景色相同。"
      : "Background must be a six-digit hexadecimal color and differ from the foreground.",
    tooLarge: zh
      ? "当前 Wi‑Fi 载荷超过所选纠错级别的 QR 版本 40 容量。"
      : "The Wi-Fi payload exceeds QR version 40 capacity for this error correction level.",
    renderFailed: zh
      ? "无法生成 Wi‑Fi 二维码输出。"
      : "Could not generate the Wi-Fi QR code output.",
  };
}

function localizedError(error: ToolError, locale: Locale) {
  const copy = copyFor(locale);
  if (error.path === "ssid" && error.code === "LIMIT_EXCEEDED")
    return copy.longSsid;
  if (error.path === "ssid") return copy.emptySsid;
  if (error.path === "authentication") return copy.invalidAuthentication;
  if (error.path === "password" && error.code === "EMPTY_INPUT")
    return copy.emptyPassword;
  if (error.path === "password") return copy.invalidPassword;
  if (error.path === "hidden") return copy.invalidHidden;
  if (error.path === "margin") return copy.invalidMargin;
  if (error.path === "foreground") return copy.invalidForeground;
  if (error.path === "background") return copy.invalidBackground;
  if (error.path === "payload") return copy.tooLarge;
  return copy.renderFailed;
}

function startDataUrlDownload(dataUrl: string, fileName: string) {
  const anchor = document.createElement("a");
  anchor.href = dataUrl;
  anchor.download = fileName;
  anchor.click();
}

export function WifiQrGenerator({ locale }: { locale: Locale }) {
  const copy = copyFor(locale);
  const [state, setState] = React.useState<WifiQrGenerationInput>(initialState);
  const [result, setResult] = React.useState<WifiQrGenerationResult | null>(
    null,
  );
  const [previewUrl, setPreviewUrl] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [generating, setGenerating] = React.useState(false);
  const generationId = React.useRef(0);
  useToolTextOutput(result?.payload ?? "");

  React.useEffect(() => {
    if (!result) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(
      new Blob([result.qrCode.svg], {
        type: "image/svg+xml;charset=utf-8",
      }),
    );
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [result]);

  function update(next: WifiQrGenerationInput) {
    generationId.current += 1;
    setState(next);
    setResult(null);
    setError(null);
    setGenerating(false);
  }

  async function run() {
    const id = generationId.current + 1;
    generationId.current = id;
    setGenerating(true);
    setError(null);
    const next = await generateWifiQrCode(state);
    if (generationId.current !== id) return;
    setGenerating(false);
    if (!next.ok) {
      setResult(null);
      setError(localizedError(next.error, locale));
      return;
    }
    setResult(next.value);
  }

  const canGenerate =
    state.ssid.length > 0 &&
    (state.authentication === "nopass" || state.password.length > 0);

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-muted/20 flex flex-wrap gap-2 border-b p-3">
        <Button
          type="button"
          size="sm"
          disabled={generating || !canGenerate}
          onClick={() => void run()}
        >
          <Play />
          {generating ? copy.generating : copy.generate}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() =>
            update({
              ...initialState(),
              ssid: "Studio Wi-Fi",
              password: "correct-horse-battery-staple",
              hidden: true,
            })
          }
        >
          {copy.sample}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => update(initialState())}
        >
          <Eraser />
          {copy.clear}
        </Button>
      </div>

      <p className="flex items-start gap-2 border-b px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" />
        {copy.privacy}
      </p>

      <div className="grid flex-1 lg:grid-cols-2 lg:divide-x">
        <section className="flex min-h-96 min-w-0 flex-col gap-4 p-3">
          <label className="flex flex-col gap-2">
            <span className="text-xs font-semibold">{copy.ssid}</span>
            <WorkspaceInput
              aria-label={copy.ssid}
              value={state.ssid}
              placeholder={copy.ssidPlaceholder}
              autoComplete="off"
              onChange={(event) =>
                update({ ...state, ssid: event.target.value })
              }
              onKeyDown={(event) => {
                if (
                  (event.ctrlKey || event.metaKey) &&
                  event.key === "Enter" &&
                  canGenerate
                ) {
                  event.preventDefault();
                  void run();
                }
              }}
            />
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-2">
              <span className="text-xs font-semibold">
                {copy.authentication}
              </span>
              <Select
                value={state.authentication}
                onValueChange={(value: WifiAuthentication) =>
                  update({
                    ...state,
                    authentication: value,
                    password: value === "nopass" ? "" : state.password,
                  })
                }
              >
                <SelectTrigger aria-label={copy.authentication}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {authenticationTypes.map((type) => (
                    <SelectItem key={type} value={type}>
                      {copy.authenticationLabels[type]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </label>

            <label className="flex flex-col gap-2">
              <span className="text-xs font-semibold">{copy.password}</span>
              <Input
                aria-label={copy.password}
                type="password"
                value={state.password}
                placeholder={copy.passwordPlaceholder}
                autoComplete="new-password"
                disabled={state.authentication === "nopass"}
                onChange={(event) =>
                  update({ ...state, password: event.target.value })
                }
                onKeyDown={(event) => {
                  if (
                    (event.ctrlKey || event.metaKey) &&
                    event.key === "Enter" &&
                    canGenerate
                  ) {
                    event.preventDefault();
                    void run();
                  }
                }}
              />
            </label>
          </div>

          <label className={compactCheckboxLabelClasses}>
            <Checkbox
              aria-label={copy.hidden}
              checked={state.hidden}
              onCheckedChange={(checked) =>
                update({ ...state, hidden: checked === true })
              }
            />
            {copy.hidden}
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-2">
              <span className="text-xs font-semibold">
                {copy.errorCorrection}
              </span>
              <Select
                value={state.errorCorrectionLevel}
                onValueChange={(value: QrErrorCorrectionLevel) =>
                  update({ ...state, errorCorrectionLevel: value })
                }
              >
                <SelectTrigger aria-label={copy.errorCorrection}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {errorCorrectionLevels.map((level) => (
                    <SelectItem key={level} value={level}>
                      {level}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </label>

            <label className="flex flex-col gap-2">
              <span className="text-xs font-semibold">{copy.margin}</span>
              <Input
                aria-label={copy.margin}
                type="number"
                controlSize="sm"
                min={minimumQrCodeMargin}
                max={maximumQrCodeMargin}
                step={1}
                value={state.margin}
                onChange={(event) =>
                  update({ ...state, margin: Number(event.target.value) })
                }
              />
            </label>

            <label className="flex flex-col gap-2">
              <span className="text-xs font-semibold">{copy.foreground}</span>
              <Input
                aria-label={copy.foreground}
                type="color"
                controlSize="sm"
                value={state.foreground}
                className="cursor-pointer p-1"
                onChange={(event) =>
                  update({ ...state, foreground: event.target.value })
                }
              />
            </label>

            <label className="flex flex-col gap-2">
              <span className="text-xs font-semibold">{copy.background}</span>
              <Input
                aria-label={copy.background}
                type="color"
                controlSize="sm"
                value={state.background}
                className="cursor-pointer p-1"
                onChange={(event) =>
                  update({ ...state, background: event.target.value })
                }
              />
            </label>
          </div>

          {error ? (
            <p role="alert" className="text-sm text-red-600 dark:text-red-400">
              {error}
            </p>
          ) : null}
        </section>

        <section className="flex min-h-96 min-w-0 flex-col gap-3 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-semibold">{copy.result}</h2>
            {result ? (
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    downloadText(
                      result.qrCode.svg,
                      "wifi-qr-code.svg",
                      "image/svg+xml;charset=utf-8",
                    );
                    toast.success(copy.downloaded);
                  }}
                >
                  <Download />
                  {copy.downloadSvg}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    startDataUrlDownload(
                      result.qrCode.pngDataUrl,
                      "wifi-qr-code.png",
                    );
                    toast.success(copy.downloaded);
                  }}
                >
                  <ImageDown />
                  {copy.downloadPng}
                </Button>
              </div>
            ) : null}
          </div>

          {result && previewUrl ? (
            <>
              <div className="bg-checkerboard flex min-h-80 flex-1 items-center justify-center overflow-auto rounded-md border p-6">
                {/* Blob-backed image avoids injecting generated SVG markup. */}
                <img
                  src={previewUrl}
                  alt={copy.previewAlt}
                  className="max-h-[32rem] max-w-full rounded-sm"
                />
              </div>
              <p className="text-muted-foreground text-xs">
                {result.qrCode.byteLength} {copy.bytes} · {copy.version}{" "}
                {result.qrCode.qrVersion} · {result.qrCode.moduleCount} ×{" "}
                {result.qrCode.moduleCount} {copy.modules} ·{" "}
                {result.qrCode.input.errorCorrectionLevel}
              </p>
            </>
          ) : (
            <p className="text-muted-foreground text-sm">{copy.empty}</p>
          )}
        </section>
      </div>
    </div>
  );
}
