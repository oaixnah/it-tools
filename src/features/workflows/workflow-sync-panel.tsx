"use client";

import {
  CircleAlert,
  Cloud,
  Copy,
  Download,
  KeyRound,
  LoaderCircle,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import type { Route } from "next";
import * as React from "react";

import { OfflineLink } from "@/components/layout/offline-link";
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
import type { AccountAccessApiResponse } from "@/lib/auth/account-api";
import type { Locale } from "@/lib/i18n/config";
import type { GeneratedWorkflowSyncKey } from "@/lib/pro/workflow-sync-crypto";
import type { SavedWorkflowStore } from "@/lib/workspace/saved-workflow-storage";
import {
  resolveWorkflowSyncConflict,
  synchronizeSavedWorkflows,
  type WorkflowSyncConflict,
} from "@/lib/workflow-sync/coordinator";
import {
  beginWorkflowSyncEnrollment,
  completeWorkflowSyncEnrollment,
  discoverWorkflowSyncEnrollment,
  recoverWorkflowSyncEnrollment,
  type WorkflowSyncRemoteEnrollment,
} from "@/lib/workflow-sync/enrollment";
import {
  createWorkflowSyncStateStore,
  type WorkflowSyncAccountState,
  type WorkflowSyncStateStore,
} from "@/lib/workflow-sync/state-storage";

type Fetcher = typeof fetch;

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    title: zh ? "端到端加密同步" : "End-to-end encrypted sync",
    description: zh
      ? "仅同步已保存工作流配置的 AES-GCM 密文；工具输入、结果、文件、恢复码、草稿、预设和历史不会上传。"
      : "Syncs only AES-GCM ciphertext for saved workflow configurations. Tool input, results, files, recovery codes, drafts, presets, and history are never uploaded.",
    pro: "Pro",
    loading: zh ? "正在检查同步状态…" : "Checking sync status…",
    account: zh ? "登录后查看同步权益" : "Sign in to check sync access",
    accountBody: zh
      ? "本地工作流继续无需账号；只有你主动开启后才会连接同步服务。"
      : "Local workflows remain account-free. The sync service is contacted only after you opt in.",
    openAccount: zh ? "打开账号页" : "Open account page",
    learnPro: zh ? "了解 Pro 方案" : "Learn about Pro",
    proRequired: zh
      ? "Pro 提供加密工作流同步"
      : "Pro adds encrypted workflow sync",
    proRequiredBody: zh
      ? "免费版仍可在每台设备保存最多 50 条本地工作流；升级只增加主动开启的跨设备端到端加密同步。"
      : "Free still saves up to 50 local workflows on every device. Upgrading only adds opt-in, end-to-end encrypted cross-device sync.",
    unavailable: zh ? "同步服务尚未开放" : "Sync is not available yet",
    unavailableBody: zh
      ? "本地工作流不受影响。当前部署尚未授予读取权益或同步服务暂不可用。"
      : "Local workflows are unaffected. This deployment has not granted read access or the sync service is unavailable.",
    durableRequired: zh
      ? "浏览器未提供可靠的 IndexedDB，因此不会保存同步密钥或启用云端同步。"
      : "Reliable IndexedDB is unavailable, so the sync key will not be stored and cloud sync stays disabled.",
    enable: zh ? "开启加密同步" : "Enable encrypted sync",
    enableBody: zh
      ? "将在此设备生成不可导出的 256 位密钥。恢复码只显示一次，维护者无法找回。"
      : "A non-extractable 256-bit key will be generated on this device. Its recovery code is shown once and cannot be recovered by the operator.",
    recoveryTitle: zh
      ? "保存恢复码并完整确认"
      : "Save and confirm the recovery code",
    recoveryWarning: zh
      ? "请复制或下载后，把完整恢复码重新输入下方。不要把它发送给维护者；遗失恢复码且没有已授权设备时，旧密文无法恢复。"
      : "Copy or download it, then re-enter the entire code below. Never send it to the operator. Without this code or an authorized device, old ciphertext cannot be recovered.",
    copy: zh ? "复制恢复码" : "Copy recovery code",
    download: zh ? "下载恢复码" : "Download recovery code",
    confirmLabel: zh ? "完整重新输入恢复码" : "Re-enter the full recovery code",
    confirm: zh ? "确认并启用" : "Confirm and enable",
    cancel: zh ? "取消" : "Cancel",
    recoveryNeeded: zh
      ? "输入恢复码连接此设备"
      : "Enter the recovery code for this device",
    recoveryBody: zh
      ? "只有成功解密并验证云端校验制品后，密钥才会保存到此设备。不会读取剪贴板。"
      : "The key is stored only after this device decrypts and verifies the cloud key-check artifact. The clipboard is never read.",
    recover: zh ? "验证并连接" : "Verify and connect",
    invalidRecovery: zh
      ? "恢复码不正确，或无法解密校验制品。"
      : "The recovery code is incorrect or the key-check artifact could not be decrypted.",
    setupFailed: zh
      ? "暂时无法完成同步启用；恢复码仍只在当前页面内存中。"
      : "Sync setup could not be completed. The recovery code remains only in this page's memory.",
    remoteInconsistent: zh
      ? "发现旧密文但没有校验制品；为避免分裂密钥，已停止启用。"
      : "Remote ciphertext exists without a key-check artifact. Setup stopped to prevent a split key.",
    readOnlySetup: zh
      ? "当前权益仅允许读取已有密文；没有现有加密资料时，不能在此设备新建同步密钥。"
      : "Current access can only read existing ciphertext. Without existing encrypted data, this device cannot create a new sync key.",
    retry: zh ? "重试" : "Retry",
    active: zh ? "此设备已连接" : "This device is connected",
    readWrite: zh ? "读取与写入" : "Read and write",
    readOnly: zh ? "仅可读取" : "Read only",
    syncNow: zh ? "立即同步" : "Sync now",
    syncing: zh ? "正在同步密文…" : "Syncing ciphertext…",
    synced: zh ? "同步完成" : "Sync complete",
    offline: zh
      ? "当前离线；本地编辑继续可用，联网后再同步。"
      : "You are offline. Local editing continues and sync resumes when connected.",
    syncFailed: zh
      ? "同步未完成，本地数据保持不变。请稍后重试。"
      : "Sync did not finish. Local data remains unchanged; try again later.",
    lastSync: zh ? "上次同步" : "Last synced",
    never: zh ? "尚未完成" : "Not completed yet",
    conflictTitle: zh ? "需要选择保留版本" : "Choose which version to keep",
    conflictBody: zh
      ? "本地和远端在上次同步后都发生了变化。不会静默合并或最后写入覆盖。"
      : "Both local and remote changed after the last sync. There is no silent merge or last-write-wins overwrite.",
    localVersion: zh ? "本地版本" : "Local version",
    remoteVersion: zh ? "远端版本" : "Remote version",
    deleted: zh ? "已删除" : "Deleted",
    keepLocal: zh ? "保留本地" : "Keep local",
    keepRemote: zh ? "保留远端" : "Keep remote",
    saveCopy: zh ? "本地另存副本" : "Save local as copy",
    copySuffix: zh ? "冲突副本" : "conflict copy",
  };
}

