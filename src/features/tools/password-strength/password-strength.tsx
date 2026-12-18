"use client";

import {
  Clipboard,
  Download,
  Eraser,
  Eye,
  EyeOff,
  LoaderCircle,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";
import * as React from "react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  WorkspaceInput,
  WorkspaceTextarea,
} from "@/features/tools/workspace-fields";
import type { Locale } from "@/lib/i18n/config";
import { formatLocalizedCopy } from "@/lib/i18n/copy";
import {
  passwordStrengthCopyFor,
  passwordStrengthErrorCopyFor,
  passwordStrengthFormatCopyFor,
} from "@/lib/i18n/tool-copy/password-strength";
import type {
  PasswordAttackScenario,
  PasswordStrengthRequest,
  PasswordStrengthResult,
} from "@/lib/tools/password-strength/types";
import { passwordStrengthMaximumLength } from "@/lib/tools/password-strength/types";
import type { ToolError, ToolExecutor } from "@/lib/tools/types";
import { copyText, downloadText } from "../text/text-tool-shared";
import { passwordStrengthWorkerExecutor } from "./worker-executor";
import { ToolErrorAlert } from "../tool-feedback-shared";

export const passwordStrengthDebounceMs = 250;

const scenarios: PasswordAttackScenario[] = [
  "online-throttled",
  "online-unthrottled",
  "offline-slow",
  "offline-fast",
];

const scoreClasses = [
  "bg-red-500",
  "bg-orange-500",
  "bg-amber-500",
  "bg-lime-600",
  "bg-emerald-600",
] as const;

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  const errors = passwordStrengthErrorCopyFor(locale);
  if (error.code === "LIMIT_EXCEEDED")
    return formatLocalizedCopy(errors.limitExceeded, {
      maximum: passwordStrengthMaximumLength,
    });
  if (error.code === "CANCELLED") return errors.cancelled;
  return errors.fallback;
}

function formatNumber(value: number, locale: Locale) {
  if (!Number.isFinite(value))
    return passwordStrengthFormatCopyFor(locale).infinite;
  return new Intl.NumberFormat(locale === "zh" ? "zh-CN" : "en", {
    notation: "compact",
    maximumFractionDigits: 2,
  }).format(value);
}

function formatDuration(seconds: number, locale: Locale) {
  const zh = locale === "zh";
  const format = passwordStrengthFormatCopyFor(locale);
  if (!Number.isFinite(seconds) || seconds >= 100 * 365.25 * 86_400)
    return format.centuries;
  if (seconds < 1) return format.lessThanSecond;
  const units = [
    [365.25 * 86_400, format.durationUnits.year],
    [30.44 * 86_400, format.durationUnits.month],
    [86_400, format.durationUnits.day],
    [3_600, format.durationUnits.hour],
    [60, format.durationUnits.minute],
    [1, format.durationUnits.second],
  ] as const;
  const [size, label] = units.find(([size]) => seconds >= size)!;
  const amount = Math.max(1, Math.round(seconds / size));
  if (zh) return `${amount} ${label}`;
  return `${amount} ${label}${amount === 1 ? "" : "s"}`;
}

function feedbackLines(result: PasswordStrengthResult, locale: Locale) {
  const copy = passwordStrengthCopyFor(locale);
  return [
    ...(result.warningKey
      ? [copy.warnings[result.warningKey] ?? result.warningKey]
      : []),
    ...result.suggestionKeys.map((key) => copy.suggestions[key] ?? key),
  ];
}

