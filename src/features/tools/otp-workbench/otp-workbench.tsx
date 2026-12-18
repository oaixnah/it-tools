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
import { formatLocalizedCopy } from "@/lib/i18n/copy";
import {
  otpWorkbenchCopyFor,
  otpWorkbenchErrorCopyFor,
  otpWorkbenchWarningCopyFor,
} from "@/lib/i18n/tool-copy/otp-workbench";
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
import { downloadHref } from "../download-shared";
import { copyText } from "../text/text-tool-shared";
import { ToolErrorAlert } from "../tool-feedback-shared";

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

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  const errors = otpWorkbenchErrorCopyFor(locale);
  switch (error.path) {
    case "secret":
      return error.code === "LIMIT_EXCEEDED"
        ? errors.secretLimit
        : errors.secretInvalid;
    case "uri":
      return errors.uri;
    case "account":
      return errors.account;
    case "issuer":
      return errors.issuer;
    case "algorithm":
      return errors.algorithm;
    case "digits":
      return errors.digits;
    case "period":
      return errors.period;
    case "counter":
      return errors.counter;
    case "code":
      return errors.code;
    case "window":
      return errors.window;
    case "crypto":
      return errors.crypto;
    default:
      return errors.fallback;
  }
}

function localizedWarning(warning: string, locale: Locale) {
  if (locale === "en") return warning;
  const warnings = otpWorkbenchWarningCopyFor(locale);
  if (warning.includes("label issuer")) {
    return warnings.issuerMismatch;
  }
  if (warning.includes("Unsupported parameters")) {
    const parameters = warning.split(": ")[1]?.replace(/\.$/u, "") ?? "";
    return formatLocalizedCopy(warnings.unsupportedParameters, { parameters });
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
  const copy = otpWorkbenchCopyFor(locale);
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
      setError(copy.qrGenerationFailed);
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
    downloadHref(qr.url, "otp-setup.svg");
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
        <ToolErrorAlert variant="inline">
          {error ?? generationError}
        </ToolErrorAlert>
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
