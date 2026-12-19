import type { AccountAccessApiResponse } from "@/lib/auth/account-api";
import type { GeneratedWorkflowSyncKey } from "@/lib/pro/workflow-sync-crypto";
import {
  resolveWorkflowSyncConflict,
  synchronizeSavedWorkflows,
  type WorkflowSyncConflict,
} from "./coordinator";
import {
  beginWorkflowSyncEnrollment,
  completeWorkflowSyncEnrollment,
  discoverWorkflowSyncEnrollment,
  recoverWorkflowSyncEnrollment,
  type WorkflowSyncEnrollmentResult,
  type WorkflowSyncRemoteEnrollment,
} from "./enrollment";
import type { SavedWorkflowSyncPort } from "./saved-workflow-port";
import {
  createWorkflowSyncStateStore,
  type WorkflowSyncAccountState,
  type WorkflowSyncStateStore,
} from "./state-storage";

export type WorkflowSyncPanelFetcher = typeof fetch;

export type WorkflowSyncPanelNotice =
  "idle" | "syncing" | "synced" | "error" | "invalid-recovery";

export interface WorkflowSyncPanelState {
  access: AccountAccessApiResponse | null;
  state: WorkflowSyncAccountState | null;
  remote: WorkflowSyncRemoteEnrollment | null;
  storeReady: boolean | null;
  generated: GeneratedWorkflowSyncKey | null;
  confirmation: string;
  recoveryCode: string;
  notice: WorkflowSyncPanelNotice;
  conflict: WorkflowSyncConflict | null;
  online: boolean;
}

export type WorkflowSyncConflictChoice = "local" | "remote" | "copy";

export type WorkflowSyncPanelStateStoreFactory =
  () => Promise<WorkflowSyncStateStore | null>;

export interface WorkflowSyncPanelControllerPorts {
  workflowStore: SavedWorkflowSyncPort | null;
  fetcher?: WorkflowSyncPanelFetcher;
  stateStoreFactory?: WorkflowSyncPanelStateStoreFactory;
  onWorkflowsChanged(): Promise<void> | void;
  isOnline?: () => boolean;
}

export interface WorkflowSyncPanelController {
  getState(): WorkflowSyncPanelState;
  subscribe(listener: () => void): () => void;
  start(): Promise<void>;
  stop(): void;
  setOnline(online: boolean): void;
  setWorkflowStore(workflowStore: SavedWorkflowSyncPort | null): void;
  setOnWorkflowsChanged(onWorkflowsChanged: () => Promise<void> | void): void;
  notifyLocalRevision(): void;
  syncNow(): Promise<void>;
  retryDiscovery(): Promise<void>;
  startEnrollment(): Promise<void>;
  setConfirmation(value: string): void;
  finishEnrollment(): Promise<void>;
  cancelEnrollment(): void;
  setRecoveryCode(value: string): void;
  recover(): Promise<void>;
  resolveConflict(
    choice: WorkflowSyncConflictChoice,
    copySuffix?: string,
  ): Promise<void>;
}

class WorkflowSyncPanelControllerImpl implements WorkflowSyncPanelController {
  private state: WorkflowSyncPanelState = {
    access: null,
    state: null,
    remote: null,
    storeReady: null,
    generated: null,
    confirmation: "",
    recoveryCode: "",
    notice: "idle",
    conflict: null,
    online: true,
  };
  private readonly listeners = new Set<() => void>();
  private readonly ports: WorkflowSyncPanelControllerPorts;
  private readonly fetcher: WorkflowSyncPanelFetcher;
  private readonly stateStoreFactory: WorkflowSyncPanelStateStoreFactory;
  private store: WorkflowSyncStateStore | null = null;
  private busy = false;
  private active = false;
  private generation = 0;

  constructor(ports: WorkflowSyncPanelControllerPorts) {
    this.ports = { ...ports };
    const fetcher = ports.fetcher ?? fetch;
    this.fetcher = (input, init) => fetcher(input, init);
    const stateStoreFactory =
      ports.stateStoreFactory ?? createWorkflowSyncStateStore;
    this.stateStoreFactory = () => stateStoreFactory();
  }

