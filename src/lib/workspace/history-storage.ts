import type { ToolSlug } from "@/lib/tools/registry";
import type { ToolSensitivity } from "@/lib/tools/types";

export const historyDatabaseName = "it-tools-history";
export const historyDatabaseVersion = 1;
export const historyRecordVersion = 1;
export const historyPerToolLimit = 20;
export const historyGlobalLimit = 100;
export const historyRecordByteLimit = 256 * 1024;
export const historyTotalByteLimit = 10 * 1024 * 1024;

const recordStoreName = "records";
const settingsStoreName = "settings";

export interface ToolHistorySnapshot {
  version: 1 | 2;
  kind: string;
  state: unknown;
}

export interface ToolHistorySummary {
  label: string;
  detail: string;
}

export interface ToolHistoryRecord {
  version: 1;
  id: string;
  toolSlug: ToolSlug;
  action: string;
  completedAt: number;
  sensitivity: ToolSensitivity;
  sizeBytes: number;
  summary: ToolHistorySummary;
  snapshot: ToolHistorySnapshot;
}

export interface ToolHistorySetting {
  toolSlug: ToolSlug;
  enabled: boolean;
}

export type HistoryWriteResult =
  | { ok: true; record: ToolHistoryRecord }
  | { ok: false; reason: "too-large" | "unavailable" };

export interface HistoryStore {
  readonly persistent: boolean;
  list(toolSlug: ToolSlug): Promise<ToolHistoryRecord[]>;
  write(
    record: Omit<ToolHistoryRecord, "version" | "sizeBytes">,
  ): Promise<HistoryWriteResult>;
  remove(id: string): Promise<void>;
  clear(toolSlug: ToolSlug): Promise<void>;
  getSetting(toolSlug: ToolSlug): Promise<ToolHistorySetting | undefined>;
  setSetting(setting: ToolHistorySetting): Promise<void>;
  close(): void;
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

function serializedBytes(value: unknown) {
  return new TextEncoder().encode(JSON.stringify(value)).byteLength;
}

function isHistoryRecord(value: unknown): value is ToolHistoryRecord {
  if (!value || typeof value !== "object") return false;
  const item = value as Partial<ToolHistoryRecord>;
  return (
    item.version === historyRecordVersion &&
    typeof item.id === "string" &&
    typeof item.toolSlug === "string" &&
    typeof item.action === "string" &&
    typeof item.completedAt === "number" &&
    Number.isFinite(item.completedAt) &&
    typeof item.sizeBytes === "number" &&
    (item.snapshot?.version === 1 || item.snapshot?.version === 2) &&
    typeof item.snapshot.kind === "string" &&
    typeof item.summary?.label === "string" &&
    typeof item.summary.detail === "string"
  );
}

function sortNewest(records: ToolHistoryRecord[]) {
  return records.sort((left, right) => right.completedAt - left.completedAt);
}

function recordWithSize(
  record: Omit<ToolHistoryRecord, "version" | "sizeBytes">,
): ToolHistoryRecord {
  const candidate = {
    ...record,
    version: historyRecordVersion,
    sizeBytes: 0,
  } satisfies ToolHistoryRecord;
  return { ...candidate, sizeBytes: serializedBytes(candidate) };
}

function recordsToEvict(records: ToolHistoryRecord[]) {
  const newest = sortNewest([...records]);
  const keep = new Set<string>();
  const perToolCounts = new Map<ToolSlug, number>();
  let totalBytes = 0;
  for (const record of newest) {
    const toolCount = perToolCounts.get(record.toolSlug) ?? 0;
    if (
      keep.size >= historyGlobalLimit ||
      toolCount >= historyPerToolLimit ||
      totalBytes + record.sizeBytes > historyTotalByteLimit
    ) {
      continue;
    }
    keep.add(record.id);
    perToolCounts.set(record.toolSlug, toolCount + 1);
    totalBytes += record.sizeBytes;
  }
  return records
    .filter((record) => !keep.has(record.id))
    .map((record) => record.id);
}

export class MemoryHistoryStore implements HistoryStore {
  readonly persistent = false;
  private records = new Map<string, ToolHistoryRecord>();
  private settings = new Map<ToolSlug, ToolHistorySetting>();

  async list(toolSlug: ToolSlug) {
    return sortNewest(
      [...this.records.values()].filter(
        (record) => record.toolSlug === toolSlug,
      ),
    );
  }

