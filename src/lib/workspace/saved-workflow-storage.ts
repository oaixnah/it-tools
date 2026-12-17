import {
  createIndexedDbStore,
  openIndexedDbDatabase,
  requestResult,
  transactionDone,
} from "./indexeddb";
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

function openSavedWorkflowDatabase() {
  return openIndexedDbDatabase({
    name: savedWorkflowDatabaseName,
    version: savedWorkflowDatabaseVersion,
    upgrade: (database) => {
      if (!database.objectStoreNames.contains(workflowStoreName)) {
        database.createObjectStore(workflowStoreName, { keyPath: "id" });
      }
    },
  });
}

const sessionSavedWorkflowStore = new MemorySavedWorkflowStore();

export function getSessionSavedWorkflowStore() {
  return sessionSavedWorkflowStore;
}

export async function createSavedWorkflowStore(): Promise<SavedWorkflowStore> {
  return createIndexedDbStore<SavedWorkflowStore>({
    open: openSavedWorkflowDatabase,
    create: (database) => new IndexedDbSavedWorkflowStore(database),
    fallback: () => sessionSavedWorkflowStore,
  });
}
