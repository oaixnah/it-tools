import {
  createWorkflowSyncTombstone,
  type WorkflowSyncRecord,
} from "@/lib/pro/contracts";
import {
  decryptSavedWorkflowFromSync,
  encryptSavedWorkflowForSync,
} from "@/lib/pro/workflow-sync-crypto";
import {
  getWorkflowSyncVerificationResourceId,
  isWorkflowSyncVerificationWorkflow,
} from "@/lib/pro/workflow-sync-verification";
import {
  createSavedWorkflow,
  getSavedWorkflowToolSlugs,
  savedWorkflowNameMaximumCharacters,
  type SavedWorkflow,
} from "@/lib/workspace/saved-workflows";
import {
  deleteEncryptedWorkflowSync,
  listWorkflowSync,
  putEncryptedWorkflowSync,
  type WorkflowSyncClientError,
} from "./client";
import type { SavedWorkflowSyncPort } from "./saved-workflow-port";
import type {
  WorkflowSyncAccountState,
  WorkflowSyncPendingOperation,
  WorkflowSyncResourceState,
  WorkflowSyncStateStore,
} from "./state-storage";

export type WorkflowSyncCoordinatorError =
  | "OFFLINE"
  | "ENTITLEMENT_REQUIRED"
  | "UNAVAILABLE"
  | "INVALID_REMOTE_DATA"
  | "KEY_MISMATCH"
  | "LOCAL_STORAGE_FAILED"
  | "LOCAL_LIMIT"
  | "STALE_WRITE";

export type WorkflowSyncConflictKind =
  | "local-edit-remote-edit"
  | "local-delete-remote-edit"
  | "local-edit-remote-delete";

export interface WorkflowSyncConflict {
  kind: WorkflowSyncConflictKind;
  resourceId: string;
  remoteRecord: WorkflowSyncRecord;
  remoteWorkflow: SavedWorkflow | null;
  localWorkflow: SavedWorkflow | null;
  nextCursor: string;
}

export type WorkflowSyncCoordinatorResult =
  | {
      ok: true;
      state: WorkflowSyncAccountState;
      conflict: WorkflowSyncConflict | null;
      changed: boolean;
    }
  | {
      ok: false;
      state: WorkflowSyncAccountState;
      error: WorkflowSyncCoordinatorError;
    };

type Fetcher = typeof fetch;

function mapClientError(
  result: WorkflowSyncClientError,
): WorkflowSyncCoordinatorError {
  if (result.error === "OFFLINE") return "OFFLINE";
  if (result.error === "ENTITLEMENT_REQUIRED") {
    return "ENTITLEMENT_REQUIRED";
  }
  if (result.error === "SYNC_CONFLICT") return "STALE_WRITE";
  return "UNAVAILABLE";
}

function replaceResource(
  state: WorkflowSyncAccountState,
  resource: WorkflowSyncResourceState,
) {
  return {
    ...state,
    resources: [
      ...state.resources.filter(
        ({ resourceId }) => resourceId !== resource.resourceId,
      ),
      resource,
    ],
  };
}

function replacePending(
  state: WorkflowSyncAccountState,
  pending: WorkflowSyncPendingOperation,
) {
  return {
    ...state,
    pending: [
      ...state.pending.filter(
        ({ item }) => item.resourceId !== pending.item.resourceId,
      ),
      pending,
    ],
  };
}

function removePending(state: WorkflowSyncAccountState, resourceId: string) {
  return {
    ...state,
    pending: state.pending.filter(({ item }) => item.resourceId !== resourceId),
  };
}

async function persist(
  store: WorkflowSyncStateStore,
  state: WorkflowSyncAccountState,
) {
  return (await store.writeState(state)) ? state : null;
}

