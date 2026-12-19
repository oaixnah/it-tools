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
import { feedbackFormCopyFor } from "@/lib/i18n/ui-copy/feedback-form";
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

export function FeedbackForm({
  locale,
  configuration,
  appRevision,
}: {
  locale: Locale;
  configuration: FeedbackPublicConfig;
  appRevision: string;
}) {
  const copy = feedbackFormCopyFor(locale, configuration.reason);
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
