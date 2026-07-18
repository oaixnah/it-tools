"use client";

import {
  CheckCircle2,
  Clipboard,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  QrCode,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import QRCode from "qrcode";
import * as React from "react";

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
import { WorkspaceTextarea as Textarea } from "@/features/tools/workspace-fields";
import type { Locale } from "@/lib/i18n/config";
import {
  buildOtpAuthUri,
  decodeBase32,
  encodeBase32,
  generateOtp,
  generateOtpSecret,
  parseOtpAuthUri,
  verifyOtp,
} from "@/lib/tools/otp/transform";
import type {
  OtpAlgorithm,
  OtpConfig,
  OtpDigits,
  OtpGenerationResult,
  OtpMode,
  OtpVerificationResult,
} from "@/lib/tools/otp/types";
import type { ToolError } from "@/lib/tools/types";
import { copyText } from "../text/text-tool-shared";

const modes: OtpMode[] = ["totp", "hotp"];
const algorithms: OtpAlgorithm[] = ["SHA-1", "SHA-256", "SHA-512"];
const digitOptions: OtpDigits[] = [6, 8];

interface SafeSettings {
  mode: OtpMode;
  algorithm: OtpAlgorithm;
  digits: OtpDigits;
  period: number;
  window: number;
}

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    mode: zh ? "模式" : "Mode",
    modes: { totp: "TOTP", hotp: "HOTP" } satisfies Record<OtpMode, string>,
    algorithm: zh ? "算法" : "Algorithm",
    digits: zh ? "位数" : "Digits",
    period: zh ? "周期（秒）" : "Period (seconds)",
    counter: zh ? "计数器" : "Counter",
    window: zh ? "校验窗口" : "Verification window",
    import: zh ? "Base32 密钥或 otpauth URI" : "Base32 secret or otpauth URI",
    importPlaceholder: zh
      ? "粘贴 Base32 密钥或 otpauth:// URI，然后导入"
      : "Paste a Base32 secret or otpauth:// URI, then import it",
    importAction: zh ? "导入" : "Import",
    issuer: zh ? "服务方（Issuer）" : "Issuer",
    issuerPlaceholder: zh ? "例如 Example" : "For example, Example",
    account: zh ? "账户标签" : "Account label",
    accountPlaceholder: "alice@example.com",
    secret: zh ? "Base32 共享密钥" : "Base32 shared secret",
    secretPlaceholder: zh
      ? "输入或生成安全密钥"
      : "Enter or generate a secure secret",
    generateSecret: zh ? "生成密钥" : "Generate secret",
    showSecret: zh ? "显示密钥" : "Show secret",
    hideSecret: zh ? "隐藏密钥" : "Hide secret",
    copySecret: zh ? "复制密钥" : "Copy secret",
    currentCode: zh ? "当前验证码" : "Current code",
    waiting: zh
      ? "输入有效密钥后生成"
      : "Enter a valid secret to generate a code",
    remaining: zh ? "剩余秒数" : "Seconds remaining",
    copyCode: zh ? "复制验证码" : "Copy code",
    verifyCode: zh ? "待校验验证码" : "Code to verify",
    verifyPlaceholder: zh ? "输入验证码" : "Enter a code",
    verify: zh ? "校验" : "Verify",
    matched: zh ? "验证码匹配" : "Code matches",
    mismatched: zh ? "验证码不匹配" : "Code does not match",
    matchedCounter: zh ? "命中计数器" : "Matched counter",
    advance: zh ? "使用下一个计数器" : "Use next counter",
    uri: "otpauth URI",
    copyUri: zh ? "复制 URI" : "Copy URI",
    showQr: zh ? "显示配置二维码" : "Show setup QR code",
    hideQr: zh ? "隐藏二维码" : "Hide QR code",
    downloadQr: zh ? "下载 SVG" : "Download SVG",
    qrAlt: zh ? "包含 OTP 配置的二维码" : "QR code containing the OTP setup",
    qrWarning: zh
      ? "二维码包含共享密钥。仅向你信任的验证器展示。"
      : "This QR code contains the shared secret. Show it only to an authenticator you trust.",
    localNotice: zh
      ? "共享密钥、验证码和二维码仅在当前浏览器中由 Web Crypto 处理，不会上传。"
      : "Secrets, codes, and QR data are processed only in this browser with Web Crypto and are never uploaded.",
    sha1Notice: zh
      ? "SHA-1 在此仅用于 OTP 兼容；新的非 OTP 安全设计应使用更强算法。"
      : "SHA-1 is offered here only for OTP compatibility, not for new non-OTP security designs.",
    importSuccess: zh ? "配置已导入。" : "Configuration imported.",
  };
}

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  switch (error.path) {
    case "secret":
      return error.code === "LIMIT_EXCEEDED"
        ? "共享密钥不能超过 128 字节。"
        : "Base32 共享密钥无效。";
    case "uri":
      return "otpauth URI 无效。";
    case "account":
      return "账户标签不能为空且不能超过 128 个字符。";
    case "issuer":
      return "服务方不能超过 128 个字符。";
    case "algorithm":
      return "不支持该 OTP 算法。";
    case "digits":
      return "验证码只能为 6 位或 8 位。";
    case "period":
      return "TOTP 周期必须为 1–300 秒的整数。";
    case "counter":
      return "HOTP 计数器必须为无符号 64 位整数。";
    case "code":
      return "验证码位数或格式无效。";
    case "window":
      return "校验窗口超出允许范围。";
    case "crypto":
      return "浏览器 Web Crypto 或安全随机源不可用。";
    default:
      return "无法完成 OTP 操作。";
  }
}