async function sendPending(input: {
  state: WorkflowSyncAccountState;
  pending: WorkflowSyncPendingOperation;
  stateStore: WorkflowSyncStateStore;
  fetcher?: Fetcher;
}) {
  const { pending } = input;
  const result =
    pending.operation === "put" && pending.item.kind === "encrypted-workflow"
      ? await putEncryptedWorkflowSync(pending.item, {
          keyVersion: input.state.keyVersion,
          requestId: pending.requestId,
          ...(pending.preconditionEtag
            ? { etag: pending.preconditionEtag }
            : {}),
          fetcher: input.fetcher,
        })
      : pending.operation === "delete" &&
          pending.item.kind === "workflow-tombstone" &&
          pending.preconditionEtag
        ? await deleteEncryptedWorkflowSync(pending.item, {
            keyVersion: input.state.keyVersion,
            etag: pending.preconditionEtag,
            requestId: pending.requestId,
            fetcher: input.fetcher,
          })
        : ({ ok: false, error: "INVALID_RESPONSE", requestId: null } as const);
  if (!result.ok) {
    const state =
      result.error === "SYNC_CONFLICT"
        ? ((await persist(
            input.stateStore,
            removePending(input.state, pending.item.resourceId),
          )) ?? input.state)
        : input.state;
    return { ok: false as const, state, error: mapClientError(result) };
  }
  const next = replaceResource(
    removePending(input.state, pending.item.resourceId),
    {
      resourceId: pending.item.resourceId,
      etag: result.etag,
      remoteKind: pending.item.kind,
      localUpdatedAt:
        pending.item.kind === "encrypted-workflow"
          ? pending.item.updatedAt
          : null,
    },
  );
  const stored = await persist(input.stateStore, next);
  return stored
    ? { ok: true as const, state: stored }
    : {
        ok: false as const,
        state: input.state,
        error: "LOCAL_STORAGE_FAILED" as const,
      };
}

async function queueAndSend(input: {
  state: WorkflowSyncAccountState;
  stateStore: WorkflowSyncStateStore;
  pending: WorkflowSyncPendingOperation;
  fetcher?: Fetcher;
}) {
  const queued = replacePending(input.state, input.pending);
  const stored = await persist(input.stateStore, queued);
  if (!stored) {
    return {
      ok: false as const,
      state: input.state,
      error: "LOCAL_STORAGE_FAILED" as const,
    };
  }
  return sendPending({ ...input, state: stored });
}

function resourceMap(state: WorkflowSyncAccountState) {
  return new Map(
    state.resources.map((resource) => [resource.resourceId, resource]),
  );
}

async function applyRemote(input: {
  state: WorkflowSyncAccountState;
  record: WorkflowSyncRecord;
  nextCursor: string;
  stateStore: WorkflowSyncStateStore;
  workflowStore: SavedWorkflowSyncPort;
  local: Map<string, SavedWorkflow>;
}): Promise<WorkflowSyncCoordinatorResult> {
  const { item } = input.record;
  const metadata = resourceMap(input.state).get(item.resourceId) ?? null;
  const localWorkflow = input.local.get(item.resourceId) ?? null;
  if (metadata?.etag === input.record.etag) {
    const state = { ...input.state, cursor: input.nextCursor };
    const stored = await persist(input.stateStore, state);
    return stored
      ? { ok: true, state: stored, conflict: null, changed: false }
      : { ok: false, state: input.state, error: "LOCAL_STORAGE_FAILED" };
  }

  let remoteWorkflow: SavedWorkflow | null = null;
  if (item.kind === "encrypted-workflow") {
    const decrypted = await decryptSavedWorkflowFromSync(item, input.state.key);
    if (!decrypted.ok) {
      return { ok: false, state: input.state, error: "KEY_MISMATCH" };
    }
    remoteWorkflow = decrypted.value;
  }
  const localChanged = Boolean(
    localWorkflow &&
    (!metadata || metadata.localUpdatedAt !== localWorkflow.updatedAt),
  );
  const conflictKind =
    item.kind === "workflow-tombstone" && localChanged
      ? "local-edit-remote-delete"
      : item.kind === "encrypted-workflow" && metadata && !localWorkflow
        ? "local-delete-remote-edit"
        : item.kind === "encrypted-workflow" && localChanged
          ? "local-edit-remote-edit"
          : null;
  if (conflictKind) {
    return {
      ok: true,
      state: input.state,
      changed: false,
      conflict: {
        kind: conflictKind,
        resourceId: item.resourceId,
        remoteRecord: input.record,
        remoteWorkflow,
        localWorkflow,
        nextCursor: input.nextCursor,
      },
    };
  }

  if (remoteWorkflow) {
    const written = await input.workflowStore.writeWorkflow(remoteWorkflow);
    if (!written.ok) {
      return {
        ok: false,
        state: input.state,
        error:
          written.reason === "limit" ? "LOCAL_LIMIT" : "LOCAL_STORAGE_FAILED",
      };
    }
    input.local.set(remoteWorkflow.id, remoteWorkflow);
  } else if (localWorkflow) {
    await input.workflowStore.removeWorkflow(item.resourceId);
    input.local.delete(item.resourceId);
  }
  const next = replaceResource(
    { ...input.state, cursor: input.nextCursor },
    {
      resourceId: item.resourceId,
      etag: input.record.etag,
      remoteKind: item.kind,
      localUpdatedAt: remoteWorkflow?.updatedAt ?? null,
    },
  );
  const stored = await persist(input.stateStore, next);
  return stored
    ? { ok: true, state: stored, conflict: null, changed: true }
    : { ok: false, state: input.state, error: "LOCAL_STORAGE_FAILED" };
}

