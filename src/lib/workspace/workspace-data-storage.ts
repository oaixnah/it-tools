import type { ToolSlug } from "@/lib/tools/registry";

export const workspaceDataDatabaseName = "it-tools-workspace-data";
export const workspaceDataDatabaseVersion = 1;
export const workspaceDataRecordVersion = 1;
export const workspaceDraftByteLimit = 256 * 1024;
export const workspaceDraftTotalByteLimit = 10 * 1024 * 1024;
export const workspacePresetLimit = 20;
export const workspacePresetNameLimit = 60;

const draftStoreName = "drafts";
const presetStoreName = "presets";
const settingStoreName = "settings";

export interface WorkspaceDraft {
  version: 1;
  toolSlug: ToolSlug;
  adapterVersion: number;
  text: string;
  updatedAt: number;
  sizeBytes: number;
}

export interface WorkspacePreset {
  version: 1;
  id: string;
  toolSlug: ToolSlug;
  name: string;
  kind: string;
  adapterVersion: number;
  state: unknown;
  updatedAt: number;
}

export interface WorkspaceDraftSetting {
  toolSlug: ToolSlug;
  enabled: boolean;
}

export type WorkspaceDraftWriteResult =
  | { ok: true; draft: WorkspaceDraft }
  | { ok: false; reason: "too-large" | "unavailable" };

export type WorkspacePresetWriteResult =
  | { ok: true; preset: WorkspacePreset }
  | { ok: false; reason: "duplicate" | "limit" | "invalid" | "unavailable" };

export interface WorkspaceDataStore {
  readonly persistent: boolean;
  getDraft(toolSlug: ToolSlug): Promise<WorkspaceDraft | undefined>;
  writeDraft(
    draft: Omit<WorkspaceDraft, "version" | "sizeBytes">,
  ): Promise<WorkspaceDraftWriteResult>;
  deleteDraft(toolSlug: ToolSlug): Promise<void>;
  getSetting(toolSlug: ToolSlug): Promise<WorkspaceDraftSetting | undefined>;
  setSetting(setting: WorkspaceDraftSetting): Promise<void>;
  listPresets(toolSlug: ToolSlug): Promise<WorkspacePreset[]>;
  writePreset(
    preset: Omit<WorkspacePreset, "version">,
  ): Promise<WorkspacePresetWriteResult>;
  removePreset(id: string): Promise<void>;
  close(): void;
}

function serializedBytes(value: unknown) {
  return new TextEncoder().encode(JSON.stringify(value)).byteLength;
}

export function normalizePresetName(name: string) {
  return name.trim();
}

export function isValidPresetName(name: string) {
  const normalized = normalizePresetName(name);
  return normalized.length > 0 && normalized.length <= workspacePresetNameLimit;
}

export function createWorkspaceDraft(
  draft: Omit<WorkspaceDraft, "version" | "sizeBytes">,
): WorkspaceDraft {
  const candidate = {
    ...draft,
    version: workspaceDataRecordVersion,
    sizeBytes: 0,
  } satisfies WorkspaceDraft;
  return { ...candidate, sizeBytes: serializedBytes(candidate) };
}

export function isWorkspaceDraft(value: unknown): value is WorkspaceDraft {
  if (!value || typeof value !== "object") return false;
  const draft = value as Partial<WorkspaceDraft>;
  return (
    draft.version === workspaceDataRecordVersion &&
    typeof draft.toolSlug === "string" &&
    typeof draft.adapterVersion === "number" &&
    typeof draft.text === "string" &&
    typeof draft.updatedAt === "number" &&
    Number.isFinite(draft.updatedAt) &&
    typeof draft.sizeBytes === "number"
  );
}

export function isWorkspacePreset(value: unknown): value is WorkspacePreset {
  if (!value || typeof value !== "object") return false;
  const preset = value as Partial<WorkspacePreset>;
  return (
    preset.version === workspaceDataRecordVersion &&
    typeof preset.id === "string" &&
    typeof preset.toolSlug === "string" &&
    isValidPresetName(preset.name ?? "") &&
    typeof preset.kind === "string" &&
    typeof preset.adapterVersion === "number" &&
    typeof preset.updatedAt === "number" &&
    Number.isFinite(preset.updatedAt)
  );
}

