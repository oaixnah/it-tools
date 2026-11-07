import { IDBFactory } from "fake-indexeddb";
import { afterEach, describe, expect, it } from "vitest";

import {
  createSavedWorkflowStore,
  MemorySavedWorkflowStore,
  savedWorkflowDatabaseName,
} from "./saved-workflow-storage";
import {
  createSavedWorkflow,
  savedWorkflowMaximumRecords,
  type SavedWorkflow,
} from "./saved-workflows";

const originalIndexedDb = globalThis.indexedDB;

afterEach(() => {
  Object.defineProperty(globalThis, "indexedDB", {
    configurable: true,
    value: originalIndexedDb,
  });
});

function idFor(index: number) {
  return `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`;
}

function workflow(index: number, updatedAt = index) {
  let step = index * 10 + 1;
  const result = createSavedWorkflow(
    `Workflow ${index}`,
    ["json-formatter", "yaml-formatter"],
    {
      id: idFor(index),
      createId: () => idFor(step++),
      now: updatedAt,
      createdAt: index,
    },
  );
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

describe("saved workflow storage", () => {
  it("stores, updates, sorts, removes, and validates memory records", async () => {
    const store = new MemorySavedWorkflowStore();
    expect(await store.writeWorkflow(workflow(1))).toMatchObject({ ok: true });
    expect(await store.writeWorkflow(workflow(2))).toMatchObject({ ok: true });
    await store.writeWorkflow({
      ...workflow(1),
      name: "Updated",
      updatedAt: 3,
    });
    expect((await store.listWorkflows()).map(({ name }) => name)).toEqual([
      "Updated",
      "Workflow 2",
    ]);
    expect(
      await store.writeWorkflow({
        ...workflow(3),
        input: "forbidden",
      } as SavedWorkflow),
    ).toEqual({ ok: false, reason: "invalid" });
    await store.removeWorkflow(idFor(1));
    expect(await store.listWorkflows()).toHaveLength(1);
    store.close();
  });

  it("enforces the workflow count without blocking updates", async () => {
    const store = new MemorySavedWorkflowStore();
    for (let index = 1; index <= savedWorkflowMaximumRecords; index += 1) {
      expect((await store.writeWorkflow(workflow(index))).ok).toBe(true);
    }
    expect(await store.writeWorkflow(workflow(99))).toEqual({
      ok: false,
      reason: "limit",
    });
    expect(
      (await store.writeWorkflow({ ...workflow(1), updatedAt: 100 })).ok,
    ).toBe(true);
  });

  it("persists strictly validated records in a separate IndexedDB", async () => {
    Object.defineProperty(globalThis, "indexedDB", {
      configurable: true,
      value: new IDBFactory(),
    });
    const store = await createSavedWorkflowStore();
    expect(store.persistent).toBe(true);
    expect(await store.writeWorkflow(workflow(1))).toMatchObject({ ok: true });
    expect(await store.listWorkflows()).toMatchObject([{ name: "Workflow 1" }]);
    await store.removeWorkflow(idFor(1));
    expect(await store.listWorkflows()).toEqual([]);
    store.close();

    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.deleteDatabase(savedWorkflowDatabaseName);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  });

  it("falls back to session memory when IndexedDB is missing or blocked", async () => {
    Object.defineProperty(globalThis, "indexedDB", {
      configurable: true,
      value: undefined,
    });
    expect((await createSavedWorkflowStore()).persistent).toBe(false);
    Object.defineProperty(globalThis, "indexedDB", {
      configurable: true,
      value: {
        open: () => {
          throw new Error("blocked");
        },
      },
    });
    expect((await createSavedWorkflowStore()).persistent).toBe(false);
  });
});
