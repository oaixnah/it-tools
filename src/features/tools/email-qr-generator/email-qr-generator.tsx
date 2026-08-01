"use client";

import { Download, Eraser, ImageDown, Play, ShieldCheck } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { useToolExecutionHistory } from "@/components/layout/tool-history-provider";
import {
  useToolPresetAdapter,
  useToolTextOutput,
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
import { WorkspaceInput } from "@/features/tools/workspace-fields";
import type { Locale } from "@/lib/i18n/config";
import { generateEmailQrCode } from "@/lib/tools/qr-code/email-transform";
import type {
  EmailQrGenerationInput,
  EmailQrGenerationResult,
} from "@/lib/tools/qr-code/email-types";
import {
  defaultQrCodeOptions,
  maximumQrCodeMargin,
  minimumQrCodeMargin,
} from "@/lib/tools/qr-code/transform";
import type { QrErrorCorrectionLevel } from "@/lib/tools/qr-code/types";
import type { ToolError } from "@/lib/tools/types";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { downloadText } from "../text/text-tool-shared";

const errorCorrectionLevels = ["L", "M", "Q", "H"] as const;
const colorPattern = /^#[0-9A-Fa-f]{6}$/u;

interface EmailQrAppearance {
  errorCorrectionLevel: QrErrorCorrectionLevel;
  margin: number;
  foreground: string;
  background: string;
}

function initialState(): EmailQrGenerationInput {
  return {
    version: 1,
    recipient: "",
    subject: "",
    body: "",
    ...defaultQrCodeOptions,
  };
}

function isEmailState(value: unknown): value is EmailQrGenerationInput {
  if (!value || typeof value !== "object") return false;
  const state = value as Partial<EmailQrGenerationInput>;
  return (
    state.version === 1 &&
    typeof state.recipient === "string" &&
    typeof state.subject === "string" &&
    typeof state.body === "string" &&
    errorCorrectionLevels.includes(
      state.errorCorrectionLevel as QrErrorCorrectionLevel,
    ) &&
    typeof state.margin === "number" &&
    typeof state.foreground === "string" &&
    typeof state.background === "string"
  );
}

function isAppearance(value: unknown): value is EmailQrAppearance {
  if (!value || typeof value !== "object") return false;
  const appearance = value as Partial<EmailQrAppearance>;
  return (
    errorCorrectionLevels.includes(
      appearance.errorCorrectionLevel as QrErrorCorrectionLevel,
    ) &&
    Number.isInteger(appearance.margin) &&
    Number(appearance.margin) >= minimumQrCodeMargin &&
    Number(appearance.margin) <= maximumQrCodeMargin &&
    typeof appearance.foreground === "string" &&
    colorPattern.test(appearance.foreground) &&
    typeof appearance.background === "string" &&
    colorPattern.test(appearance.background) &&
    appearance.foreground.toLowerCase() !== appearance.background.toLowerCase()
  );
}

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    generate: zh ? "生成邮件二维码" : "Generate email QR code",
    generating: zh ? "正在生成…" : "Generating…",
    sample: zh ? "载入示例" : "Load sample",
    clear: zh ? "清空" : "Clear",
    message: zh ? "邮件内容" : "Email content",
    recipient: zh ? "收件人邮箱" : "Recipient email",
    recipientPlaceholder: zh
      ? "例如 ada@example.com"
      : "For example, ada@example.com",
    subject: zh ? "主题（可选）" : "Subject (optional)",
    body: zh ? "正文（可选）" : "Body (optional)",
    appearance: zh ? "二维码外观" : "QR code appearance",
    errorCorrection: zh ? "纠错级别" : "Error correction level",
    margin: zh ? "边距（模块）" : "Margin (modules)",
    foreground: zh ? "前景色" : "Foreground color",
    background: zh ? "背景色" : "Background color",
    privacy: zh
      ? "收件人、主题、正文和二维码只在当前浏览器处理，不会上传。历史与草稿默认关闭，只有你明确开启后才保存在此浏览器。"
      : "The recipient, subject, body, and QR code are processed only in this browser and never uploaded. History and drafts are off by default and are stored in this browser only after you explicitly enable them.",
    result: zh ? "邮件二维码预览" : "Email QR code preview",
    empty: zh
      ? "填写单个收件人和可选邮件内容，生成后可预览并导出 SVG 或 PNG。"
      : "Enter one recipient and optional email content, then preview and export the QR code as SVG or PNG.",
    previewAlt: zh ? "生成的邮件二维码预览" : "Generated email QR code preview",
    downloadSvg: zh ? "下载 SVG" : "Download SVG",
    downloadPng: zh ? "下载 PNG" : "Download PNG",
    downloaded: zh ? "已开始下载" : "Download started",
    bytes: zh ? "mailto URI UTF-8 字节" : "mailto URI UTF-8 bytes",
    version: zh ? "QR 版本" : "QR version",
    modules: zh ? "模块" : "modules",
    invalidRecipient: zh
      ? "请输入单个有效的收件人邮箱。"
      : "Enter one valid recipient email address.",
    invalidSubject: zh
      ? "主题不能包含控制字符，且最多 256 UTF-8 字节。"
      : "Subject cannot contain control characters and is limited to 256 UTF-8 bytes.",
    invalidBody: zh
      ? "正文不能包含控制字符，且最多 2,048 UTF-8 字节。"
      : "Body cannot contain control characters and is limited to 2,048 UTF-8 bytes.",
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
      ? "当前 mailto URI 超过所选纠错级别的 QR 版本 40 容量。"
      : "The mailto URI exceeds QR version 40 capacity for this error correction level.",
    renderFailed: zh
      ? "无法生成邮件二维码输出。"
      : "Could not generate the email QR code output.",
  };
}

