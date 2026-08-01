import {
  isSavedWorkflow,
  savedWorkflowMaximumRecords,
  validateSavedWorkflow,
  type SavedWorkflow,
} from "./saved-workflows";

export const savedWorkflowDatabaseName = "it-tools-saved-workflows";
export const savedWorkflowDatabaseVersion = 1;
const workflowStoreName = "workflows";

export type SavedWorkflowWriteResult =
  | { ok: true; workflow: SavedWorkflow }
  | { ok: false; reason: "invalid" | "limit" | "unavailable" };

export interface SavedWorkflowStore {
  readonly persistent: boolean;
  listWorkflows(): Promise<SavedWorkflow[]>;
  writeWorkflow(workflow: SavedWorkflow): Promise<SavedWorkflowWriteResult>;
  removeWorkflow(id: string): Promise<void>;
  close(): void;
}

function newestFirst(workflows: SavedWorkflow[]) {
  return workflows.sort((left, right) => right.updatedAt - left.updatedAt);
}

export class MemorySavedWorkflowStore implements SavedWorkflowStore {
  readonly persistent = false;
  private workflows = new Map<string, SavedWorkflow>();

  async listWorkflows() {
    return newestFirst([...this.workflows.values()]);
  }

  async writeWorkflow(workflow: SavedWorkflow) {
    const validated = validateSavedWorkflow(workflow);
    if (!validated.ok) return { ok: false, reason: "invalid" } as const;
    if (
      !this.workflows.has(workflow.id) &&
      this.workflows.size >= savedWorkflowMaximumRecords
    ) {
      return { ok: false, reason: "limit" } as const;
    }
    this.workflows.set(workflow.id, validated.value);
    return { ok: true, workflow: validated.value } as const;
  }

  async removeWorkflow(id: string) {
    this.workflows.delete(id);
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

class IndexedDbSavedWorkflowStore implements SavedWorkflowStore {
  readonly persistent = true;

  constructor(private readonly database: IDBDatabase) {}

  async listWorkflows() {
    const transaction = this.database.transaction(
      workflowStoreName,
      "readonly",
    );
    const values = await requestResult(
      transaction.objectStore(workflowStoreName).getAll(),
    );
    await transactionDone(transaction);
    return newestFirst(values.filter(isSavedWorkflow));
  }

  async writeWorkflow(workflow: SavedWorkflow) {
    const validated = validateSavedWorkflow(workflow);
    if (!validated.ok) return { ok: false, reason: "invalid" } as const;
    const transaction = this.database.transaction(
      workflowStoreName,
      "readwrite",
    );
    const store = transaction.objectStore(workflowStoreName);
    const existing = await requestResult(store.get(workflow.id));
    if (!isSavedWorkflow(existing)) {
      const count = await requestResult(store.count());
      if (count >= savedWorkflowMaximumRecords) {
        transaction.abort();
        try {
          await transactionDone(transaction);
        } catch {
          // The intentional abort keeps the database unchanged.
        }
        return { ok: false, reason: "limit" } as const;
      }
    }
    store.put(validated.value);
    await transactionDone(transaction);
    return { ok: true, workflow: validated.value } as const;
  }

  async removeWorkflow(id: string) {
    const transaction = this.database.transaction(
      workflowStoreName,
      "readwrite",
    );
    transaction.objectStore(workflowStoreName).delete(id);
    await transactionDone(transaction);
  }

  close() {
    this.database.close();
  }
}

async function openSavedWorkflowDatabase() {
  const request = indexedDB.open(
    savedWorkflowDatabaseName,
    savedWorkflowDatabaseVersion,
  );
  request.onupgradeneeded = () => {
    if (!request.result.objectStoreNames.contains(workflowStoreName)) {
      request.result.createObjectStore(workflowStoreName, { keyPath: "id" });
    }
  };
  return requestResult(request);
}

const sessionSavedWorkflowStore = new MemorySavedWorkflowStore();

export function getSessionSavedWorkflowStore() {
  return sessionSavedWorkflowStore;
}

export async function createSavedWorkflowStore(): Promise<SavedWorkflowStore> {
  if (typeof indexedDB === "undefined") return sessionSavedWorkflowStore;
  try {
    return new IndexedDbSavedWorkflowStore(await openSavedWorkflowDatabase());
  } catch {
    return sessionSavedWorkflowStore;
  }
}