function downloadRecoveryCode(code: string) {
  const url = URL.createObjectURL(
    new Blob([`${code}\n`], { type: "text/plain;charset=utf-8" }),
  );
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "it-tools-workflow-sync-recovery.txt";
  anchor.click();
  URL.revokeObjectURL(url);
}

export function WorkflowSyncPanel({
  locale,
  workflowStore,
  localRevision,
  onWorkflowsChanged,
  fetcher = fetch,
  stateStoreFactory = createWorkflowSyncStateStore,
}: {
  locale: Locale;
  workflowStore: SavedWorkflowStore | null;
  localRevision: number;
  onWorkflowsChanged(): Promise<void> | void;
  fetcher?: Fetcher;
  stateStoreFactory?: () => Promise<WorkflowSyncStateStore | null>;
}) {
  const copy = copyFor(locale);
  const stateStoreRef = React.useRef<WorkflowSyncStateStore | null>(null);
  const stateRef = React.useRef<WorkflowSyncAccountState | null>(null);
  const busyRef = React.useRef(false);
  const [access, setAccess] = React.useState<AccountAccessApiResponse | null>(
    null,
  );
  const [state, setState] = React.useState<WorkflowSyncAccountState | null>(
    null,
  );
  const [remote, setRemote] =
    React.useState<WorkflowSyncRemoteEnrollment | null>(null);
  const [storeReady, setStoreReady] = React.useState<boolean | null>(null);
  const [generated, setGenerated] =
    React.useState<GeneratedWorkflowSyncKey | null>(null);
  const [confirmation, setConfirmation] = React.useState("");
  const [recoveryCode, setRecoveryCode] = React.useState("");
  const [notice, setNotice] = React.useState<
    "idle" | "syncing" | "synced" | "error" | "invalid-recovery"
  >("idle");
  const [conflict, setConflict] = React.useState<WorkflowSyncConflict | null>(
    null,
  );
  const [online, setOnline] = React.useState(true);

  const updateState = React.useCallback(
    (next: WorkflowSyncAccountState | null) => {
      stateRef.current = next;
      setState(next);
    },
    [],
  );

  const inspectRemote = React.useCallback(
    async (accountId: string) => {
      const discovered = await discoverWorkflowSyncEnrollment({
        accountId,
        fetcher,
      });
      if (discovered.ok) {
        setRemote(discovered.value);
        setNotice("idle");
      } else {
        setRemote(null);
        setNotice(discovered.error === "OFFLINE" ? "idle" : "error");
      }
      return discovered;
    },
    [fetcher],
  );

  React.useEffect(() => {
    setOnline(window.navigator.onLine);
    const handleOnline = () => setOnline(true);
    const handleOffline = () => setOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  React.useEffect(() => {
    let active = true;
    let opened: WorkflowSyncStateStore | null = null;
    void (async () => {
      try {
        const response = await fetcher("/api/account/access", {
          headers: { Accept: "application/json" },
          cache: "no-store",
        });
        const value = (await response.json()) as AccountAccessApiResponse;
        if (!active) return;
        setAccess(value);
        if (!value.ok || !value.authenticated || !value.workflowSync.read) {
          setStoreReady(false);
          return;
        }
        const syncKeyVersion = value.accountLifecycle.syncKeyVersion;
        if (
          !Number.isSafeInteger(syncKeyVersion) ||
          syncKeyVersion === null ||
          syncKeyVersion < 1 ||
          syncKeyVersion > 255
        ) {
          setNotice("error");
          setStoreReady(false);
          return;
        }
        opened = await stateStoreFactory();
        if (!active) {
          opened?.close();
          return;
        }
        stateStoreRef.current = opened;
        setStoreReady(Boolean(opened));
        if (!opened) return;
        let existing = await opened.readState(value.session.accountId);
        if (!active) return;
        if (existing && existing.keyVersion !== syncKeyVersion) {
          await opened.removeState(value.session.accountId);
          existing = null;
        }
        updateState(existing);
        if (!existing) await inspectRemote(value.session.accountId);
      } catch {
        if (active) {
          setAccess({ ok: false, code: "UNAVAILABLE" });
          setStoreReady(false);
        }
      }
    })();
    return () => {
      active = false;
      opened?.close();
      if (stateStoreRef.current === opened) stateStoreRef.current = null;
    };
  }, [fetcher, inspectRemote, stateStoreFactory, updateState]);

  const runSync = React.useCallback(async () => {
    const current = stateRef.current;
    const stateStore = stateStoreRef.current;
    if (
      !current ||
      !stateStore ||
      !workflowStore ||
      busyRef.current ||
      conflict
    ) {
      return;
    }
    if (!window.navigator.onLine) {
      setOnline(false);
      return;
    }
    busyRef.current = true;
    setNotice("syncing");
    const result = await synchronizeSavedWorkflows({
      state: current,
      stateStore,
      workflowStore,
      fetcher,
      writeAccess: Boolean(
        access?.ok && access.authenticated && access.workflowSync.write,
      ),
    });
    busyRef.current = false;
    updateState(result.state);
    if (!result.ok) {
      setNotice(result.error === "OFFLINE" ? "idle" : "error");
      return;
    }
    setConflict(result.conflict);
    setNotice(result.conflict ? "idle" : "synced");
    if (result.changed) await onWorkflowsChanged();
  }, [
    access,
    conflict,
    fetcher,
    onWorkflowsChanged,
    updateState,
    workflowStore,
  ]);

  const syncAccountId = state?.accountId ?? null;
  React.useEffect(() => {
    if (syncAccountId && online && workflowStore && !conflict) {
      void runSync();
    }
  }, [localRevision, online, runSync, syncAccountId, workflowStore, conflict]);

  async function startEnrollment() {
    const result = await beginWorkflowSyncEnrollment();
    if (result.ok) {
      setGenerated(result.value);
      setConfirmation("");
      setNotice("idle");
    } else {
      setNotice("error");
    }
  }

  async function finishEnrollment() {
    if (
      !generated ||
      !stateStoreRef.current ||
      !access?.ok ||
      !access.authenticated
    ) {
      return;
    }
    setNotice("syncing");
    const result = await completeWorkflowSyncEnrollment({
      accountId: access.session.accountId,
      generated,
      keyVersion: access.accountLifecycle.syncKeyVersion ?? 0,
      confirmation,
      stateStore: stateStoreRef.current,
      fetcher,
    });
    if (!result.ok) {
      setNotice(
        result.error === "INVALID_RECOVERY_CODE" ? "invalid-recovery" : "error",
      );
      if (result.error === "REMOTE_KEY_EXISTS") {
        setGenerated(null);
        setConfirmation("");
        await inspectRemote(access.session.accountId);
      }
      return;
    }
    setGenerated(null);
    setConfirmation("");
    updateState(result.value);
    setNotice("idle");
  }

  async function recover() {
    if (
      !remote?.marker ||
      !stateStoreRef.current ||
      !access?.ok ||
      !access.authenticated
    ) {
      return;
    }
    setNotice("syncing");
    const result = await recoverWorkflowSyncEnrollment({
      accountId: access.session.accountId,
      recoveryCode,
      marker: remote.marker,
      stateStore: stateStoreRef.current,
    });
    if (!result.ok) {
      setNotice(
        result.error === "INVALID_RECOVERY_CODE" ? "invalid-recovery" : "error",
      );
      return;
    }
    setRecoveryCode("");
    updateState(result.value);
    setNotice("idle");
  }

  async function resolve(choice: "local" | "remote" | "copy") {
    if (!conflict || !state || !stateStoreRef.current || !workflowStore) return;
    setNotice("syncing");
    const result = await resolveWorkflowSyncConflict({
      choice,
      state,
      conflict,
      stateStore: stateStoreRef.current,
      workflowStore,
      fetcher,
      copySuffix: copy.copySuffix,
    });
    updateState(result.state);
    if (!result.ok) {
      setNotice("error");
      return;
    }
    setConflict(null);
    setNotice("synced");
    await onWorkflowsChanged();
  }

  const authenticated = access?.ok && access.authenticated ? access : null;
  const writeAccess = Boolean(authenticated?.workflowSync.write);
  const freeAccount = authenticated?.entitlement.plan === "free";

  return (
    <Card className="mt-6" data-testid="workflow-sync-panel">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Cloud className="size-4" /> {copy.title}
            </CardTitle>
            <CardDescription className="mt-1 max-w-3xl">
              {copy.description}
            </CardDescription>
          </div>
          <Badge variant="outline" className="gap-1.5">
            <ShieldCheck className="size-3.5" /> {copy.pro}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {access === null ? (
          <p
            className="text-muted-foreground flex items-center gap-2 text-xs"
            role="status"
          >
            <LoaderCircle className="size-4 animate-spin" /> {copy.loading}
          </p>
        ) : !access.ok ? (
          <p className="text-muted-foreground text-xs leading-5">
            {online ? copy.unavailableBody : copy.offline}
          </p>
        ) : !access.authenticated ? (
          <div className="space-y-3">
            <div>
              <p className="text-sm font-medium">{copy.account}</p>
              <p className="text-muted-foreground mt-1 text-xs leading-5">
                {copy.accountBody}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button asChild size="sm" variant="outline">
                <OfflineLink href={`/${locale}/account` as Route}>
                  {copy.openAccount}
                </OfflineLink>
              </Button>
              <Button asChild size="sm" variant="ghost">
                <OfflineLink href={`/${locale}/pro` as Route}>
                  {copy.learnPro}
                </OfflineLink>
              </Button>
            </div>
          </div>
        ) : !access.workflowSync.read ? (
          <div className="space-y-3">
            <div>
              <p className="text-sm font-medium">
                {freeAccount ? copy.proRequired : copy.unavailable}
              </p>
              <p className="text-muted-foreground mt-1 text-xs leading-5">
                {freeAccount ? copy.proRequiredBody : copy.unavailableBody}
              </p>
            </div>
            {freeAccount ? (
              <Button asChild size="sm" variant="outline">
                <OfflineLink href={`/${locale}/pro` as Route}>
                  {copy.learnPro}
                </OfflineLink>
              </Button>
            ) : null}
          </div>
        ) : !workflowStore || storeReady === false ? (
          <p
            className="text-xs leading-5 text-amber-700 dark:text-amber-300"
            role="status"
          >
            {copy.durableRequired}
          </p>
        ) : state ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-sm font-medium">
                  <KeyRound className="size-4" /> {copy.active}
                  <Badge variant="secondary">
                    {writeAccess ? copy.readWrite : copy.readOnly}
                  </Badge>
                </div>
                <p className="text-muted-foreground mt-1 text-[11px]">
                  {copy.lastSync}:{" "}
                  {state.lastSyncedAt === null
                    ? copy.never
                    : new Intl.DateTimeFormat(locale, {
                        dateStyle: "medium",
                        timeStyle: "short",
                      }).format(state.lastSyncedAt)}
                </p>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => void runSync()}
                disabled={!online || notice === "syncing" || Boolean(conflict)}
              >
                {notice === "syncing" ? (
                  <LoaderCircle className="animate-spin" />
                ) : (
                  <RefreshCw />
                )}
                {copy.syncNow}
              </Button>
            </div>
            {!online ? (
              <p className="text-xs text-amber-700 dark:text-amber-300">
                {copy.offline}
              </p>
            ) : null}
            {notice === "syncing" ? (
              <p className="text-muted-foreground text-xs" role="status">
                {copy.syncing}
              </p>
            ) : null}
            {notice === "synced" && !conflict ? (
              <p
                className="text-xs text-emerald-700 dark:text-emerald-300"
                role="status"
              >
                {copy.synced}
              </p>
            ) : null}
            {notice === "error" ? (
              <p className="text-destructive text-xs" role="alert">
                {copy.syncFailed}
              </p>
            ) : null}
            {conflict ? (
              <div className="rounded-md border border-amber-300 bg-amber-50/70 p-4 dark:border-amber-900 dark:bg-amber-950/20">
                <p className="text-sm font-medium">{copy.conflictTitle}</p>
                <p className="text-muted-foreground mt-1 text-xs leading-5">
                  {copy.conflictBody}
                </p>
                <div className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
                  <div className="bg-background rounded border p-2">
                    <span className="text-muted-foreground">
                      {copy.localVersion}:{" "}
                    </span>
                    {conflict.localWorkflow?.name ?? copy.deleted}
                  </div>
                  <div className="bg-background rounded border p-2">
                    <span className="text-muted-foreground">
                      {copy.remoteVersion}:{" "}
                    </span>
                    {conflict.remoteWorkflow?.name ?? copy.deleted}
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button size="sm" onClick={() => void resolve("local")}>
                    {copy.keepLocal}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void resolve("remote")}
                  >
                    {copy.keepRemote}
                  </Button>
                  {conflict.localWorkflow ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => void resolve("copy")}
                    >
                      {copy.saveCopy}
                    </Button>
                  ) : null}
                </div>
              </div>
            ) : null}
          </div>
        ) : generated ? (
          <div className="space-y-4">
            <div>
              <p className="text-sm font-medium">{copy.recoveryTitle}</p>
              <p className="text-muted-foreground mt-1 text-xs leading-5">
                {copy.recoveryWarning}
              </p>
            </div>
            <code
              className="bg-muted block overflow-x-auto rounded-md border p-3 text-xs select-all"
              data-testid="workflow-sync-recovery-code"
            >
              {generated.recoveryCode}
            </code>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  void navigator.clipboard.writeText(generated.recoveryCode)
                }
              >
                <Copy /> {copy.copy}
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => downloadRecoveryCode(generated.recoveryCode)}
              >
                <Download /> {copy.download}
              </Button>
            </div>
            <label className="grid gap-1.5 text-xs font-medium">
              {copy.confirmLabel}
              <Input
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
                autoComplete="off"
                spellCheck={false}
              />
            </label>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                onClick={() => void finishEnrollment()}
                disabled={notice === "syncing"}
              >
                <KeyRound /> {copy.confirm}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setGenerated(null);
                  setConfirmation("");
                  setNotice("idle");
                }}
              >
                {copy.cancel}
              </Button>
            </div>
            {notice === "invalid-recovery" ? (
              <p className="text-destructive text-xs" role="alert">
                {copy.invalidRecovery}
              </p>
            ) : null}
            {notice === "error" ? (
              <p className="text-destructive text-xs" role="alert">
                {copy.setupFailed}
              </p>
            ) : null}
          </div>
        ) : remote?.marker ? (
          <div className="space-y-4">
            <div>
              <p className="text-sm font-medium">{copy.recoveryNeeded}</p>
              <p className="text-muted-foreground mt-1 text-xs leading-5">
                {copy.recoveryBody}
              </p>
            </div>
            <label className="grid gap-1.5 text-xs font-medium">
              {copy.confirmLabel}
              <Input
                value={recoveryCode}
                onChange={(event) => setRecoveryCode(event.target.value)}
                autoComplete="off"
                spellCheck={false}
              />
            </label>
            <Button
              size="sm"
              onClick={() => void recover()}
              disabled={notice === "syncing"}
            >
              <KeyRound /> {copy.recover}
            </Button>
            {notice === "invalid-recovery" ? (
              <p className="text-destructive text-xs" role="alert">
                {copy.invalidRecovery}
              </p>
            ) : null}
          </div>
        ) : remote?.hasRemoteData ? (
          <p
            className="text-destructive flex items-start gap-2 text-xs leading-5"
            role="alert"
          >
            <CircleAlert className="mt-0.5 size-4 shrink-0" />{" "}
            {copy.remoteInconsistent}
          </p>
        ) : remote && !writeAccess ? (
          <p className="text-muted-foreground text-xs leading-5">
            {copy.readOnlySetup}
          </p>
        ) : remote ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium">{copy.enable}</p>
              <p className="text-muted-foreground mt-1 max-w-2xl text-xs leading-5">
                {copy.enableBody}
              </p>
            </div>
            <Button
              size="sm"
              onClick={() => void startEnrollment()}
              disabled={!writeAccess || !online}
            >
              <KeyRound /> {copy.enable}
            </Button>
          </div>
        ) : notice === "error" ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-destructive text-xs" role="alert">
              {copy.syncFailed}
            </p>
            <Button
              size="sm"
              variant="outline"
              onClick={() => void inspectRemote(access.session.accountId)}
            >
              <RefreshCw /> {copy.retry}
            </Button>
          </div>
        ) : (
          <p
            className="text-muted-foreground flex items-center gap-2 text-xs"
            role="status"
          >
            <LoaderCircle className="size-4 animate-spin" />{" "}
            {online ? copy.loading : copy.offline}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
