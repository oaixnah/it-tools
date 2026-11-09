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
import type {
  PasswordAttackScenario,
  PasswordPatternKind,
  PasswordStrengthRequest,
  PasswordStrengthResult,
  PasswordStrengthScore,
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

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    input: zh ? "要分析的密码" : "Password to analyze",
    placeholder: zh
      ? "输入或从安全生成器传递密码"
      : "Enter or send a password from the secure generator",
    show: zh ? "显示密码" : "Show password",
    hide: zh ? "隐藏密码" : "Hide password",
    clear: zh ? "清空密码" : "Clear password",
    localNotice: zh
      ? "密码仅发送到此浏览器内的专用 Worker；不会上传，也不会写入执行历史。"
      : "The password is sent only to a dedicated worker in this browser. It is never uploaded or written to execution history.",
    onDemandNotice: zh
      ? "分析模型会在首次在线使用时下载，并保存在浏览器中供后续离线使用。"
      : "The analysis model downloads on first online use and is then cached for offline use.",
    empty: zh
      ? "输入密码后将自动显示本地分析结果。"
      : "Enter a password to see the local analysis update automatically.",
    analyzing: zh ? "正在本地分析…" : "Analyzing locally…",
    score: zh ? "强度评分" : "Strength score",
    scoreLabels: (zh
      ? ["极弱", "很弱", "一般", "较强", "很强"]
      : ["Very weak", "Weak", "Fair", "Strong", "Very strong"]) as Record<
      PasswordStrengthScore,
      string
    >,
    guesses: zh ? "估算猜测次数" : "Estimated guesses",
    entropy: zh ? "估算猜测熵" : "Estimated guess entropy",
    bits: zh ? "比特" : "bits",
    attackTitle: zh ? "攻击场景估算" : "Attack scenario estimates",
    attackDescription: zh
      ? "时间取决于服务限速、密码存储方式和攻击硬件，仅用于相对比较。"
      : "Times depend on rate limits, password storage, and attacker hardware; use them only for relative comparison.",
    scenarios: {
      "online-throttled": zh ? "限速在线攻击" : "Throttled online attack",
      "online-unthrottled": zh ? "不限速在线攻击" : "Unthrottled online attack",
      "offline-slow": zh ? "慢 Hash 离线攻击" : "Slow-hash offline attack",
      "offline-fast": zh ? "快 Hash 离线攻击" : "Fast-hash offline attack",
    } satisfies Record<PasswordAttackScenario, string>,
    patternsTitle: zh ? "识别到的模式" : "Detected patterns",
    noPatterns: zh
      ? "未识别到明显的可猜测模式。"
      : "No obvious guessable patterns were detected.",
    patterns: {
      dictionary: zh ? "词典或常见密码" : "Dictionary or common password",
      spatial: zh ? "键盘路径" : "Keyboard pattern",
      repeat: zh ? "重复内容" : "Repeated content",
      sequence: zh ? "字符序列" : "Character sequence",
      "word-sequence": zh ? "单词序列" : "Word sequence",
      regex: zh ? "年份等固定模式" : "Year or fixed pattern",
      date: zh ? "日期" : "Date",
      bruteforce: zh ? "暴力猜测片段" : "Brute-force segment",
      separator: zh ? "分隔符" : "Separator",
      other: zh ? "其他模式" : "Other pattern",
    } satisfies Record<PasswordPatternKind, string>,
    feedbackTitle: zh ? "改进建议" : "Improvement guidance",
    noFeedback: zh
      ? "没有额外建议；仍应为每个账户使用唯一密码并启用多因素认证。"
      : "No additional guidance. Still use a unique password for every account and enable multi-factor authentication.",
    warnings: {
      straightRow: zh
        ? "连续键盘行很容易被猜到。"
        : "Straight keyboard rows are easy to guess.",
      keyPattern: zh
        ? "短键盘路径很容易被猜到。"
        : "Short keyboard patterns are easy to guess.",
      simpleRepeat: zh
        ? "重复字符很容易被猜到。"
        : "Repeated characters are easy to guess.",
      extendedRepeat: zh
        ? "重复的字符组合很容易被猜到。"
        : "Repeated character groups are easy to guess.",
      sequences: zh
        ? "常见字符序列很容易被猜到。"
        : "Common character sequences are easy to guess.",
      recentYears: zh
        ? "最近年份很容易被猜到。"
        : "Recent years are easy to guess.",
      dates: zh ? "日期很容易被猜到。" : "Dates are easy to guess.",
      topTen: zh
        ? "这是最常用的密码之一。"
        : "This is one of the most used passwords.",
      topHundred: zh
        ? "这是频繁使用的密码。"
        : "This is a frequently used password.",
      common: zh ? "这是常用密码。" : "This is a commonly used password.",
      similarToCommon: zh
        ? "它与常用密码非常相似。"
        : "This is similar to a common password.",
      wordByItself: zh
        ? "单个词很容易被猜到。"
        : "Single words are easy to guess.",
      namesByThemselves: zh
        ? "单独使用姓名很容易被猜到。"
        : "Names used alone are easy to guess.",
      commonNames: zh
        ? "常见姓名很容易被猜到。"
        : "Common names are easy to guess.",
      userInputs: zh
        ? "不要使用个人或页面相关信息。"
        : "Avoid personal or page-related information.",
      pwned: zh
        ? "该模型报告密码可能已泄露。"
        : "The model reports that this password may be exposed.",
    } as Record<string, string>,
    suggestions: {
      l33t: zh
        ? "避免可预测的字母替换。"
        : "Avoid predictable letter substitutions.",
      reverseWords: zh
        ? "避免反向拼写常见词。"
        : "Avoid reversed common words.",
      allUppercase: zh
        ? "全大写不会显著增加强度。"
        : "All-uppercase text adds little strength.",
      capitalization: zh
        ? "避免只将首字母大写。"
        : "Avoid capitalizing only the first letter.",
      dates: zh
        ? "避免与你相关的日期和年份。"
        : "Avoid dates and years associated with you.",
      recentYears: zh ? "避免最近年份。" : "Avoid recent years.",
      associatedYears: zh
        ? "避免与你相关的年份。"
        : "Avoid years associated with you.",
      sequences: zh
        ? "避免常见字符序列。"
        : "Avoid common character sequences.",
      repeated: zh
        ? "避免重复单词或字符。"
        : "Avoid repeated words and characters.",
      longerKeyboardPattern: zh
        ? "不要依赖简单键盘路径。"
        : "Do not rely on simple keyboard paths.",
      anotherWord: zh ? "增加不常见的单词。" : "Add more uncommon words.",
      useWords: zh
        ? "使用多个不构成常见短语的词。"
        : "Use multiple words that do not form a common phrase.",
      noNeed: zh
        ? "长度比强制混用符号、数字和大写字母更重要。"
        : "Length matters more than forcing symbols, numbers, and uppercase letters.",
      pwned: zh
        ? "如果在其他位置使用过，请立即更换。"
        : "Change it anywhere else it has been used.",
    } as Record<string, string>,
    report: zh ? "脱敏分析报告" : "Sanitized analysis report",
    copy: zh ? "复制报告" : "Copy report",
    download: zh ? "下载报告" : "Download report",
    estimateNotice: zh
      ? "评分和破解时间是基于猜测模型的估算，不代表安全保证；本工具不执行泄露数据库查询。"
      : "Scores and crack times are model estimates, not security guarantees. This tool does not query breach databases.",
  };
}

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  if (error.code === "LIMIT_EXCEEDED")
    return `密码不能超过 ${passwordStrengthMaximumLength} 个字符。`;
  if (error.code === "CANCELLED") return "分析已取消。";
  return "本地密码模型无法完成分析。";
}

