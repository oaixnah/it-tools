"use client";

import {
  CircleAlert,
  CreditCard,
  GitBranch,
  Laptop,
  LoaderCircle,
  LogOut,
  Mail,
  KeyRound,
  RefreshCw,
  ShieldCheck,
  Sparkles,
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
import { requestAccountLifecycleOperation } from "@/lib/account-lifecycle/client";
import {
  deleteAccountConfirmation,
  resetSyncKeyConfirmation,
  type AccountLifecycleOperation,
} from "@/lib/account-lifecycle/contracts";
import { authClient } from "@/lib/auth/client";
import { navigateToBillingProvider } from "@/lib/billing/client";
import type {
  AccountAccessApiResponse,
  AccountDeviceSnapshot,
  AccountSessionsApiResponse,
} from "@/lib/auth/account-api";
import type { Locale } from "@/lib/i18n/config";
import { accountSessionFreshAuthenticationMs } from "@/lib/pro/account-session";
import { removeLocalWorkflowSyncState } from "@/lib/workflow-sync/state-storage";
import { AutomationApiKeys } from "./automation-api-keys";
import { TeamSpaces } from "./team-spaces";

function copy(locale: Locale) {
  const zh = locale === "zh";
  return {
    title: zh ? "账号与设备" : "Account & devices",
    description: zh
      ? "登录仅用于 Pro/Team 权益、主动开启的加密同步、Automation API 和团队权限；本地工具继续无需账号。"
      : "Sign-in is only for Pro/Team access, opt-in encrypted sync, the Automation API, and Team governance. Local tools remain account-free.",
    loading: zh ? "正在读取账号状态…" : "Loading account status…",
    unavailable: zh ? "账号服务暂不可用" : "Account service unavailable",
    unavailableBody: zh
      ? "本地工具不受影响。部署方完成账号环境配置后，此处会自动启用。"
      : "Local tools are unaffected. This area will activate when the deployment configures account services.",
    offline: zh
      ? "离线时不能登录或管理会话。"
      : "Sign-in and session management require a connection.",
    signInTitle: zh ? "登录或创建账号" : "Sign in or create an account",
    signInBody: zh
      ? "Magic Link 五分钟内有效且只能使用一次。邮箱只用于登录和你明确授权的联系。"
      : "Magic Links expire after five minutes and are single-use. Your email is used only for sign-in and contact you explicitly authorize.",
    email: zh ? "邮箱" : "Email",
    emailPlaceholder: "name@example.com",
    sendLink: zh ? "发送 Magic Link" : "Send Magic Link",
    sent: zh
      ? "登录链接已发送，请检查邮箱。"
      : "Sign-in link sent. Check your email.",
    sendFailed: zh
      ? "发送失败，请稍后重试。"
      : "Could not send the link. Try again later.",
    or: zh ? "或者" : "or",
    github: zh ? "使用 GitHub 继续" : "Continue with GitHub",
    signedIn: zh ? "已登录" : "Signed in",
    accountId: zh ? "账号 ID" : "Account ID",
    dataRegion: zh ? "数据区域" : "Data region",
    globalRegion: zh
      ? "非中国大陆 · 新加坡"
      : "Outside mainland China · Singapore",
    chinaRegion: zh ? "中国大陆" : "Mainland China",
    plan: zh ? "当前方案" : "Current plan",
    free: zh ? "免费" : "Free",
    pro: "Pro",
    teamPlan: "Team",
    sync: zh ? "加密工作流同步" : "Encrypted workflow sync",
    syncUnavailable: zh ? "尚未开放" : "Not enabled",
    billing: zh ? "Pro 与账单" : "Pro & billing",
    comparePlans: zh ? "比较 Free、Pro 与 Team" : "Compare Free, Pro, and Team",
    billingState: zh ? "账单状态" : "Billing status",
    billingStates: {
      none: zh ? "无订阅" : "No subscription",
      trialing: zh ? "试用中" : "Trial",
      active: zh ? "有效" : "Active",
      past_due: zh ? "付款逾期 · 只读" : "Past due · read only",
      canceled: zh ? "已取消" : "Canceled",
    },
    proOffer: zh
      ? "Pro 提供 50 条已保存工作流的端到端加密同步，以及受控 JSON Automation API。首次符合条件的账号含 14 天无卡试用；本地工具始终免费。"
      : "Pro adds end-to-end encrypted sync for 50 saved workflows plus the controlled JSON Automation API. Eligible accounts get one 14-day trial without a card; local tools always stay free.",
    monthly: zh ? "月付 USD 5" : "USD 5 monthly",
    yearly: zh ? "年付 USD 48" : "USD 48 yearly",
    manageBilling: zh ? "管理账单" : "Manage billing",
    billingClosed: zh
      ? "Pro 尚未开放销售，因此当前不会产生收费。"
      : "Pro sales are not open yet, so no charge can be created.",
    billingPrivacy: zh
      ? "结账与账单管理会跳转到 Stripe；Stripe 会处理付款与法定账务数据，但不会收到工具内容或工作流明文。"
      : "Checkout and billing management open on Stripe. Stripe handles payment and required billing data, but never receives tool content or workflow plaintext.",
    billingFailed: zh
      ? "暂时无法打开安全账单页面，请重试。"
      : "The secure billing page could not be opened. Try again.",
    devices: zh ? "登录设备" : "Signed-in devices",
    current: zh ? "当前设备" : "Current device",
    expires: zh ? "到期" : "Expires",
    noDevices: zh ? "没有可显示的活动会话。" : "No active sessions to display.",
    signOut: zh ? "退出当前设备" : "Sign out this device",
    revokeAll: zh ? "撤销全部会话" : "Revoke all sessions",
    revokeConfirm: zh
      ? "这会立即退出所有设备。确定继续吗？"
      : "This signs out every device immediately. Continue?",
    actionFailed: zh ? "操作失败，请重试。" : "The action failed. Try again.",
    refresh: zh ? "重新加载" : "Reload",
    privacy: zh
      ? "设备列表不会显示会话令牌或 IP 地址。账号 API 永不进入 PWA 缓存。"
      : "The device list never exposes session tokens or IP addresses. Account APIs are never stored in the PWA cache.",
    lifecycleTitle: zh ? "数据与账号生命周期" : "Data & account lifecycle",
    lifecycleBody: zh
      ? "这些操作不可撤销，要求最近十分钟内完成登录验证和完整输入确认短语。"
      : "These actions are irreversible and require sign-in verification within the last ten minutes plus the full confirmation phrase.",
    resetTitle: zh ? "重置加密同步密钥" : "Reset encrypted sync key",
    resetBody: zh
      ? "永久删除此账号的云端工作流密文和墓碑，撤销全部设备会话，并移除此设备的同步密钥。本地工作流不会删除；重新登录后可创建新密钥。"
      : "Permanently deletes this account's cloud workflow ciphertext and tombstones, revokes every device session, and removes this device's sync key. Local workflows remain; sign in again to create a new key.",
    deleteTitle: zh ? "删除账号" : "Delete account",
    deleteBody: zh
      ? "立即撤销全部会话并删除在线账号、身份关联、权益投影、工作流密文、Automation API Key、团队成员关系及其用量指纹；由此账号拥有的团队空间也会删除。区域清理作业会在 24 小时目标内归档匿名删除标记并清理支付客户资料；依法保留的账务记录不受此操作控制。本设备的本地工作流不会删除。"
      : "Immediately revokes every session and deletes the online account, identity links, entitlement projection, workflow ciphertext, Automation API keys, Team memberships, and usage fingerprints; Team spaces owned by this account are also deleted. A regional cleanup job targets 24 hours to archive the anonymous deletion marker and remove payment customer data; legally retained billing records remain outside this operation. Local workflows on this device are not deleted.",
    typePhrase: (phrase: string) =>
      zh ? `完整输入：${phrase}` : `Type exactly: ${phrase}`,
    resetAction: zh ? "永久重置同步" : "Permanently reset sync",
    deleteAction: zh ? "永久删除账号" : "Permanently delete account",
    reauth: zh
      ? "当前会话已超过最近验证窗口。请退出并重新登录后再执行。"
      : "This session is outside the recent-verification window. Sign out and sign in again before continuing.",
    resetDone: zh
      ? "云端同步资料、本设备同步密钥和全部会话已删除；本地工作流保持不变。"
      : "Cloud sync data, this device's sync key, and every session were deleted. Local workflows remain unchanged.",
    deleteDone: zh
      ? "账号和全部会话已删除；区域匿名账本归档与支付资料清理已进入队列，本设备的本地工作流保持不变。"
      : "The account and all sessions were deleted. Regional anonymous-ledger delivery and payment cleanup are queued; local workflows on this device remain unchanged.",
    lifecycleFailed: zh
      ? "操作未完成，服务器数据和本地密钥保持不变。"
      : "The operation did not complete. Server data and the local key remain unchanged.",
    externalFailed: zh
      ? "支付侧清理未完成，因此账号没有删除。请稍后重试。"
      : "Payment-side cleanup did not complete, so the account was not deleted. Try again later.",
    localCleanupFailed: zh
      ? "服务器操作已完成且旧密钥已失效，但此浏览器未能移除本地同步密钥；本地工作流保持不变。"
      : "The server operation completed and the old key is invalid, but this browser could not remove its local sync key. Local workflows remain unchanged.",
  };
}

function methodLabel(
  method: AccountDeviceSnapshot["authenticationMethod"],
  locale: Locale,
) {
  if (method === "github-oauth") return "GitHub OAuth";
  if (method === "passkey") return "Passkey";
  return locale === "zh" ? "邮箱 Magic Link" : "Email Magic Link";
}

export function AccountWorkbench({ locale }: { locale: Locale }) {
  const text = copy(locale);
  const [access, setAccess] = React.useState<AccountAccessApiResponse | null>(
    null,
  );
  const [devices, setDevices] = React.useState<AccountDeviceSnapshot[]>([]);
  const [email, setEmail] = React.useState("");
  const [notice, setNotice] = React.useState<"sent" | "error" | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [online, setOnline] = React.useState(true);
  const [billingError, setBillingError] = React.useState(false);
  const [resetConfirmation, setResetConfirmation] = React.useState("");
  const [deleteConfirmationValue, setDeleteConfirmationValue] =
    React.useState("");
  const [lifecycleNotice, setLifecycleNotice] = React.useState<
    | "reset"
    | "deleted"
    | "reauth"
    | "external-error"
    | "error"
    | null
    | "local-cleanup-error"
  >(null);
  const billingRequestIds = React.useRef<Record<string, string>>({});
  const initialLoadStarted = React.useRef(false);
  const lifecycleRequestIds = React.useRef<
    Partial<Record<AccountLifecycleOperation, string>>
  >({});

  const load = React.useCallback(async () => {
    setAccess(null);
    try {
      const response = await fetch("/api/account/access", {
        headers: { Accept: "application/json" },
        cache: "no-store",
      });
      const value = (await response.json()) as AccountAccessApiResponse;
      setAccess(value);
      if (value.ok && value.authenticated) {
        const sessionsResponse = await fetch("/api/account/sessions", {
          headers: { Accept: "application/json" },
          cache: "no-store",
        });
        const sessions =
          (await sessionsResponse.json()) as AccountSessionsApiResponse;
        setDevices(sessions.ok ? sessions.sessions : []);
      } else {
        setDevices([]);
      }
    } catch {
      setAccess({ ok: false, code: "UNAVAILABLE" });
      setDevices([]);
    }
  }, []);

  React.useEffect(() => {
    setOnline(window.navigator.onLine);
    const handleOnline = () => setOnline(true);
    const handleOffline = () => setOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    if (!initialLoadStarted.current) {
      initialLoadStarted.current = true;
      void load();
    }
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [load]);

  async function sendMagicLink(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setNotice(null);
    const { error } = await authClient.signIn.magicLink({
      email,
      callbackURL: `/${locale}/account`,
      errorCallbackURL: `/${locale}/account`,
    });
    setNotice(error ? "error" : "sent");
    setBusy(false);
  }

  async function signInWithGithub() {
    setBusy(true);
    setNotice(null);
    const { error } = await authClient.signIn.social({
      provider: "github",
      callbackURL: `/${locale}/account`,
      errorCallbackURL: `/${locale}/account`,
    });
    if (error) {
      setNotice("error");
      setBusy(false);
    }
  }

  async function signOutCurrent() {
    setBusy(true);
    const { error } = await authClient.signOut();
    if (error) {
      setNotice("error");
      setBusy(false);
      return;
    }
    await load();
    setBusy(false);
  }

  async function revokeAll() {
    if (!window.confirm(text.revokeConfirm)) return;
    setBusy(true);
    const { error } = await authClient.revokeSessions();
    if (error) {
      setNotice("error");
      setBusy(false);
      return;
    }
    await load();
    setBusy(false);
  }

  async function openBilling(
    kind: "checkout" | "portal",
    interval?: "month" | "year",
  ) {
    const requestKey = `${kind}:${interval ?? "manage"}`;
    const requestId =
      billingRequestIds.current[requestKey] ?? crypto.randomUUID();
    billingRequestIds.current[requestKey] = requestId;
    setBusy(true);
    setBillingError(false);
    try {
      const response = await fetch(`/api/billing/${kind}`, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        cache: "no-store",
        body: JSON.stringify({
          schemaVersion: 1,
          requestId,
          locale,
          ...(interval ? { interval } : {}),
        }),
      });
      const result = (await response.json()) as {
        ok?: boolean;
        url?: string;
      };
      if (!response.ok || !result.ok || !result.url) {
        throw new Error("BILLING_UNAVAILABLE");
      }
      if (!navigateToBillingProvider(result.url)) {
        throw new Error("BILLING_INVALID_REDIRECT");
      }
    } catch {
      setBillingError(true);
      setBusy(false);
    }
  }

  async function runLifecycleOperation(
    operation: AccountLifecycleOperation,
    confirmation: string,
  ) {
    if (!access?.ok || !access.authenticated) return;
    const requestId =
      lifecycleRequestIds.current[operation] ?? crypto.randomUUID();
    lifecycleRequestIds.current[operation] = requestId;
    setBusy(true);
    setLifecycleNotice(null);
    const result = await requestAccountLifecycleOperation({
      operation,
      requestId,
      confirmation,
    });
    if (!result.ok) {
      setLifecycleNotice(
        result.error === "REAUTHENTICATION_REQUIRED"
          ? "reauth"
          : result.error === "EXTERNAL_CLEANUP_FAILED"
            ? "external-error"
            : "error",
      );
      setBusy(false);
      return;
    }
    delete lifecycleRequestIds.current[operation];
    let localCleanupFailed = false;
    try {
      await removeLocalWorkflowSyncState(access.session.accountId);
    } catch {
      localCleanupFailed = true;
    }
    setResetConfirmation("");
    setDeleteConfirmationValue("");
    setDevices([]);
    setAccess({
      ok: true,
      authenticated: false,
      deploymentRegion: access.deploymentRegion,
      methods: access.methods,
      billing: { checkout: false, portal: false },
      accountLifecycle: {
        resetSyncKey: false,
        deleteAccount: false,
        syncKeyVersion: null,
      },
      workflowSync: { read: false, write: false },
    });
    setLifecycleNotice(
      localCleanupFailed
        ? "local-cleanup-error"
        : operation === "reset-sync-key"
          ? "reset"
          : "deleted",
    );
    setBusy(false);
  }

  const lifecycleMessage =
    lifecycleNotice === "local-cleanup-error"
      ? text.localCleanupFailed
      : lifecycleNotice === "reset"
        ? text.resetDone
        : lifecycleNotice === "deleted"
          ? text.deleteDone
          : lifecycleNotice === "reauth"
            ? text.reauth
            : lifecycleNotice === "external-error"
              ? text.externalFailed
              : lifecycleNotice === "error"
                ? text.lifecycleFailed
                : null;
  const recentlyVerified = Boolean(
    access?.ok &&
    access.authenticated &&
    Date.now() >= access.session.lastVerifiedAt &&
    Date.now() - access.session.lastVerifiedAt <=
      accountSessionFreshAuthenticationMs,
  );

  return (
    <div className="mx-auto min-h-[calc(100svh-3rem)] max-w-4xl px-4 py-6 sm:px-6 sm:py-9">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">{text.title}</h1>
        <Badge variant="outline" className="gap-1.5">
          <ShieldCheck className="size-3.5" />
          {locale === "zh" ? "同源安全会话" : "Same-origin secure session"}
        </Badge>
      </div>
      <p className="text-muted-foreground mt-2 max-w-2xl text-sm leading-6">
        {text.description}
      </p>
      <Button asChild variant="outline" size="sm" className="mt-4">
        <Link href={`/${locale}/pro` as Route}>
          <Sparkles /> {text.comparePlans}
        </Link>
      </Button>
      {!online ? (
        <p
          className="mt-4 flex items-center gap-2 text-xs text-amber-700 dark:text-amber-300"
          role="status"
        >
          <CircleAlert className="size-4" />
          {text.offline}
        </p>
      ) : null}
      {lifecycleMessage ? (
        <p
          className={
            lifecycleNotice === "reset" || lifecycleNotice === "deleted"
              ? "mt-4 text-xs text-emerald-700 dark:text-emerald-300"
              : "text-destructive mt-4 text-xs"
          }
          role="status"
        >
          {lifecycleMessage}
        </p>
      ) : null}

      {access === null ? (
        <div
          className="text-muted-foreground mt-10 flex items-center gap-2 text-sm"
          role="status"
        >
          <LoaderCircle className="size-4 animate-spin" />
          {text.loading}
        </div>
      ) : !access.ok ? (
        <Card className="mt-8">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <CircleAlert className="size-4" />
              {text.unavailable}
            </CardTitle>
            <CardDescription>{text.unavailableBody}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              variant="outline"
              onClick={() => void load()}
              disabled={!online}
            >
              <RefreshCw /> {text.refresh}
            </Button>
          </CardContent>
        </Card>
      ) : !access.authenticated ? (
        <Card className="mt-8 max-w-xl">
          <CardHeader>
            <CardTitle className="text-base">{text.signInTitle}</CardTitle>
            <CardDescription>{text.signInBody}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {access.methods.emailMagicLink ? (
              <form className="space-y-3" onSubmit={sendMagicLink}>
                <label htmlFor="account-email" className="text-xs font-medium">
                  {text.email}
                </label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input
                    id="account-email"
                    type="email"
                    autoComplete="email"
                    required
                    maxLength={320}
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder={text.emailPlaceholder}
                  />
                  <Button type="submit" disabled={busy || !online}>
                    <Mail /> {text.sendLink}
                  </Button>
                </div>
              </form>
            ) : null}
            {access.methods.emailMagicLink && access.methods.github ? (
              <div
                className="text-muted-foreground flex items-center gap-3 text-[11px]"
                aria-hidden="true"
              >
                <span className="bg-border h-px flex-1" /> {text.or}{" "}
                <span className="bg-border h-px flex-1" />
              </div>
            ) : null}
            {access.methods.github ? (
              <Button
                variant="outline"
                className="w-full"
                onClick={() => void signInWithGithub()}
                disabled={busy || !online}
              >
                <GitBranch /> {text.github}
              </Button>
            ) : null}
            {notice ? (
              <p
                className={
                  notice === "sent"
                    ? "text-xs text-emerald-700 dark:text-emerald-300"
                    : "text-destructive text-xs"
                }
                role="status"
              >
                {notice === "sent" ? text.sent : text.sendFailed}
              </p>
            ) : null}
          </CardContent>
        </Card>
      ) : (
        <div className="mt-8 grid gap-4 lg:grid-cols-[1fr_1.2fr]">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{text.signedIn}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-xs">
              <div>
                <div className="text-muted-foreground">{text.accountId}</div>
                <div className="mt-1 font-mono break-all">
                  {access.session.accountId}
                </div>
              </div>
              <div>
                <div className="text-muted-foreground">{text.dataRegion}</div>
                <div className="mt-1">
                  {access.deploymentRegion === "cn"
                    ? text.chinaRegion
                    : text.globalRegion}
                </div>
              </div>
              <div className="flex justify-between gap-3 border-t pt-3">
                <span className="text-muted-foreground">{text.plan}</span>
                <strong>
                  {access.entitlement.plan === "free"
                    ? text.free
                    : access.entitlement.plan === "team"
                      ? text.teamPlan
                      : text.pro}
                </strong>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-muted-foreground">{text.sync}</span>
                <span>
                  {access.workflowSync.read
                    ? access.workflowSync.write
                      ? "Read / write"
                      : "Read only"
                    : text.syncUnavailable}
                </span>
              </div>
              <div className="space-y-3 border-t pt-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-muted-foreground">
                    {text.billingState}
                  </span>
                  <strong>
                    {text.billingStates[access.entitlement.billingState]}
                  </strong>
                </div>
                {access.entitlement.plan === "free" ? (
                  access.billing.checkout ? (
                    <div className="space-y-2">
                      <p className="text-muted-foreground leading-5">
                        {text.proOffer}
                      </p>
                      <div className="grid gap-2 sm:grid-cols-2">
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => void openBilling("checkout", "month")}
                          disabled={busy || !online}
                        >
                          <Sparkles /> {text.monthly}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => void openBilling("checkout", "year")}
                          disabled={busy || !online}
                        >
                          <Sparkles /> {text.yearly}
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <p className="text-muted-foreground leading-5">
                      {text.billingClosed}
                    </p>
                  )
                ) : access.billing.portal ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="w-full"
                    onClick={() => void openBilling("portal")}
                    disabled={busy || !online}
                  >
                    <CreditCard /> {text.manageBilling}
                  </Button>
                ) : null}
                <p className="text-muted-foreground text-[11px] leading-4">
                  {text.billingPrivacy}
                </p>
                {billingError ? (
                  <p className="text-destructive text-xs" role="status">
                    {text.billingFailed}
                  </p>
                ) : null}
              </div>
              <Button
                variant="outline"
                className="w-full"
                onClick={() => void signOutCurrent()}
                disabled={busy || !online}
              >
                <LogOut /> {text.signOut}
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Laptop className="size-4" /> {text.devices}
              </CardTitle>
              <CardDescription>{text.privacy}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {devices.length === 0 ? (
                <p className="text-muted-foreground text-xs">
                  {text.noDevices}
                </p>
              ) : (
                <ul className="space-y-2">
                  {devices.map((device) => (
                    <li
                      key={device.sessionId}
                      className="rounded-md border p-3 text-xs"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <strong>{device.deviceLabel}</strong>
                        {device.current ? (
                          <Badge variant="secondary">{text.current}</Badge>
                        ) : null}
                      </div>
                      <div className="text-muted-foreground mt-2 flex flex-wrap gap-x-4 gap-y-1">
                        <span>
                          {methodLabel(device.authenticationMethod, locale)}
                        </span>
                        <span>
                          {text.expires}:{" "}
                          {new Intl.DateTimeFormat(locale, {
                            dateStyle: "medium",
                          }).format(device.expiresAt)}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              <Button
                variant="destructive"
                onClick={() => void revokeAll()}
                disabled={busy || !online}
              >
                <LogOut /> {text.revokeAll}
              </Button>
              {notice === "error" ? (
                <p className="text-destructive text-xs" role="status">
                  {text.actionFailed}
                </p>
              ) : null}
            </CardContent>
          </Card>

          <AutomationApiKeys
            locale={locale}
            plan={access.entitlement.plan}
            recentlyVerified={recentlyVerified}
            online={online}
          />

          <TeamSpaces
            locale={locale}
            recentlyVerified={recentlyVerified}
            online={online}
          />

          {access.accountLifecycle?.resetSyncKey ||
          access.accountLifecycle?.deleteAccount ? (
            <Card className="border-destructive/40 lg:col-span-2">
              <CardHeader>
                <CardTitle className="text-base">
                  {text.lifecycleTitle}
                </CardTitle>
                <CardDescription>{text.lifecycleBody}</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-5 md:grid-cols-2">
                {!recentlyVerified ? (
                  <p
                    className="text-destructive text-xs md:col-span-2"
                    role="status"
                  >
                    {text.reauth}
                  </p>
                ) : null}
                {access.accountLifecycle.resetSyncKey ? (
                  <section className="space-y-3 rounded-md border p-4">
                    <div>
                      <h2 className="text-sm font-semibold">
                        {text.resetTitle}
                      </h2>
                      <p className="text-muted-foreground mt-1 text-xs leading-5">
                        {text.resetBody}
                      </p>
                    </div>
                    <label className="grid gap-1.5 text-xs font-medium">
                      {text.typePhrase(resetSyncKeyConfirmation[locale])}
                      <Input
                        value={resetConfirmation}
                        onChange={(event) =>
                          setResetConfirmation(event.target.value)
                        }
                        autoComplete="off"
                        spellCheck={false}
                      />
                    </label>
                    <Button
                      variant="destructive"
                      size="sm"
                      disabled={
                        busy ||
                        !online ||
                        !recentlyVerified ||
                        resetConfirmation !== resetSyncKeyConfirmation[locale]
                      }
                      onClick={() =>
                        void runLifecycleOperation(
                          "reset-sync-key",
                          resetConfirmation,
                        )
                      }
                    >
                      <KeyRound /> {text.resetAction}
                    </Button>
                  </section>
                ) : null}

                {access.accountLifecycle.deleteAccount ? (
                  <section className="space-y-3 rounded-md border p-4">
                    <div>
                      <h2 className="text-sm font-semibold">
                        {text.deleteTitle}
                      </h2>
                      <p className="text-muted-foreground mt-1 text-xs leading-5">
                        {text.deleteBody}
                      </p>
                    </div>
                    <label className="grid gap-1.5 text-xs font-medium">
                      {text.typePhrase(deleteAccountConfirmation[locale])}
                      <Input
                        value={deleteConfirmationValue}
                        onChange={(event) =>
                          setDeleteConfirmationValue(event.target.value)
                        }
                        autoComplete="off"
                        spellCheck={false}
                      />
                    </label>
                    <Button
                      variant="destructive"
                      size="sm"
                      disabled={
                        busy ||
                        !online ||
                        !recentlyVerified ||
                        deleteConfirmationValue !==
                          deleteAccountConfirmation[locale]
                      }
                      onClick={() =>
                        void runLifecycleOperation(
                          "delete-account",
                          deleteConfirmationValue,
                        )
                      }
                    >
                      <Trash2 /> {text.deleteAction}
                    </Button>
                  </section>
                ) : null}
              </CardContent>
            </Card>
          ) : null}
        </div>
      )}
    </div>
  );
}