  async write(record: Omit<ToolHistoryRecord, "version" | "sizeBytes">) {
    const next = recordWithSize(record);
    if (next.sizeBytes > historyRecordByteLimit) {
      return { ok: false, reason: "too-large" } as const;
    }
    this.records.set(next.id, next);
    for (const id of recordsToEvict([...this.records.values()])) {
      this.records.delete(id);
    }
    return { ok: true, record: next } as const;
  }

  async remove(id: string) {
    this.records.delete(id);
  }

  async clear(toolSlug: ToolSlug) {
    for (const [id, record] of this.records) {
      if (record.toolSlug === toolSlug) this.records.delete(id);
    }
  }

  async getSetting(toolSlug: ToolSlug) {
    return this.settings.get(toolSlug);
  }

  async setSetting(setting: ToolHistorySetting) {
    this.settings.set(setting.toolSlug, setting);
  }

  close() {}
}

class IndexedDbHistoryStore implements HistoryStore {
  readonly persistent = true;

  constructor(private readonly database: IDBDatabase) {}

  async list(toolSlug: ToolSlug) {
    const transaction = this.database.transaction(recordStoreName, "readonly");
    const index = transaction.objectStore(recordStoreName).index("toolSlug");
    const values = await requestResult(index.getAll(toolSlug));
    await transactionDone(transaction);
    return sortNewest(values.filter(isHistoryRecord));
  }

  async write(record: Omit<ToolHistoryRecord, "version" | "sizeBytes">) {
    const next = recordWithSize(record);
    if (next.sizeBytes > historyRecordByteLimit) {
      return { ok: false, reason: "too-large" } as const;
    }
    const transaction = this.database.transaction(recordStoreName, "readwrite");
    const store = transaction.objectStore(recordStoreName);
    store.put(next);
    const values = await requestResult(store.getAll());
    const records = values.filter(isHistoryRecord);
    if (!records.some((item) => item.id === next.id)) records.push(next);
    for (const id of recordsToEvict(records)) store.delete(id);
    await transactionDone(transaction);
    return { ok: true, record: next } as const;
  }

  async remove(id: string) {
    const transaction = this.database.transaction(recordStoreName, "readwrite");
    transaction.objectStore(recordStoreName).delete(id);
    await transactionDone(transaction);
  }

  async clear(toolSlug: ToolSlug) {
    const records = await this.list(toolSlug);
    const transaction = this.database.transaction(recordStoreName, "readwrite");
    const store = transaction.objectStore(recordStoreName);
    for (const record of records) store.delete(record.id);
    await transactionDone(transaction);
  }

  async getSetting(toolSlug: ToolSlug) {
    const transaction = this.database.transaction(
      settingsStoreName,
      "readonly",
    );
    const value = await requestResult(
      transaction.objectStore(settingsStoreName).get(toolSlug),
    );
    await transactionDone(transaction);
    if (!value || typeof value !== "object") return undefined;
    const setting = value as Partial<ToolHistorySetting>;
    return typeof setting.enabled === "boolean"
      ? { toolSlug, enabled: setting.enabled }
      : undefined;
  }

  async setSetting(setting: ToolHistorySetting) {
    const transaction = this.database.transaction(
      settingsStoreName,
      "readwrite",
    );
    transaction.objectStore(settingsStoreName).put(setting);
    await transactionDone(transaction);
  }

  close() {
    this.database.close();
  }
}

async function openHistoryDatabase() {
  const request = indexedDB.open(historyDatabaseName, historyDatabaseVersion);
  request.onupgradeneeded = () => {
    const database = request.result;
    if (!database.objectStoreNames.contains(recordStoreName)) {
      const records = database.createObjectStore(recordStoreName, {
        keyPath: "id",
      });
      records.createIndex("toolSlug", "toolSlug", { unique: false });
      records.createIndex("completedAt", "completedAt", { unique: false });
    }
    if (!database.objectStoreNames.contains(settingsStoreName)) {
      database.createObjectStore(settingsStoreName, { keyPath: "toolSlug" });
    }
  };
  return requestResult(request);
}

const sessionHistoryStore = new MemoryHistoryStore();

export function getSessionHistoryStore() {
  return sessionHistoryStore;
}

export async function createHistoryStore(): Promise<HistoryStore> {
  if (typeof indexedDB === "undefined") return sessionHistoryStore;
  try {
    return new IndexedDbHistoryStore(await openHistoryDatabase());
  } catch {
    return sessionHistoryStore;
  }
}