  getState = () => this.state;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private commit(patch: Partial<WorkflowSyncPanelState>) {
    this.state = { ...this.state, ...patch };
    for (const listener of this.listeners) listener();
  }

  private maybeAutoSync() {
    if (
      !this.active ||
      !this.state.state?.accountId ||
      !this.state.online ||
      !this.ports.workflowStore ||
      this.state.conflict
    ) {
      return;
    }
    void this.runSync();
  }

  async start() {
    if (this.active) return;
    this.active = true;
    const generation = ++this.generation;
    const current = () => this.active && this.generation === generation;
    let opened: WorkflowSyncStateStore | null = null;
    try {
      const response = await this.fetcher("/api/account/access", {
        headers: { Accept: "application/json" },
        cache: "no-store",
      });
      const value = (await response.json()) as AccountAccessApiResponse;
      if (!current()) return;
      this.commit({ access: value });
      if (!value.ok || !value.authenticated || !value.workflowSync.read) {
        this.commit({ storeReady: false });
        return;
      }
      const syncKeyVersion = value.accountLifecycle.syncKeyVersion;
      if (
        !Number.isSafeInteger(syncKeyVersion) ||
        syncKeyVersion === null ||
        syncKeyVersion < 1 ||
        syncKeyVersion > 255
      ) {
        this.commit({ notice: "error", storeReady: false });
        return;
      }
      opened = await this.stateStoreFactory();
      if (!current()) {
        opened?.close();
        return;
      }
      this.store = opened;
      this.commit({ storeReady: Boolean(opened) });
      if (!opened) return;
      let existing = await opened.readState(value.session.accountId);
      if (!current()) return;
      if (existing && existing.keyVersion !== syncKeyVersion) {
        await opened.removeState(value.session.accountId);
        if (!current()) return;
        existing = null;
      }
      this.commit({ state: existing });
      if (existing) {
        this.maybeAutoSync();
      } else {
        await this.inspectRemote(value.session.accountId, current);
      }
    } catch {
      if (current()) {
        this.commit({
          access: { ok: false, code: "UNAVAILABLE" },
          storeReady: false,
        });
      }
    }
  }

  stop() {
    this.active = false;
    this.generation += 1;
    const store = this.store;
    this.store = null;
    store?.close();
  }

  setOnline(online: boolean) {
    if (this.state.online === online) return;
    this.commit({ online });
    if (online) this.maybeAutoSync();
  }

  setWorkflowStore(workflowStore: SavedWorkflowSyncPort | null) {
    if (this.ports.workflowStore === workflowStore) return;
    this.ports.workflowStore = workflowStore;
    this.maybeAutoSync();
  }

  setOnWorkflowsChanged(onWorkflowsChanged: () => Promise<void> | void) {
    if (this.ports.onWorkflowsChanged === onWorkflowsChanged) return;
    this.ports.onWorkflowsChanged = onWorkflowsChanged;
    this.maybeAutoSync();
  }

  notifyLocalRevision() {
    this.maybeAutoSync();
  }

  private async inspectRemote(
    accountId: string,
    current: () => boolean = () => true,
  ): Promise<WorkflowSyncEnrollmentResult<WorkflowSyncRemoteEnrollment>> {
    const discovered = await discoverWorkflowSyncEnrollment({
      accountId,
      fetcher: this.fetcher,
    });
    if (!current()) return discovered;
    if (discovered.ok) {
      this.commit({ remote: discovered.value, notice: "idle" });
    } else {
      this.commit({
        remote: null,
        notice: discovered.error === "OFFLINE" ? "idle" : "error",
      });
    }
    return discovered;
  }

  private async runSync(): Promise<void> {
    const current = this.state.state;
    const stateStore = this.store;
    const workflowStore = this.ports.workflowStore;
    const access = this.state.access;
    if (
      !current ||
      !stateStore ||
      !workflowStore ||
      this.busy ||
      this.state.conflict
    ) {
      return;
    }
    const online = this.ports.isOnline
      ? this.ports.isOnline()
      : this.state.online;
    if (!online) {
      if (this.state.online) this.commit({ online: false });
      return;
    }
    this.busy = true;
    this.commit({ notice: "syncing" });
    const result = await synchronizeSavedWorkflows({
      state: current,
      stateStore,
      workflowStore,
      fetcher: this.fetcher,
      writeAccess: Boolean(
        access?.ok && access.authenticated && access.workflowSync.write,
      ),
    });
    this.busy = false;
    if (!result.ok) {
      this.commit({
        state: result.state,
        notice: result.error === "OFFLINE" ? "idle" : "error",
      });
      return;
    }
    this.commit({
      state: result.state,
      conflict: result.conflict,
      notice: result.conflict ? "idle" : "synced",
    });
    if (result.changed) await this.ports.onWorkflowsChanged();
  }