function buildReport(result: PasswordStrengthResult, locale: Locale) {
  const copy = passwordStrengthCopyFor(locale);
  const lines = [
    copy.report,
    `${copy.score}: ${result.score}/4 (${copy.scoreLabels[result.score]})`,
    `${copy.guesses}: ${formatNumber(result.guesses, locale)}`,
    `${copy.entropy}: ${result.entropyBits.toFixed(1)} ${copy.bits}`,
    "",
    copy.attackTitle,
    ...scenarios.map(
      (scenario) =>
        `- ${copy.scenarios[scenario]}: ${formatDuration(result.crackTimesSeconds[scenario], locale)}`,
    ),
    "",
    copy.patternsTitle,
    ...(result.patterns.length
      ? result.patterns.map(
          ({ kind, count }) => `- ${copy.patterns[kind]} × ${count}`,
        )
      : [`- ${copy.noPatterns}`]),
    "",
    copy.feedbackTitle,
    ...(feedbackLines(result, locale).length
      ? feedbackLines(result, locale).map((line) => `- ${line}`)
      : [`- ${copy.noFeedback}`]),
    "",
    copy.estimateNotice,
  ];
  return lines.join("\n");
}

export function PasswordStrengthAnalyzer({
  locale,
  executor = passwordStrengthWorkerExecutor,
}: {
  locale: Locale;
  executor?: ToolExecutor<PasswordStrengthRequest, PasswordStrengthResult>;
}) {
  const copy = passwordStrengthCopyFor(locale);
  const [password, setPassword] = React.useState("");
  const [visible, setVisible] = React.useState(false);
  const [result, setResult] = React.useState<PasswordStrengthResult | null>(
    null,
  );
  const [error, setError] = React.useState<string | null>(null);
  const [processing, setProcessing] = React.useState(false);

  React.useEffect(() => {
    setResult(null);
    setError(null);
    setProcessing(false);
    if (!password) return;
    if (password.length > passwordStrengthMaximumLength) {
      setError(
        localizedError(
          {
            code: "LIMIT_EXCEEDED",
            message: `Password input is limited to ${passwordStrengthMaximumLength} characters.`,
            path: "password",
          },
          locale,
        ),
      );
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setProcessing(true);
      void executor
        .execute({ password }, { signal: controller.signal })
        .then((next) => {
          if (controller.signal.aborted) return;
          setProcessing(false);
          if (next.ok) {
            setResult(next.value);
            setError(null);
          } else if (next.error.code !== "CANCELLED") {
            setResult(null);
            setError(localizedError(next.error, locale));
          }
        });
    }, passwordStrengthDebounceMs);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [executor, locale, password]);

  const report = React.useMemo(
    () => (result ? buildReport(result, locale) : ""),
    [locale, result],
  );
  const guidance = result ? feedbackLines(result, locale) : [];

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col gap-3 p-3 sm:p-4">
      <Card>
        <CardHeader className="gap-1 pb-3">
          <CardTitle className="text-sm">{copy.input}</CardTitle>
          <CardDescription className="flex items-start gap-1.5 text-xs">
            <ShieldCheck className="mt-0.5 size-3.5 shrink-0" />
            <span>
              {copy.localNotice} {copy.onDemandNotice}
            </span>
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-2">
            <WorkspaceInput
              aria-label={copy.input}
              type={visible ? "text" : "password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder={copy.placeholder}
              autoComplete="new-password"
              autoCapitalize="none"
              spellCheck={false}
              className="font-mono"
            />
            <Button
              type="button"
              size="icon"
              variant="outline"
              aria-label={visible ? copy.hide : copy.show}
              onClick={() => setVisible((current) => !current)}
            >
              {visible ? <EyeOff /> : <Eye />}
            </Button>
            <Button
              type="button"
              size="icon"
              variant="outline"
              aria-label={copy.clear}
              disabled={!password}
              onClick={() => setPassword("")}
            >
              <Eraser />
            </Button>
          </div>
          <div className="text-muted-foreground mt-1.5 flex justify-between text-[11px]">
            <span>
              {password.length || 0}/{passwordStrengthMaximumLength}
            </span>
            {processing ? (
              <span role="status" className="flex items-center gap-1">
                <LoaderCircle className="size-3 animate-spin" />
                {copy.analyzing}
              </span>
            ) : null}
          </div>
          {error ? (
            <ToolErrorAlert variant="compact" className="mt-2">
              {error}
            </ToolErrorAlert>
          ) : null}
        </CardContent>
      </Card>

      {!password && !result ? (
        <div className="text-muted-foreground flex min-h-40 items-center justify-center rounded-md border border-dashed p-6 text-center text-sm">
          {copy.empty}
        </div>
      ) : null}

      {result ? (
        <>
          <div className="grid gap-3 lg:grid-cols-3">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">{copy.score}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-end justify-between gap-2">
                  <span className="text-2xl font-semibold">
                    {copy.scoreLabels[result.score]}
                  </span>
                  <span className="text-muted-foreground text-sm">
                    {result.score}/4
                  </span>
                </div>
                <div
                  role="meter"
                  aria-label={copy.score}
                  aria-valuemin={0}
                  aria-valuemax={4}
                  aria-valuenow={result.score}
                  className="bg-muted h-2 overflow-hidden rounded-full"
                >
                  <div
                    className={`h-full ${scoreClasses[result.score]}`}
                    style={{ width: `${((result.score + 1) / 5) * 100}%` }}
                  />
                </div>
                <dl className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <dt className="text-muted-foreground">{copy.guesses}</dt>
                    <dd className="font-medium">
                      {formatNumber(result.guesses, locale)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">{copy.entropy}</dt>
                    <dd className="font-medium">
                      {result.entropyBits.toFixed(1)} {copy.bits}
                    </dd>
                  </div>
                </dl>
              </CardContent>
            </Card>

            <Card className="lg:col-span-2">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">{copy.attackTitle}</CardTitle>
                <CardDescription className="text-xs">
                  {copy.attackDescription}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <dl className="grid gap-2 sm:grid-cols-2">
                  {scenarios.map((scenario) => (
                    <div
                      key={scenario}
                      className="bg-muted/45 rounded-md p-2.5"
                    >
                      <dt className="text-muted-foreground text-xs">
                        {copy.scenarios[scenario]}
                      </dt>
                      <dd className="mt-0.5 text-sm font-medium">
                        {formatDuration(
                          result.crackTimesSeconds[scenario],
                          locale,
                        )}
                      </dd>
                    </div>
                  ))}
                </dl>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-3 lg:grid-cols-2">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">{copy.patternsTitle}</CardTitle>
              </CardHeader>
              <CardContent>
                {result.patterns.length ? (
                  <ul className="flex flex-wrap gap-2">
                    {result.patterns.map(({ kind, count }) => (
                      <li
                        key={kind}
                        className="bg-muted rounded-md px-2.5 py-1.5 text-xs"
                      >
                        {copy.patterns[kind]} × {count}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-muted-foreground text-xs">
                    {copy.noPatterns}
                  </p>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">{copy.feedbackTitle}</CardTitle>
              </CardHeader>
              <CardContent>
                {guidance.length ? (
                  <ul className="space-y-1.5 text-xs">
                    {guidance.map((line, index) => (
                      <li
                        key={`${line}-${index}`}
                        className="flex items-start gap-1.5"
                      >
                        <TriangleAlert className="mt-0.5 size-3.5 shrink-0 text-amber-600" />
                        {line}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-muted-foreground text-xs">
                    {copy.noFeedback}
                  </p>
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="flex-row items-center gap-2 pb-2">
              <CardTitle className="mr-auto text-sm">{copy.report}</CardTitle>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => void copyText(report, locale)}
              >
                <Clipboard />
                {copy.copy}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() =>
                  downloadText(report, "password-strength-report.txt")
                }
              >
                <Download />
                {copy.download}
              </Button>
            </CardHeader>
            <CardContent>
              <WorkspaceTextarea
                aria-label={copy.report}
                value={report}
                readOnly
                className="min-h-48 resize-y font-mono text-xs"
                spellCheck={false}
              />
              <p className="text-muted-foreground mt-2 text-xs">
                {copy.estimateNotice}
              </p>
            </CardContent>
          </Card>
        </>
      ) : null}
    </div>
  );
}