async function runSync(input: {
  state: WorkflowSyncAccountState;
  stateStore: WorkflowSyncStateStore;
  workflowStore: SavedWorkflowSyncPort;
  fetcher?: Fetcher;
  now: number;
  createId: () => string;
  staleRetry: boolean;
  writeAccess: boolean;
}): Promise<WorkflowSyncCoordinatorResult> {
  let state = input.state;
  let changed = false;
  for (const pending of input.writeAccess ? [...state.pending] : []) {
    const sent = await sendPending({
      state,
      pending,
      stateStore: input.stateStore,
      fetcher: input.fetcher,
    });
    state = sent.state;
    if (!sent.ok) {
      if (sent.error === "STALE_WRITE" && !input.staleRetry) {
        return runSync({ ...input, state, staleRetry: true });
      }
      return { ok: false, state, error: sent.error };
    }
    changed = true;
  }

  const local = new Map(
    (await input.workflowStore.listWorkflows()).map((workflow) => [
      workflow.id,
      workflow,
    ]),
  );
  const verificationId = getWorkflowSyncVerificationResourceId(state.accountId);
  if (!verificationId) {
    return { ok: false, state, error: "INVALID_REMOTE_DATA" };
  }
  for (let page = 0; page < 1024; page += 1) {
    const listed = await listWorkflowSync({
      cursor: state.cursor,
      limit: 1,
      fetcher: input.fetcher,
    });
    if (!listed.ok) {
      return { ok: false, state, error: mapClientError(listed) };
    }
    const record = listed.value.records[0];
    if (!record) {
      const complete = {
        ...state,
        cursor: listed.value.cursor,
        lastSyncedAt: input.now,
      };
      const stored = await persist(input.stateStore, complete);
      if (!stored) {
        return { ok: false, state, error: "LOCAL_STORAGE_FAILED" };
      }
      state = stored;
      break;
    }
    if (!listed.value.cursor) {
      return { ok: false, state, error: "INVALID_REMOTE_DATA" };
    }
    if (record.item.resourceId === verificationId) {
      if (record.item.kind !== "encrypted-workflow") {
        return { ok: false, state, error: "INVALID_REMOTE_DATA" };
      }
      const verification = await decryptSavedWorkflowFromSync(
        record.item,
        state.key,
      );
      if (
        !verification.ok ||
        !isWorkflowSyncVerificationWorkflow(verification.value, state.accountId)
      ) {
        return { ok: false, state, error: "KEY_MISMATCH" };
      }
      const next = { ...state, cursor: listed.value.cursor };
      const stored = await persist(input.stateStore, next);
      if (!stored) {
        return { ok: false, state, error: "LOCAL_STORAGE_FAILED" };
      }
      state = stored;
      continue;
    }
    const applied = await applyRemote({
      state,
      record,
      nextCursor: listed.value.cursor,
      stateStore: input.stateStore,
      workflowStore: input.workflowStore,
      local,
    });
    if (!applied.ok || applied.conflict) return applied;
    state = applied.state;
    changed ||= applied.changed;
  }

  if (!input.writeAccess) {
    return { ok: true, state, conflict: null, changed };
  }

  const metadata = resourceMap(state);
  for (const resource of state.resources) {
    if (
      resource.remoteKind !== "encrypted-workflow" ||
      local.has(resource.resourceId)
    ) {
      continue;
    }
    const tombstone = createWorkflowSyncTombstone({
      resourceId: resource.resourceId,
      ownerId: state.accountId,
      deviceId: state.deviceId,
      deletedAt: input.now,
    });
    if (!tombstone) {
      return { ok: false, state, error: "INVALID_REMOTE_DATA" };
    }
    const sent = await queueAndSend({
      state,
      stateStore: input.stateStore,
      pending: {
        requestId: input.createId(),
        operation: "delete",
        preconditionEtag: resource.etag,
        item: tombstone,
      },
      fetcher: input.fetcher,
    });
    state = sent.state;
    if (!sent.ok) {
      if (sent.error === "STALE_WRITE" && !input.staleRetry) {
        return runSync({ ...input, state, staleRetry: true });
      }
      return { ok: false, state, error: sent.error };
    }
    changed = true;
  }

  for (const workflow of local.values()) {
    const resource = metadata.get(workflow.id) ?? null;
    if (
      resource?.remoteKind === "encrypted-workflow" &&
      resource.localUpdatedAt === workflow.updatedAt
    ) {
      continue;
    }
    const encrypted = await encryptSavedWorkflowForSync(workflow, {
      ownerId: state.accountId,
      deviceId: state.deviceId,
      key: state.key,
      keyVersion: state.keyVersion,
      updatedAt: workflow.updatedAt,
    });
    if (!encrypted.ok) {
      return { ok: false, state, error: "LOCAL_STORAGE_FAILED" };
    }
    const sent = await queueAndSend({
      state,
      stateStore: input.stateStore,
      pending: {
        requestId: input.createId(),
        operation: "put",
        preconditionEtag: resource?.etag ?? null,
        item: encrypted.value,
      },
      fetcher: input.fetcher,
    });
    state = sent.state;
    if (!sent.ok) {
      if (sent.error === "STALE_WRITE" && !input.staleRetry) {
        return runSync({ ...input, state, staleRetry: true });
      }
      return { ok: false, state, error: sent.error };
    }
    changed = true;
  }
  return { ok: true, state, conflict: null, changed };
}