function localizedWarning(warning: string, locale: Locale) {
  if (locale === "en") return warning;
  if (warning.includes("label issuer")) {
    return "标签中的 Issuer 与查询参数不同，已采用查询参数。";
  }
  if (warning.includes("Unsupported parameters")) {
    return `已忽略不支持的参数：${warning.split(": ")[1]?.replace(/\.$/u, "") ?? ""}。`;
  }
  return warning;
}

function isMember<T extends string | number>(
  values: readonly T[],
  value: unknown,
): value is T {
  return values.includes(value as T);
}

function SelectControl({
  label,
  value,
  options,
  onValueChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onValueChange: (value: string) => void;
}) {
  return (
    <label className="inline-flex items-center gap-1.5 text-xs">
      <span>{label}</span>
      <Select value={value} onValueChange={onValueChange}>
        <SelectTrigger aria-label={label} controlSize="sm">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </label>
  );
}

export function OtpWorkbench({ locale }: { locale: Locale }) {
  const copy = copyFor(locale);
  const [mode, setMode] = React.useState<OtpMode>("totp");
  const [algorithm, setAlgorithm] = React.useState<OtpAlgorithm>("SHA-1");
  const [digits, setDigits] = React.useState<OtpDigits>(6);
  const [period, setPeriod] = React.useState(30);
  const [counter, setCounter] = React.useState("0");
  const [windowSize, setWindowSize] = React.useState(1);
  const [issuer, setIssuer] = React.useState("");
  const [account, setAccount] = React.useState("");
  const [secret, setSecret] = React.useState("");
  const [source, setSource] = React.useState("");
  const [secretVisible, setSecretVisible] = React.useState(false);
  const [now, setNow] = React.useState(() => Date.now());
  const [generation, setGeneration] =
    React.useState<OtpGenerationResult | null>(null);
  const [verificationCode, setVerificationCode] = React.useState("");
  const [verification, setVerification] =
    React.useState<OtpVerificationResult | null>(null);
  const [warnings, setWarnings] = React.useState<string[]>([]);
  const [error, setError] = React.useState<string | null>(null);
  const [generationError, setGenerationError] = React.useState<string | null>(
    null,
  );
  const [qr, setQr] = React.useState<{
    url: string;
    svg: string;
  } | null>(null);

  const config = React.useMemo<OtpConfig>(
    () => ({
      mode,
      secret,
      algorithm,
      digits,
      issuer,
      account,
      period,
      counter,
    }),
    [account, algorithm, counter, digits, issuer, mode, period, secret],
  );
  const settings = React.useMemo<SafeSettings>(
    () => ({ mode, algorithm, digits, period, window: windowSize }),
    [algorithm, digits, mode, period, windowSize],
  );

  const applySettings = React.useCallback((value: unknown) => {
    if (!value || typeof value !== "object") return false;
    const next = value as Partial<SafeSettings>;
    if (
      !isMember(modes, next.mode) ||
      !isMember(algorithms, next.algorithm) ||
      !isMember(digitOptions, next.digits) ||
      typeof next.period !== "number" ||
      !Number.isInteger(next.period) ||
      next.period < 1 ||
      next.period > 300 ||
      typeof next.window !== "number" ||
      !Number.isInteger(next.window) ||
      next.window < 0 ||
      next.window > (next.mode === "totp" ? 2 : 10)
    ) {
      return false;
    }
    setMode(next.mode);
    setAlgorithm(next.algorithm);
    setDigits(next.digits);
    setPeriod(next.period);
    setWindowSize(next.window);
    setVerification(null);
    setError(null);
    return true;
  }, []);

  useToolPresetAdapter({
    kind: "otp-workbench",
    version: 1,
    capture: () => settings,
    apply: applySettings,
  });
  useToolTextOutput(generation?.code ?? "");

  React.useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1_000);
    return () => window.clearInterval(timer);
  }, []);

  React.useEffect(() => {
    let active = true;
    if (!secret.trim()) {
      setGeneration(null);
      setGenerationError(null);
      return;
    }
    void generateOtp(config, now).then((next) => {
      if (!active) return;
      if (next.ok) {
        setGeneration(next.value);
        setGenerationError(null);
      } else {
        setGeneration(null);
        setGenerationError(localizedError(next.error, locale));
      }
    });
    return () => {
      active = false;
    };
  }, [config, locale, now]);

  React.useEffect(() => {
    setVerification(null);
    setError(null);
    setQr((current) => {
      if (current) URL.revokeObjectURL(current.url);
      return null;
    });
  }, [config]);

  React.useEffect(
    () => () => {
      if (qr) URL.revokeObjectURL(qr.url);
    },
    [qr],
  );

  function importSource() {
    if (source.trim().toLowerCase().startsWith("otpauth://")) {
      const parsed = parseOtpAuthUri(source);
      if (!parsed.ok) {
        setError(localizedError(parsed.error, locale));
        return;
      }
      const next = parsed.value.config;
      setMode(next.mode);
      setSecret(next.secret);
      setAlgorithm(next.algorithm);
      setDigits(next.digits);
      setIssuer(next.issuer);
      setAccount(next.account);
      setPeriod(next.period);
      setCounter(next.counter);
      setWindowSize(next.mode === "totp" ? 1 : 0);
      setWarnings(parsed.value.warnings);
      setError(null);
      return;
    }
    const decoded = decodeBase32(source);
    if (!decoded.ok) {
      setError(localizedError(decoded.error, locale));
      return;
    }
    setSecret(encodeBase32(decoded.value));
    setWarnings([]);
    setError(null);
  }

  function createSecret() {
    const next = generateOtpSecret(algorithm);
    if (!next.ok) {
      setError(localizedError(next.error, locale));
      return;
    }
    setSecret(next.value);
    setSource(next.value);
    setWarnings([]);
    setError(null);
  }

  async function verify() {
    const next = await verifyOtp(
      config,
      verificationCode.trim(),
      windowSize,
      Date.now(),
    );
    if (!next.ok) {
      setVerification(null);
      setError(localizedError(next.error, locale));
      return;
    }
    setVerification(next.value);
    setError(null);
  }

  function currentUri() {
    const next = buildOtpAuthUri(config);
    if (!next.ok) {
      setError(localizedError(next.error, locale));
      return null;
    }
    setError(null);
    return next.value;
  }

  async function showQr() {
    const uri = currentUri();
    if (!uri) return;
    try {
      const svg = await QRCode.toString(uri, {
        type: "svg",
        errorCorrectionLevel: "M",
        margin: 4,
      });
      const url = URL.createObjectURL(
        new Blob([svg], { type: "image/svg+xml;charset=utf-8" }),
      );
      setQr((current) => {
        if (current) URL.revokeObjectURL(current.url);
        return { url, svg };
      });
    } catch {
      setError(
        locale === "zh"
          ? "无法生成二维码。"
          : "Could not generate the QR code.",
      );
    }
  }

  function hideQr() {
    setQr((current) => {
      if (current) URL.revokeObjectURL(current.url);
      return null;
    });
  }

  function downloadQr() {
    if (!qr) return;
    const anchor = document.createElement("a");
    anchor.href = qr.url;
    anchor.download = "otp-setup.svg";
    anchor.click();
  }

  const remaining = generation?.validUntil
    ? Math.max(0, Math.ceil((generation.validUntil - now) / 1_000))
    : null;

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col">
      <div className="bg-muted/35 flex flex-wrap items-center gap-2 border-b px-3 py-2">
        <SelectControl
          label={copy.mode}
          value={mode}
          onValueChange={(value) => {
            const next = value as OtpMode;
            setMode(next);
            setWindowSize(next === "totp" ? 1 : 0);
          }}
          options={modes.map((value) => ({ value, label: copy.modes[value] }))}
        />
        <SelectControl
          label={copy.algorithm}
          value={algorithm}
          onValueChange={(value) => setAlgorithm(value as OtpAlgorithm)}
          options={algorithms.map((value) => ({ value, label: value }))}
        />
        <SelectControl
          label={copy.digits}
          value={String(digits)}
          onValueChange={(value) => setDigits(Number(value) as OtpDigits)}
          options={digitOptions.map((value) => ({
            value: String(value),
            label: String(value),
          }))}
        />
        {mode === "totp" ? (
          <label className="inline-flex items-center gap-1.5 text-xs">
            <span>{copy.period}</span>
            <Input
              aria-label={copy.period}
              controlSize="sm"
              className="w-20"
              type="number"
              min={1}
              max={300}
              value={period}
              onChange={(event) => setPeriod(Number(event.target.value))}
            />
          </label>
        ) : (
          <label className="inline-flex items-center gap-1.5 text-xs">
            <span>{copy.counter}</span>
            <Input
              aria-label={copy.counter}
              controlSize="sm"
              className="w-40 font-mono"
              inputMode="numeric"
              value={counter}
              onChange={(event) => setCounter(event.target.value)}
            />
          </label>
        )}
        <label className="inline-flex items-center gap-1.5 text-xs">
          <span>{copy.window}</span>
          <Input
            aria-label={copy.window}
            controlSize="sm"
            className="w-16"
            type="number"
            min={0}
            max={mode === "totp" ? 2 : 10}
            value={windowSize}
            onChange={(event) => setWindowSize(Number(event.target.value))}
          />
        </label>
      </div>

      <p className="text-muted-foreground flex items-center gap-2 border-b px-3 py-2 text-xs">
        <ShieldCheck className="text-primary size-3.5 shrink-0" />
        {copy.localNotice}
      </p>
      {algorithm === "SHA-1" ? (
        <p className="border-b px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
          {copy.sha1Notice}
        </p>
      ) : null}
      {(error ?? generationError) ? (
        <p
          role="alert"
          className="border-b px-3 py-2 text-xs text-red-600 dark:text-red-400"
        >
          {error ?? generationError}
        </p>
      ) : null}
      {warnings.map((warning) => (
        <p
          key={warning}
          className="border-b px-3 py-2 text-xs text-amber-700 dark:text-amber-300"
        >
          {localizedWarning(warning, locale)}
        </p>
      ))}

      <div className="grid flex-1 lg:grid-cols-2">
        <section className="space-y-3 border-b p-3 lg:border-r lg:border-b-0">
          <label className="block text-xs font-semibold" htmlFor="otp-import">
            {copy.import}
          </label>
          <Textarea
            id="otp-import"
            aria-label={copy.import}
            className="bg-muted/20 min-h-24 resize-y font-mono text-xs"
            value={source}
            spellCheck={false}
            placeholder={copy.importPlaceholder}
            onChange={(event) => setSource(event.target.value)}
          />
          <Button size="sm" variant="outline" onClick={importSource}>
            {copy.importAction}
          </Button>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs">
              <span className="mb-1 block font-medium">{copy.issuer}</span>
              <Input
                aria-label={copy.issuer}
                value={issuer}
                maxLength={128}
                placeholder={copy.issuerPlaceholder}
                onChange={(event) => setIssuer(event.target.value)}
              />
            </label>
            <label className="text-xs">
              <span className="mb-1 block font-medium">{copy.account}</span>
              <Input
                aria-label={copy.account}
                value={account}
                maxLength={128}
                placeholder={copy.accountPlaceholder}
                onChange={(event) => setAccount(event.target.value)}
              />
            </label>
          </div>

          <label className="block text-xs" htmlFor="otp-secret">
            <span className="mb-1 flex items-center gap-1 font-medium">
              <KeyRound className="size-3.5" /> {copy.secret}
            </span>
          </label>
          <div className="flex gap-2">
            <Input
              id="otp-secret"
              aria-label={copy.secret}
              className="font-mono"
              type={secretVisible ? "text" : "password"}
              value={secret}
              autoComplete="off"
              spellCheck={false}
              placeholder={copy.secretPlaceholder}
              onChange={(event) => setSecret(event.target.value)}
            />
            <Button
              size="icon"
              variant="outline"
              aria-label={secretVisible ? copy.hideSecret : copy.showSecret}
              onClick={() => setSecretVisible((value) => !value)}
            >
              {secretVisible ? <EyeOff /> : <Eye />}
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={createSecret}>
              <RefreshCw /> {copy.generateSecret}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={!secret}
              onClick={() => void copyText(secret, locale)}
            >
              <Clipboard /> {copy.copySecret}
            </Button>
          </div>
        </section>

        <section className="space-y-4 p-3">
          <div className="rounded-md border p-4">
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs font-semibold">{copy.currentCode}</p>
              <Button
                size="sm"
                variant="ghost"
                disabled={!generation}
                onClick={() => void copyText(generation?.code ?? "", locale)}
              >
                <Clipboard /> {copy.copyCode}
              </Button>
            </div>
            <output
              aria-label={copy.currentCode}
              className="mt-3 block font-mono text-4xl font-semibold tracking-[0.22em]"
            >
              {generation?.code ?? "—"}
            </output>
            <p className="text-muted-foreground mt-2 text-xs">
              {generation
                ? mode === "totp"
                  ? `${copy.remaining}: ${remaining}`
                  : `${copy.counter}: ${generation.counter}`
                : copy.waiting}
            </p>
          </div>

          <div className="rounded-md border p-4">
            <label className="text-xs font-semibold" htmlFor="otp-verify">
              {copy.verifyCode}
            </label>
            <div className="mt-2 flex gap-2">
              <Input
                id="otp-verify"
                aria-label={copy.verifyCode}
                className="font-mono"
                inputMode="numeric"
                maxLength={digits}
                value={verificationCode}
                placeholder={copy.verifyPlaceholder}
                onChange={(event) => {
                  setVerificationCode(event.target.value);
                  setVerification(null);
                }}
              />
              <Button onClick={() => void verify()}>{copy.verify}</Button>
            </div>
            {verification ? (
              <div
                role="status"
                className={`mt-3 flex items-center gap-2 text-xs ${
                  verification.matches
                    ? "text-green-700 dark:text-green-300"
                    : "text-red-600 dark:text-red-400"
                }`}
              >
                {verification.matches ? <CheckCircle2 /> : <XCircle />}
                <span>
                  {verification.matches ? copy.matched : copy.mismatched}
                  {verification.matchedCounter
                    ? ` · ${copy.matchedCounter}: ${verification.matchedCounter}`
                    : ""}
                </span>
              </div>
            ) : null}
            {mode === "hotp" &&
            verification?.matches &&
            verification.matchedCounter &&
            verification.matchedCounter !== "18446744073709551615" ? (
              <Button
                className="mt-3"
                size="sm"
                variant="outline"
                onClick={() => {
                  setCounter(
                    (BigInt(verification.matchedCounter!) + 1n).toString(),
                  );
                  setVerification(null);
                }}
              >
                {copy.advance}
              </Button>
            ) : null}
          </div>

          <div className="rounded-md border p-4">
            <p className="text-xs font-semibold">{copy.uri}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  const uri = currentUri();
                  if (uri) void copyText(uri, locale);
                }}
              >
                <Clipboard /> {copy.copyUri}
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={qr ? hideQr : () => void showQr()}
              >
                <QrCode /> {qr ? copy.hideQr : copy.showQr}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                disabled={!qr}
                onClick={downloadQr}
              >
                <Download /> {copy.downloadQr}
              </Button>
            </div>
            {qr ? (
              <div className="mt-4">
                <p className="mb-3 text-xs text-amber-700 dark:text-amber-300">
                  {copy.qrWarning}
                </p>
                <img
                  src={qr.url}
                  alt={copy.qrAlt}
                  className="mx-auto size-64 max-w-full rounded-md bg-white p-2"
                />
              </div>
            ) : null}
          </div>
        </section>
      </div>
    </div>
  );
}