function formatNumber(value: number, locale: Locale) {
  if (!Number.isFinite(value)) return locale === "zh" ? "无限" : "Infinite";
  return new Intl.NumberFormat(locale === "zh" ? "zh-CN" : "en", {
    notation: "compact",
    maximumFractionDigits: 2,
  }).format(value);
}

function formatDuration(seconds: number, locale: Locale) {
  const zh = locale === "zh";
  if (!Number.isFinite(seconds) || seconds >= 100 * 365.25 * 86_400)
    return zh ? "数百年以上" : "centuries";
  if (seconds < 1) return zh ? "不到 1 秒" : "less than a second";
  const units = [
    [365.25 * 86_400, zh ? "年" : "year"],
    [30.44 * 86_400, zh ? "个月" : "month"],
    [86_400, zh ? "天" : "day"],
    [3_600, zh ? "小时" : "hour"],
    [60, zh ? "分钟" : "minute"],
    [1, zh ? "秒" : "second"],
  ] as const;
  const [size, label] = units.find(([size]) => seconds >= size)!;
  const amount = Math.max(1, Math.round(seconds / size));
  if (zh) return `${amount} ${label}`;
  return `${amount} ${label}${amount === 1 ? "" : "s"}`;
}

function feedbackLines(result: PasswordStrengthResult, locale: Locale) {
  const copy = copyFor(locale);
  return [
    ...(result.warningKey
      ? [copy.warnings[result.warningKey] ?? result.warningKey]
      : []),
    ...result.suggestionKeys.map((key) => copy.suggestions[key] ?? key),
  ];
}

function buildReport(result: PasswordStrengthResult, locale: Locale) {
  const copy = copyFor(locale);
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
  const copy = copyFor(locale);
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