export function synchronizeSavedWorkflows(input: {
  state: WorkflowSyncAccountState;
  stateStore: WorkflowSyncStateStore;
  workflowStore: SavedWorkflowSyncPort;
  fetcher?: Fetcher;
  now?: number;
  createId?: () => string;
  writeAccess?: boolean;
}) {
  return runSync({
    ...input,
    now: input.now ?? Date.now(),
    createId: input.createId ?? (() => crypto.randomUUID()),
    staleRetry: false,
    writeAccess: input.writeAccess ?? true,
  });
}

function conflictCopyName(name: string, suffix: string) {
  const ending = ` (${suffix})`;
  return `${name.slice(0, savedWorkflowNameMaximumCharacters - ending.length)}${ending}`;
}

async function acceptRemote(input: {
  state: WorkflowSyncAccountState;
  conflict: WorkflowSyncConflict;
  stateStore: WorkflowSyncStateStore;
  workflowStore: SavedWorkflowSyncPort;
}) {
  const remote = input.conflict.remoteWorkflow;
  if (remote) {
    const written = await input.workflowStore.writeWorkflow(remote);
    if (!written.ok)
      return written.reason === "limit"
        ? "LOCAL_LIMIT"
        : "LOCAL_STORAGE_FAILED";
  } else {
    await input.workflowStore.removeWorkflow(input.conflict.resourceId);
  }
  const next = replaceResource(
    { ...input.state, cursor: input.conflict.nextCursor },
    {
      resourceId: input.conflict.resourceId,
      etag: input.conflict.remoteRecord.etag,
      remoteKind: input.conflict.remoteRecord.item.kind,
      localUpdatedAt: remote?.updatedAt ?? null,
    },
  );
  return (await persist(input.stateStore, next)) ?? "LOCAL_STORAGE_FAILED";
}