  syncNow() {
    return this.runSync();
  }

  async retryDiscovery() {
    const access = this.state.access;
    if (!access?.ok || !access.authenticated) return;
    await this.inspectRemote(access.session.accountId);
  }

  async startEnrollment() {
    const result = await beginWorkflowSyncEnrollment();
    if (result.ok) {
      this.commit({
        generated: result.value,
        confirmation: "",
        notice: "idle",
      });
    } else {
      this.commit({ notice: "error" });
    }
  }

  setConfirmation(value: string) {
    this.commit({ confirmation: value });
  }

  async finishEnrollment() {
    const { generated, confirmation, access } = this.state;
    const stateStore = this.store;
    if (!generated || !stateStore || !access?.ok || !access.authenticated) {
      return;
    }
    this.commit({ notice: "syncing" });
    const result = await completeWorkflowSyncEnrollment({
      accountId: access.session.accountId,
      generated,
      keyVersion: access.accountLifecycle.syncKeyVersion ?? 0,
      confirmation,
      stateStore,
      fetcher: this.fetcher,
    });
    if (!result.ok) {
      this.commit({
        notice:
          result.error === "INVALID_RECOVERY_CODE"
            ? "invalid-recovery"
            : "error",
      });
      if (result.error === "REMOTE_KEY_EXISTS") {
        this.commit({ generated: null, confirmation: "" });
        await this.inspectRemote(access.session.accountId);
      }
      return;
    }
    this.commit({
      generated: null,
      confirmation: "",
      state: result.value,
      notice: "idle",
    });
    this.maybeAutoSync();
  }

  cancelEnrollment() {
    this.commit({ generated: null, confirmation: "", notice: "idle" });
  }

  setRecoveryCode(value: string) {
    this.commit({ recoveryCode: value });
  }

  async recover() {
    const { remote, recoveryCode, access } = this.state;
    const stateStore = this.store;
    if (
      !remote?.marker ||
      !stateStore ||
      !access?.ok ||
      !access.authenticated
    ) {
      return;
    }
    this.commit({ notice: "syncing" });
    const result = await recoverWorkflowSyncEnrollment({
      accountId: access.session.accountId,
      recoveryCode,
      marker: remote.marker,
      stateStore,
    });
    if (!result.ok) {
      this.commit({
        notice:
          result.error === "INVALID_RECOVERY_CODE"
            ? "invalid-recovery"
            : "error",
      });
      return;
    }
    this.commit({
      recoveryCode: "",
      state: result.value,
      notice: "idle",
    });
    this.maybeAutoSync();
  }

  async resolveConflict(
    choice: WorkflowSyncConflictChoice,
    copySuffix?: string,
  ) {
    const { conflict, state } = this.state;
    const stateStore = this.store;
    const workflowStore = this.ports.workflowStore;
    if (!conflict || !state || !stateStore || !workflowStore) return;
    this.commit({ notice: "syncing" });
    const result = await resolveWorkflowSyncConflict({
      choice,
      state,
      conflict,
      stateStore,
      workflowStore,
      fetcher: this.fetcher,
      ...(copySuffix === undefined ? {} : { copySuffix }),
    });
    if (!result.ok) {
      this.commit({ state: result.state, notice: "error" });
      return;
    }
    this.commit({
      state: result.state,
      conflict: null,
      notice: "synced",
    });
    this.maybeAutoSync();
    await this.ports.onWorkflowsChanged();
  }
}

export function createWorkflowSyncPanelController(
  ports: WorkflowSyncPanelControllerPorts,
): WorkflowSyncPanelController {
  return new WorkflowSyncPanelControllerImpl(ports);
}
