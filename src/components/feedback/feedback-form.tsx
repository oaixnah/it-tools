"use client";

import Script from "next/script";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type {
  FeedbackApiResponse,
  FeedbackCategory,
} from "@/lib/feedback/types";
import type { FeedbackPublicConfig } from "@/lib/feedback/server";
import type { Locale } from "@/lib/i18n/config";
import { isToolSlug } from "@/lib/tools/registry";

interface TurnstileApi {
  render: (
    element: HTMLElement,
    options: {
      sitekey: string;
      action: string;
      callback: (token: string) => void;
      "expired-callback": () => void;
      "error-callback": () => void;
    },
  ) => string;
  reset: (widgetId: string) => void;
  remove: (widgetId: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

function copyFor(locale: Locale, reason: FeedbackPublicConfig["reason"]) {
  const zh = locale === "zh";
  return {
    title: zh ? "提交反馈" : "Send feedback",
    description: zh
      ? "请勿填写密码、令牌或工具输入内容。反馈不会读取剪贴板、草稿或历史。"
      : "Do not include passwords, tokens, or tool input. Feedback never reads your clipboard, drafts, or history.",
    unavailable:
      reason === "provider-unavailable-in-region"
        ? zh
          ? "中国大陆区反馈尚未接入国内供应商，且不会转发到非大陆区域。帮助内容仍可正常阅读。"
          : "Feedback is not yet connected to mainland China providers and is never forwarded to the global region. Help content remains available."
        : zh
          ? "反馈目前暂不可用。帮助内容仍可正常阅读。"
          : "Feedback is temporarily unavailable. Help content remains available.",
    category: zh ? "问题类型" : "Category",
    categories: {
      bug: zh ? "问题或故障" : "Bug or issue",
      idea: zh ? "功能建议" : "Feature idea",
      content: zh ? "内容问题" : "Content issue",
      privacy: zh ? "隐私问题" : "Privacy concern",
      other: zh ? "其他" : "Other",
    } satisfies Record<FeedbackCategory, string>,
    message: zh ? "反馈内容" : "Feedback",
    messageHint: zh ? "20–4000 字" : "20–4000 characters",
    email: zh ? "联系邮箱（可选）" : "Contact email (optional)",
    consent: zh
      ? "我授权维护者通过此邮箱联系我"
      : "I authorize the maintainers to contact me at this address",
    provider: zh
      ? "提交后，反馈正文和可选邮箱将通过 Resend 发给维护邮箱；Cloudflare Turnstile 处理验证信息；Upstash 仅保存匿名限流计数。"
      : "On submission, Resend sends the feedback and optional email to the maintainer mailbox; Cloudflare Turnstile processes verification data; Upstash stores only anonymous rate-limit counters.",
    offline: zh
      ? "离线时无法提交；当前内容会保留到离开本页。"
      : "Submission is unavailable offline; your current text remains until you leave this page.",
    submit: zh ? "提交反馈" : "Send feedback",
    sending: zh ? "提交中…" : "Sending…",
    success: zh ? "反馈已接收，参考编号：" : "Feedback received. Reference: ",
    invalid: zh
      ? "请检查字段并完成验证。"
      : "Check the fields and complete verification.",
    rateLimited: zh
      ? "提交过于频繁，请稍后再试。"
      : "Too many submissions. Please try again later.",
    verification: zh
      ? "验证失败，已生成新的验证，请重试。"
      : "Verification failed. A new challenge is ready; please try again.",
    failed: zh
      ? "暂时无法投递，请稍后重试。"
      : "Delivery is temporarily unavailable. Please try again.",
    offlineError: zh
      ? "当前离线，恢复网络后再提交。"
      : "You are offline. Reconnect before submitting.",
    verificationUnavailable: zh
      ? "验证组件加载失败，请重试。"
      : "Verification could not load. Please retry.",
    retryVerification: zh ? "重试验证" : "Retry verification",
  };
}

export function FeedbackForm({
  locale,
  configuration,
  appRevision,
}: {
  locale: Locale;
  configuration: FeedbackPublicConfig;
  appRevision: string;
}) {
  const copy = copyFor(locale, configuration.reason);
  const enabled = configuration.enabled;
  const siteKey = configuration.siteKey;
  const widgetHost = React.useRef<HTMLDivElement>(null);
  const widgetId = React.useRef<string | null>(null);
  const [category, setCategory] = React.useState<FeedbackCategory>("bug");
  const [message, setMessage] = React.useState("");
  const [contactEmail, setContactEmail] = React.useState("");
  const [contactConsent, setContactConsent] = React.useState(false);
  const [token, setToken] = React.useState("");
  const [isOnline, setIsOnline] = React.useState(true);
  const [submitting, setSubmitting] = React.useState(false);
  const [status, setStatus] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState(false);
  const [verificationError, setVerificationError] = React.useState(false);
  const [scriptAttempt, setScriptAttempt] = React.useState(0);

  React.useEffect(() => {
    const update = () => setIsOnline(navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  const renderWidget = React.useCallback(() => {
    if (
      !enabled ||
      !window.turnstile ||
      !widgetHost.current ||
      widgetId.current
    ) {
      return;
    }
    try {
      widgetId.current = window.turnstile.render(widgetHost.current, {
        sitekey: siteKey,
        action: "feedback",
        callback: setToken,
        "expired-callback": () => setToken(""),
        "error-callback": () => setToken(""),
      });
      setVerificationError(false);
    } catch {
      widgetId.current = null;
      setVerificationError(true);
    }
  }, [enabled, siteKey]);

  React.useEffect(() => {
    renderWidget();
    return () => {
      if (widgetId.current && window.turnstile) {
        window.turnstile.remove(widgetId.current);
        widgetId.current = null;
      }
    };
  }, [renderWidget]);

  function resetVerification() {
    setToken("");
    if (widgetId.current && window.turnstile) {
      window.turnstile.reset(widgetId.current);
    }
  }

  function retryVerification() {
    setToken("");
    setVerificationError(false);
    if (widgetId.current && window.turnstile) {
      window.turnstile.remove(widgetId.current);
      widgetId.current = null;
    }
    setScriptAttempt((current) => current + 1);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSuccess(false);
    if (!isOnline) {
      setStatus(copy.offlineError);
      return;
    }
    if (
      message.trim().length < 20 ||
      message.length > 4000 ||
      !token ||
      (contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) ||
      (contactEmail && !contactConsent)
    ) {
      setStatus(copy.invalid);
      return;
    }

    setSubmitting(true);
    setStatus(null);
    const parameters = new URLSearchParams(window.location.search);
    const tool = parameters.get("tool");
    const requestId = crypto.randomUUID();
    try {
      const response = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          schemaVersion: 1,
          requestId,
          category,
          message: message.trim(),
          ...(contactEmail ? { contactEmail } : {}),
          contactConsent,
          locale,
          pagePath: window.location.pathname,
          ...(tool && isToolSlug(tool) ? { toolSlug: tool } : {}),
          appRevision,
          turnstileToken: token,
        }),
      });
      const result = (await response.json()) as FeedbackApiResponse;
      resetVerification();
      if (response.ok && result.ok) {
        setMessage("");
        setContactEmail("");
        setContactConsent(false);
        setSuccess(true);
        setStatus(`${copy.success}${result.reference}`);
      } else if (!result.ok && result.code === "RATE_LIMITED") {
        setStatus(copy.rateLimited);
      } else if (!result.ok && result.code === "INVALID_REQUEST") {
        setStatus(copy.invalid);
      } else if (!result.ok && result.code === "VERIFICATION_FAILED") {
        setStatus(copy.verification);
      } else {
        setStatus(copy.failed);
      }
    } catch {
      resetVerification();
      setStatus(copy.failed);
    } finally {
      setSubmitting(false);
    }
  }

  if (!enabled) {
    return (
      <section
        className="mt-8 rounded-md border p-4"
        aria-labelledby="feedback-title"
      >
        <h2 id="feedback-title" className="text-sm font-semibold">
          {copy.title}
        </h2>
        <p className="text-muted-foreground mt-3 text-xs leading-5">
          {copy.unavailable}
        </p>
      </section>
    );
  }

  return (
    <section
      className="mt-8 rounded-md border p-4 sm:p-5"
      aria-labelledby="feedback-title"
    >
      <Script
        key={scriptAttempt}
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        strategy="afterInteractive"
        onReady={renderWidget}
        onError={() => setVerificationError(true)}
      />
      <h2 id="feedback-title" className="text-base font-semibold">
        {copy.title}
      </h2>
      <p className="text-muted-foreground mt-2 text-xs leading-5">
        {copy.description}
      </p>
      <form className="mt-5 grid gap-4" onSubmit={handleSubmit} noValidate>
        <div className="grid gap-1.5">
          <label className="text-xs font-medium" htmlFor="feedback-category">
            {copy.category}
          </label>
          <Select
            value={category}
            onValueChange={(value) => setCategory(value as FeedbackCategory)}
          >
            <SelectTrigger id="feedback-category" className="w-full sm:w-64">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(copy.categories).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="grid gap-1.5">
          <div className="flex items-center justify-between gap-3">
            <label className="text-xs font-medium" htmlFor="feedback-message">
              {copy.message}
            </label>
            <span className="text-muted-foreground text-[11px]">
              {message.length}/4000 · {copy.messageHint}
            </span>
          </div>
          <Textarea
            id="feedback-message"
            value={message}
            minLength={20}
            maxLength={4000}
            rows={7}
            required
            onChange={(event) => setMessage(event.target.value)}
          />
        </div>
        <div className="grid gap-1.5">
          <label className="text-xs font-medium" htmlFor="feedback-email">
            {copy.email}
          </label>
          <Input
            id="feedback-email"
            type="email"
            autoComplete="email"
            maxLength={254}
            value={contactEmail}
            onChange={(event) => setContactEmail(event.target.value)}
          />
        </div>
        {contactEmail ? (
          <label className="flex items-start gap-2 text-xs leading-5">
            <Checkbox
              className="mt-0.5"
              checked={contactConsent}
              onCheckedChange={(checked) => setContactConsent(checked === true)}
            />
            <span>{copy.consent}</span>
          </label>
        ) : null}
        <div ref={widgetHost} role="group" aria-label="Cloudflare Turnstile" />
        {verificationError ? (
          <div className="flex flex-wrap items-center gap-2">
            <p role="alert" className="text-destructive text-xs">
              {copy.verificationUnavailable}
            </p>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={retryVerification}
            >
              {copy.retryVerification}
            </Button>
          </div>
        ) : null}
        <p className="text-muted-foreground text-[11px] leading-5">
          {copy.provider}
        </p>
        {!isOnline ? (
          <p className="text-xs text-amber-700 dark:text-amber-300">
            {copy.offline}
          </p>
        ) : null}
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={submitting || !isOnline || !token}>
            {submitting ? copy.sending : copy.submit}
          </Button>
          {status ? (
            <p
              role="status"
              className={
                success ? "text-primary text-xs" : "text-destructive text-xs"
              }
            >
              {status}
            </p>
          ) : null}
        </div>
      </form>
    </section>
  );
}