function newestPresets(presets: WorkspacePreset[]) {
  return presets.sort((left, right) => right.updatedAt - left.updatedAt);
}

export class MemoryWorkspaceDataStore implements WorkspaceDataStore {
  readonly persistent = false;
  private drafts = new Map<ToolSlug, WorkspaceDraft>();
  private settings = new Map<ToolSlug, WorkspaceDraftSetting>();
  private presets = new Map<string, WorkspacePreset>();

  async getDraft(toolSlug: ToolSlug) {
    return this.drafts.get(toolSlug);
  }

  async writeDraft(draft: Omit<WorkspaceDraft, "version" | "sizeBytes">) {
    const next = createWorkspaceDraft(draft);
    if (next.sizeBytes > workspaceDraftByteLimit) {
      return { ok: false, reason: "too-large" } as const;
    }
    this.drafts.set(next.toolSlug, next);
    const drafts = [...this.drafts.values()].sort(
      (left, right) => right.updatedAt - left.updatedAt,
    );
    let total = 0;
    for (const item of drafts) {
      total += item.sizeBytes;
      if (total > workspaceDraftTotalByteLimit)
        this.drafts.delete(item.toolSlug);
    }
    return { ok: true, draft: next } as const;
  }

  async deleteDraft(toolSlug: ToolSlug) {
    this.drafts.delete(toolSlug);
  }

  async getSetting(toolSlug: ToolSlug) {
    return this.settings.get(toolSlug);
  }

  async setSetting(setting: WorkspaceDraftSetting) {
    this.settings.set(setting.toolSlug, setting);
  }

  async listPresets(toolSlug: ToolSlug) {
    return newestPresets(
      [...this.presets.values()].filter(
        (preset) => preset.toolSlug === toolSlug,
      ),
    );
  }

  async writePreset(preset: Omit<WorkspacePreset, "version">) {
    const name = normalizePresetName(preset.name);
    if (!isValidPresetName(name))
      return { ok: false, reason: "invalid" } as const;
    const existing = await this.listPresets(preset.toolSlug);
    if (
      existing.some(
        (item) =>
          item.id !== preset.id &&
          item.name.toLocaleLowerCase() === name.toLocaleLowerCase(),
      )
    ) {
      return { ok: false, reason: "duplicate" } as const;
    }
    if (
      !this.presets.has(preset.id) &&
      existing.length >= workspacePresetLimit
    ) {
      return { ok: false, reason: "limit" } as const;
    }
    const next = {
      ...preset,
      name,
      version: workspaceDataRecordVersion,
    } satisfies WorkspacePreset;
    this.presets.set(next.id, next);
    return { ok: true, preset: next } as const;
  }

  async removePreset(id: string) {
    this.presets.delete(id);
  }

  close() {}
}

function requestResult<T>(request: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("IndexedDB request failed."));
  });
}

function transactionDone(transaction: IDBTransaction) {
  return new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () =>
      reject(transaction.error ?? new Error("IndexedDB transaction failed."));
    transaction.onabort = () =>
      reject(transaction.error ?? new Error("IndexedDB transaction aborted."));
  });
}

class IndexedDbWorkspaceDataStore implements WorkspaceDataStore {
  readonly persistent = true;

  constructor(private readonly database: IDBDatabase) {}

  async getDraft(toolSlug: ToolSlug) {
    const transaction = this.database.transaction(draftStoreName, "readonly");
    const value = await requestResult(
      transaction.objectStore(draftStoreName).get(toolSlug),
    );
    await transactionDone(transaction);
    return isWorkspaceDraft(value) ? value : undefined;
  }

  async writeDraft(draft: Omit<WorkspaceDraft, "version" | "sizeBytes">) {
    const next = createWorkspaceDraft(draft);
    if (next.sizeBytes > workspaceDraftByteLimit) {
      return { ok: false, reason: "too-large" } as const;
    }
    const transaction = this.database.transaction(draftStoreName, "readwrite");
    const store = transaction.objectStore(draftStoreName);
    store.put(next);
    const values = await requestResult(store.getAll());
    const drafts = values
      .filter(isWorkspaceDraft)
      .sort((left, right) => right.updatedAt - left.updatedAt);
    let total = 0;
    for (const item of drafts) {
      total += item.sizeBytes;
      if (total > workspaceDraftTotalByteLimit) store.delete(item.toolSlug);
    }
    await transactionDone(transaction);
    return { ok: true, draft: next } as const;
  }