export async function resolveWorkflowSyncConflict(input: {
  choice: "local" | "remote" | "copy";
  state: WorkflowSyncAccountState;
  conflict: WorkflowSyncConflict;
  stateStore: WorkflowSyncStateStore;
  workflowStore: SavedWorkflowSyncPort;
  copySuffix?: string;
  fetcher?: Fetcher;
  createId?: () => string;
  now?: number;
}): Promise<WorkflowSyncCoordinatorResult> {
  const createId = input.createId ?? (() => crypto.randomUUID());
  const now = input.now ?? Date.now();
  if (input.choice === "copy") {
    const local = input.conflict.localWorkflow;
    if (!local) {
      return { ok: false, state: input.state, error: "INVALID_REMOTE_DATA" };
    }
    const duplicate = createSavedWorkflow(
      conflictCopyName(local.name, input.copySuffix ?? "conflict copy"),
      getSavedWorkflowToolSlugs(local),
      { createId, now },
    );
    if (!duplicate.ok) {
      return { ok: false, state: input.state, error: "LOCAL_STORAGE_FAILED" };
    }
    const written = await input.workflowStore.writeWorkflow(duplicate.value);
    if (!written.ok) {
      return {
        ok: false,
        state: input.state,
        error:
          written.reason === "limit" ? "LOCAL_LIMIT" : "LOCAL_STORAGE_FAILED",
      };
    }
  }
  if (input.choice === "remote" || input.choice === "copy") {
    const accepted = await acceptRemote(input);
    return typeof accepted === "string"
      ? { ok: false, state: input.state, error: accepted }
      : { ok: true, state: accepted, conflict: null, changed: true };
  }

  const local = input.conflict.localWorkflow;
  const item = local
    ? await encryptSavedWorkflowForSync(local, {
        ownerId: input.state.accountId,
        deviceId: input.state.deviceId,
        key: input.state.key,
        keyVersion: input.state.keyVersion,
        updatedAt: local.updatedAt,
      })
    : {
        ok: true as const,
        value: createWorkflowSyncTombstone({
          resourceId: input.conflict.resourceId,
          ownerId: input.state.accountId,
          deviceId: input.state.deviceId,
          deletedAt: now,
        }),
      };
  if (!item.ok || !item.value) {
    return { ok: false, state: input.state, error: "LOCAL_STORAGE_FAILED" };
  }
  const pending: WorkflowSyncPendingOperation = {
    requestId: createId(),
    operation: local ? "put" : "delete",
    preconditionEtag: input.conflict.remoteRecord.etag,
    item: item.value,
  };
  const sent = await queueAndSend({
    state: input.state,
    stateStore: input.stateStore,
    pending,
    fetcher: input.fetcher,
  });
  if (!sent.ok) return { ok: false, state: sent.state, error: sent.error };
  const advanced = { ...sent.state, cursor: input.conflict.nextCursor };
  const stored = await persist(input.stateStore, advanced);
  return stored
    ? { ok: true, state: stored, conflict: null, changed: true }
    : { ok: false, state: sent.state, error: "LOCAL_STORAGE_FAILED" };
}
