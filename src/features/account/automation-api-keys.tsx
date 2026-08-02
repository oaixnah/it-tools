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
import type { Locale } from "@/lib/i18n/config";

type Fetcher = typeof fetch;

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    title: zh ? "Automation API" : "Automation API",
    description: zh
      ? "用区域 API Key 调用受控 JSON 格式化操作。JSON 明文会进入当前区域服务器内存，但不会写入数据库、日志、历史或同步。"
      : "Use a regional API key for controlled JSON formatting operations. JSON plaintext enters server memory in this region but is never written to the database, logs, history, or sync.",
    pro: "Pro",
    loading: zh ? "正在读取 API Key…" : "Loading API keys…",
    unavailable: zh
      ? "当前区域尚未开放 Automation API。"
      : "Automation API is not enabled in this region yet.",
    upgrade: zh
      ? "Automation API 是 Pro 能力；免费本地 JSON Formatter 保持完整可用。"
      : "Automation API is a Pro capability. The local JSON Formatter remains fully available for free.",
    learnPro: zh ? "了解 Pro 方案" : "Learn about Pro",
    entitlementUnavailable: zh
      ? "当前权益状态不允许 Automation API 写入；请查看上方 Pro 与账单状态。本地 JSON Formatter 仍完整可用。"
      : "The current entitlement does not allow Automation API writes. Review Pro & billing above. The local JSON Formatter remains fully available.",
    limits: (keys: number, runs: number) =>
      zh
        ? `最多 ${keys} 个有效 Key；每 Key 每小时 ${runs} 次，账号总量为其两倍。`
        : `Up to ${keys} active keys; ${runs} runs per key each hour and twice that per account.`,
    name: zh ? "Key 名称" : "Key name",
    namePlaceholder: zh ? "例如：CI 格式化" : "For example: CI formatter",
    create: zh ? "创建 API Key" : "Create API key",
    reauth: zh
      ? "创建或撤销 Key 需要最近十分钟内重新登录验证。"
      : "Creating or revoking a key requires sign-in verification within the last ten minutes.",
    createFailed: zh
      ? "无法创建 API Key，请重试。"
      : "Could not create the API key. Try again.",
    loadFailed: zh ? "无法读取 API Key。" : "Could not load API keys.",
    oneTime: zh ? "仅显示一次" : "Shown once",
    oneTimeBody: zh
      ? "立即复制或下载。服务器只保存 HMAC，关闭或刷新页面后无法找回此 Key。"
      : "Copy or download it now. The server stores only an HMAC, so this key cannot be recovered after refresh or navigation.",
    tokenLabel: zh ? "新 API Key" : "New API key",
    copy: zh ? "复制" : "Copy",
    download: zh ? "下载" : "Download",
    dismiss: zh ? "我已保存" : "I saved it",
    active: zh ? "有效 Key" : "Active keys",
    empty: zh ? "尚未创建 API Key。" : "No API keys yet.",
    never: zh ? "从未使用" : "Never used",
    lastUsed: zh ? "上次使用" : "Last used",
    expires: zh ? "到期" : "Expires",
    revoke: zh ? "撤销" : "Revoke",
    revokeConfirm: zh
      ? "撤销后立即失效且无法恢复。确定继续吗？"
      : "Revocation is immediate and cannot be undone. Continue?",
    endpoint: zh ? "JSON Formatter 端点" : "JSON Formatter endpoint",
    operations: zh
      ? "支持 format、minify、validate、sort、repair；单次输入 64 KiB。"
      : "Supports format, minify, validate, sort, and repair with a 64 KiB input limit.",
  };
}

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
  const text = copyFor(locale);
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
                    onClick={() =>
                      void navigator.clipboard.writeText(generatedToken)
                    }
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