  async deleteDraft(toolSlug: ToolSlug) {
    const transaction = this.database.transaction(draftStoreName, "readwrite");
    transaction.objectStore(draftStoreName).delete(toolSlug);
    await transactionDone(transaction);
  }

  async getSetting(toolSlug: ToolSlug) {
    const transaction = this.database.transaction(settingStoreName, "readonly");
    const value = await requestResult(
      transaction.objectStore(settingStoreName).get(toolSlug),
    );
    await transactionDone(transaction);
    if (!value || typeof value !== "object") return undefined;
    const setting = value as Partial<WorkspaceDraftSetting>;
    return typeof setting.enabled === "boolean"
      ? { toolSlug, enabled: setting.enabled }
      : undefined;
  }

  async setSetting(setting: WorkspaceDraftSetting) {
    const transaction = this.database.transaction(
      settingStoreName,
      "readwrite",
    );
    transaction.objectStore(settingStoreName).put(setting);
    await transactionDone(transaction);
  }

  async listPresets(toolSlug: ToolSlug) {
    const transaction = this.database.transaction(presetStoreName, "readonly");
    const values = await requestResult(
      transaction
        .objectStore(presetStoreName)
        .index("toolSlug")
        .getAll(toolSlug),
    );
    await transactionDone(transaction);
    return newestPresets(values.filter(isWorkspacePreset));
  }

  async writePreset(preset: Omit<WorkspacePreset, "version">) {
    const name = normalizePresetName(preset.name);
    if (!isValidPresetName(name))
      return { ok: false, reason: "invalid" } as const;
    const existing = await this.listPresets(preset.toolSlug);
    if (
      existing.some(
        (item) =>
          item.id !== preset.id &&
          item.name.toLocaleLowerCase() === name.toLocaleLowerCase(),
      )
    ) {
      return { ok: false, reason: "duplicate" } as const;
    }
    if (
      !existing.some((item) => item.id === preset.id) &&
      existing.length >= workspacePresetLimit
    ) {
      return { ok: false, reason: "limit" } as const;
    }
    const next = {
      ...preset,
      name,
      version: workspaceDataRecordVersion,
    } satisfies WorkspacePreset;
    const transaction = this.database.transaction(presetStoreName, "readwrite");
    transaction.objectStore(presetStoreName).put(next);
    await transactionDone(transaction);
    return { ok: true, preset: next } as const;
  }

  async removePreset(id: string) {
    const transaction = this.database.transaction(presetStoreName, "readwrite");
    transaction.objectStore(presetStoreName).delete(id);
    await transactionDone(transaction);
  }

  close() {
    this.database.close();
  }
}

async function openWorkspaceDataDatabase() {
  const request = indexedDB.open(
    workspaceDataDatabaseName,
    workspaceDataDatabaseVersion,
  );
  request.onupgradeneeded = () => {
    const database = request.result;
    if (!database.objectStoreNames.contains(draftStoreName)) {
      database.createObjectStore(draftStoreName, { keyPath: "toolSlug" });
    }
    if (!database.objectStoreNames.contains(presetStoreName)) {
      const presets = database.createObjectStore(presetStoreName, {
        keyPath: "id",
      });
      presets.createIndex("toolSlug", "toolSlug", { unique: false });
    }
    if (!database.objectStoreNames.contains(settingStoreName)) {
      database.createObjectStore(settingStoreName, { keyPath: "toolSlug" });
    }
  };
  return requestResult(request);
}

const sessionWorkspaceDataStore = new MemoryWorkspaceDataStore();

export function getSessionWorkspaceDataStore() {
  return sessionWorkspaceDataStore;
}

export async function createWorkspaceDataStore(): Promise<WorkspaceDataStore> {
  if (typeof indexedDB === "undefined") return sessionWorkspaceDataStore;
  try {
    return new IndexedDbWorkspaceDataStore(await openWorkspaceDataDatabase());
  } catch {
    return sessionWorkspaceDataStore;
  }
}