function localizedError(error: ToolError, locale: Locale) {
  const copy = copyFor(locale);
  if (error.path === "recipient") return copy.invalidRecipient;
  if (error.path === "subject") return copy.invalidSubject;
  if (error.path === "body") return copy.invalidBody;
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

export function EmailQrGenerator({ locale }: { locale: Locale }) {
  const copy = copyFor(locale);
  const [state, setState] =
    React.useState<EmailQrGenerationInput>(initialState);
  const [result, setResult] = React.useState<EmailQrGenerationResult | null>(
    null,
  );
  const [previewUrl, setPreviewUrl] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [generating, setGenerating] = React.useState(false);
  const generationId = React.useRef(0);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  useToolTextOutput(result?.payload ?? "");

  React.useEffect(() => {
    if (!result) {
      setPreviewUrl(null);
      return;
    }
    const nextUrl = URL.createObjectURL(
      new Blob([result.qrCode.svg], { type: "image/svg+xml;charset=utf-8" }),
    );
    setPreviewUrl(nextUrl);
    return () => URL.revokeObjectURL(nextUrl);
  }, [result]);

  const update = React.useCallback((next: EmailQrGenerationInput) => {
    generationId.current += 1;
    setState(next);
    setResult(null);
    setError(null);
    setGenerating(false);
  }, []);

  const execute = React.useCallback(
    async (nextState: EmailQrGenerationInput, record: boolean) => {
      const id = generationId.current + 1;
      generationId.current = id;
      const startedAt = Date.now();
      setGenerating(true);
      setError(null);
      const next = await generateEmailQrCode(nextState);
      if (generationId.current !== id) return;
      setGenerating(false);
      if (!next.ok) {
        setResult(null);
        setError(localizedError(next.error, locale));
        return;
      }
      setResult(next.value);
      if (record)
        void recordSuccess({
          action: "generate",
          startedAt,
          input: next.value.input,
          output: {
            byteLength: next.value.qrCode.byteLength,
            qrVersion: next.value.qrCode.qrVersion,
          },
          detail: next.value.input.recipient,
          snapshot: {
            version: 1,
            kind: "email-qr-generator",
            state: next.value.input,
          },
        });
    },
    [locale, recordSuccess],
  );

  useToolPresetAdapter({
    kind: "email-qr-appearance",
    version: 1,
    capture: () => ({
      errorCorrectionLevel: state.errorCorrectionLevel,
      margin: state.margin,
      foreground: state.foreground,
      background: state.background,
    }),
    apply: (value) => {
      if (!isAppearance(value)) return false;
      update({ ...state, ...value });
      return true;
    },
  });

  React.useEffect(
    () =>
      registerRestore({
        kind: "email-qr-generator",
        hasContent: () =>
          Boolean(state.recipient || state.subject || state.body || result),
        restore: (snapshot: ToolHistorySnapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "email-qr-generator" ||
            !isEmailState(snapshot.state)
          )
            return;
          setState(snapshot.state);
          setResult(null);
          setError(null);
          void execute(snapshot.state, false);
        },
      }),
    [execute, registerRestore, result, state],
  );

  const canGenerate = state.recipient.trim().length > 0;
  const onShortcut = (event: React.KeyboardEvent) => {
    if (
      (event.ctrlKey || event.metaKey) &&
      event.key === "Enter" &&
      canGenerate
    ) {
      event.preventDefault();
      void execute(state, true);
    }
  };

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-muted/20 flex flex-wrap gap-2 border-b p-3">
        <Button
          type="button"
          size="sm"
          disabled={generating || !canGenerate}
          onClick={() => void execute(state, true)}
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
              recipient: "ada@example.com",
              subject: "Project update",
              body: "Please review the latest proposal.",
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
        <section className="flex min-h-96 min-w-0 flex-col gap-5 p-3">
          <fieldset className="grid gap-3">
            <legend className="mb-3 text-xs font-semibold">
              {copy.message}
            </legend>
            <label className="flex flex-col gap-2">
              <span className="text-xs font-semibold">{copy.recipient}</span>
              <WorkspaceInput
                aria-label={copy.recipient}
                type="email"
                autoComplete="email"
                value={state.recipient}
                placeholder={copy.recipientPlaceholder}
                onChange={(event) =>
                  update({ ...state, recipient: event.target.value })
                }
                onKeyDown={onShortcut}
              />
            </label>
            <label className="flex flex-col gap-2">
              <span className="text-xs font-semibold">{copy.subject}</span>
              <Input
                aria-label={copy.subject}
                value={state.subject}
                onChange={(event) =>
                  update({ ...state, subject: event.target.value })
                }
                onKeyDown={onShortcut}
              />
            </label>
            <label className="flex flex-col gap-2">
              <span className="text-xs font-semibold">{copy.body}</span>
              <Textarea
                aria-label={copy.body}
                rows={8}
                value={state.body}
                onChange={(event) =>
                  update({ ...state, body: event.target.value })
                }
                onKeyDown={onShortcut}
              />
            </label>
          </fieldset>

          <fieldset className="grid gap-3 sm:grid-cols-2">
            <legend className="mb-3 text-xs font-semibold">
              {copy.appearance}
            </legend>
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
          </fieldset>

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
                      "email-qr-code.svg",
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
                      "email-qr-code.png",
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
            <div
              className="flex flex-1 flex-col items-center justify-center gap-4 rounded-md border bg-white p-4 text-slate-950"
              data-testid="email-qr-result"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewUrl}
                alt={copy.previewAlt}
                className="size-full max-h-[28rem] max-w-[28rem] object-contain"
              />
              <dl className="grid w-full max-w-md grid-cols-2 gap-2 text-xs">
                <dt>{copy.bytes}</dt>
                <dd className="text-right tabular-nums">
                  {result.qrCode.byteLength}
                </dd>
                <dt>{copy.version}</dt>
                <dd className="text-right tabular-nums">
                  {result.qrCode.qrVersion}
                </dd>
                <dt>{copy.modules}</dt>
                <dd className="text-right tabular-nums">
                  {result.qrCode.moduleCount} × {result.qrCode.moduleCount}
                </dd>
              </dl>
            </div>
          ) : (
            <div className="text-muted-foreground flex flex-1 items-center justify-center rounded-md border border-dashed p-6 text-center text-sm">
              {copy.empty}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
