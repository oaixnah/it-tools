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
import { copyText } from "@/lib/clipboard";
import type { Locale } from "@/lib/i18n/config";
import { workflowSyncPanelCopyFor } from "@/lib/i18n/ui-copy/workflow-sync-panel";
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
  const copy = workflowSyncPanelCopyFor(locale);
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
                onClick={() => void copyText(generated.recoveryCode, locale)}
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
