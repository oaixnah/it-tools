"use client";

import {
  Braces,
  Copy,
  Download,
  KeyRound,
  LoaderCircle,
  Plus,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import * as React from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  automationApiKeyNameMaximumCharacters,
  createAutomationApiToken,
  type AutomationApiKeyMetadata,
} from "@/lib/automation-api/contracts";
import { copyText } from "@/lib/clipboard";
import type { Locale } from "@/lib/i18n/config";
import { automationApiKeysCopyFor } from "@/lib/i18n/ui-copy/automation-api-keys";

type Fetcher = typeof fetch;

function generateSecret() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  bytes.fill(0);
  return btoa(binary)
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/u, "");
}

function downloadToken(token: string) {
  const url = URL.createObjectURL(
    new Blob([`${token}\n`], { type: "text/plain;charset=utf-8" }),
  );
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "it-tools-automation-api-key.txt";
  anchor.click();
  URL.revokeObjectURL(url);
}

type KeyListResponse =
  | {
      ok: true;
      access: "none" | "write";
      limits: { maximumKeys: number; runsPerHour: number };
      keys: AutomationApiKeyMetadata[];
    }
  | { ok: false; error: string };

export function AutomationApiKeys({
  locale,
  plan,
  recentlyVerified,
  online,
  fetcher = fetch,
}: {
  locale: Locale;
  plan: "free" | "pro" | "team";
  recentlyVerified: boolean;
  online: boolean;
  fetcher?: Fetcher;
}) {
  const text = automationApiKeysCopyFor(locale);
  const [response, setResponse] = React.useState<KeyListResponse | null>(null);
  const [unavailable, setUnavailable] = React.useState(false);
  const [name, setName] = React.useState("");
  const [generatedToken, setGeneratedToken] = React.useState<string | null>(
    null,
  );
  const [busy, setBusy] = React.useState(false);
  const [failed, setFailed] = React.useState(false);

  const load = React.useCallback(async () => {
    try {
      const result = await fetcher("/api/account/api-keys", {
        cache: "no-store",
        headers: { Accept: "application/json" },
      });
      const value = (await result.json()) as KeyListResponse;
      if (!result.ok || !value.ok) {
        setUnavailable(result.status === 503);
        setResponse(value);
        return;
      }
      setUnavailable(false);
      setResponse(value);
    } catch {
      setResponse({ ok: false, error: "UNAVAILABLE" });
      setUnavailable(true);
    }
  }, [fetcher]);

  React.useEffect(() => {
    void load();
  }, [load]);

  async function createKey(event: React.FormEvent) {
    event.preventDefault();
    const normalizedName = name.trim().replace(/\s+/gu, " ");
    if (!normalizedName || !recentlyVerified || !online) return;
    const keyId = crypto.randomUUID();
    const secret = generateSecret();
    const token = createAutomationApiToken(keyId, secret);
    if (!token) return;
    setBusy(true);
    setFailed(false);
    try {
      const result = await fetcher("/api/account/api-keys", {
        method: "POST",
        cache: "no-store",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          schemaVersion: 1,
          requestId: crypto.randomUUID(),
          keyId,
          name: normalizedName,
          secret,
        }),
      });
      if (!result.ok || !(await result.json()).ok) throw new Error();
      setGeneratedToken(token);
      setName("");
      await load();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  async function revokeKey(keyId: string) {
    if (!recentlyVerified || !online || !window.confirm(text.revokeConfirm)) {
      return;
    }
    setBusy(true);
    setFailed(false);
    try {
      const result = await fetcher(`/api/account/api-keys/${keyId}`, {
        method: "DELETE",
        cache: "no-store",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          schemaVersion: 1,
          requestId: crypto.randomUUID(),
        }),
      });
      if (!result.ok || !(await result.json()).ok) throw new Error();
      await load();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  const writeAccess = response?.ok && response.access === "write";
  return (
    <Card className="lg:col-span-2" data-testid="automation-api-keys">
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2 text-base">
          <Braces className="size-4" /> {text.title}
          <Badge variant="secondary">{text.pro}</Badge>
          <Badge variant="outline" className="gap-1">
            <ShieldCheck className="size-3" /> Server · regional
          </Badge>
        </CardTitle>
        <CardDescription>{text.description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {response === null ? (
          <p
            className="text-muted-foreground flex items-center gap-2 text-xs"
            role="status"
          >
            <LoaderCircle className="size-3.5 animate-spin" /> {text.loading}
          </p>
        ) : unavailable ? (
          <p className="text-muted-foreground text-xs">{text.unavailable}</p>
        ) : !response.ok ? (
          <p className="text-destructive text-xs" role="status">
            {text.loadFailed}
          </p>
        ) : (
          <>
            {writeAccess ? (
              <>
                <p className="text-muted-foreground text-xs">
                  {text.limits(
                    response.limits.maximumKeys,
                    response.limits.runsPerHour,
                  )}
                </p>
                <form
                  className="flex flex-col gap-2 sm:flex-row"
                  onSubmit={createKey}
                >
                  <Input
                    aria-label={text.name}
                    placeholder={text.namePlaceholder}
                    maxLength={automationApiKeyNameMaximumCharacters}
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                  />
                  <Button
                    type="submit"
                    disabled={
                      busy ||
                      !online ||
                      !recentlyVerified ||
                      !name.trim() ||
                      response.keys.length >= response.limits.maximumKeys
                    }
                  >
                    <Plus /> {text.create}
                  </Button>
                </form>
              </>
            ) : (
              <div className="space-y-3">
                <p className="text-muted-foreground text-xs leading-5">
                  {plan === "free" ? text.upgrade : text.entitlementUnavailable}
                </p>
                {plan === "free" ? (
                  <Button asChild size="sm" variant="outline">
                    <Link href={`/${locale}/pro` as Route}>
                      {text.learnPro}
                    </Link>
                  </Button>
                ) : null}
              </div>
            )}
            {!recentlyVerified && (writeAccess || response.keys.length > 0) ? (
              <p className="text-destructive text-xs" role="status">
                {text.reauth}
              </p>
            ) : null}
            {generatedToken ? (
              <section className="rounded-md border border-amber-500/40 bg-amber-500/5 p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-semibold">{text.oneTime}</h3>
                  <Badge variant="outline">{text.oneTime}</Badge>
                </div>
                <p className="text-muted-foreground mt-2 text-xs leading-5">
                  {text.oneTimeBody}
                </p>
                <code
                  aria-label={text.tokenLabel}
                  className="bg-muted mt-3 block overflow-x-auto rounded p-3 text-xs"
                >
                  {generatedToken}
                </code>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => void copyText(generatedToken, locale)}
                  >
                    <Copy /> {text.copy}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => downloadToken(generatedToken)}
                  >
                    <Download /> {text.download}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setGeneratedToken(null)}
                  >
                    {text.dismiss}
                  </Button>
                </div>
              </section>
            ) : null}
            <section>
              <h3 className="text-sm font-semibold">{text.active}</h3>
              {response.keys.length === 0 ? (
                <p className="text-muted-foreground mt-2 text-xs">
                  {text.empty}
                </p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {response.keys.map((key) => (
                    <li
                      key={key.id}
                      className="flex flex-col gap-3 rounded-md border p-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 text-xs">
                        <div className="flex items-center gap-2">
                          <KeyRound className="size-3.5" />
                          <strong>{key.name}</strong>
                          <code className="text-muted-foreground">
                            {key.displayPrefix}
                          </code>
                        </div>
                        <div className="text-muted-foreground mt-2 flex flex-wrap gap-x-4 gap-y-1">
                          <span>
                            {text.lastUsed}:{" "}
                            {key.lastUsedAt === null
                              ? text.never
                              : new Intl.DateTimeFormat(locale, {
                                  dateStyle: "medium",
                                  timeStyle: "short",
                                }).format(key.lastUsedAt)}
                          </span>
                          <span>
                            {text.expires}:{" "}
                            {new Intl.DateTimeFormat(locale, {
                              dateStyle: "medium",
                            }).format(key.expiresAt)}
                          </span>
                        </div>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        disabled={busy || !online || !recentlyVerified}
                        onClick={() => void revokeKey(key.id)}
                      >
                        <Trash2 /> {text.revoke}
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <section className="rounded-md border p-3 text-xs">
              <h3 className="font-semibold">{text.endpoint}</h3>
              <code className="bg-muted mt-2 block overflow-x-auto rounded p-2">
                POST /api/v1/tools/json-formatter
              </code>
              <p className="text-muted-foreground mt-2 leading-5">
                {text.operations}
              </p>
            </section>
          </>
        )}
        {failed ? (
          <p className="text-destructive text-xs" role="status">
            {text.createFailed}
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
