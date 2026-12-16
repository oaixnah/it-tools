import { IDBFactory } from "fake-indexeddb";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  createIndexedDbStore,
  openIndexedDbDatabase,
  requestResult,
  transactionDone,
} from "./indexeddb";

const originalIndexedDb = globalThis.indexedDB;

afterEach(() => {
  Object.defineProperty(globalThis, "indexedDB", {
    configurable: true,
    value: originalIndexedDb,
  });
});

describe("workspace IndexedDB primitives", () => {
  it("opens a versioned database and runs upgrade callbacks once", async () => {
    Object.defineProperty(globalThis, "indexedDB", {
      configurable: true,
      value: new IDBFactory(),
    });
    let upgrades = 0;
    const database = await openIndexedDbDatabase({
      name: "it-tools-helper-test",
      version: 1,
      upgrade: (opened) => {
        upgrades += 1;
        opened.createObjectStore("items", { keyPath: "id" });
      },
    });
    expect(upgrades).toBe(1);
    expect([...database.objectStoreNames]).toEqual(["items"]);
    database.close();
  });

  it("reads requests, waits for transactions, and maps error fallbacks", async () => {
    const successRequest = {} as IDBRequest<string>;
    const success = requestResult(successRequest);
    successRequest.onsuccess?.(new Event("success"));
    await expect(success).resolves.toBeUndefined();

    const failedRequest = { error: null } as unknown as IDBRequest<string>;
    const failed = requestResult(failedRequest, { request: "request failed" });
    failedRequest.onerror?.(new Event("error"));
    await expect(failed).rejects.toThrow("request failed");

    const transaction = {
      error: null,
    } as unknown as IDBTransaction;
    const completed = transactionDone(transaction);
    transaction.oncomplete?.(new Event("complete"));
    await expect(completed).resolves.toBeUndefined();

    const aborted = { error: null } as unknown as IDBTransaction;
    const abortedDone = transactionDone(aborted, { aborted: "aborted" });
    aborted.onabort?.(new Event("abort"));
    await expect(abortedDone).rejects.toThrow("aborted");
  });

  it("creates persistent stores and falls back when IndexedDB is blocked", async () => {
    Object.defineProperty(globalThis, "indexedDB", {
      configurable: true,
      value: new IDBFactory(),
    });
    type FakeStore = { persistent: boolean; database?: IDBDatabase };
    const create = vi.fn((database: IDBDatabase): FakeStore => ({
      persistent: true,
      database,
    }));
    const fallback = vi.fn((): FakeStore => ({ persistent: false }));
    const created = await createIndexedDbStore<FakeStore>({
      open: () =>
        openIndexedDbDatabase({
          name: "it-tools-helper-fallback-test",
          version: 1,
          upgrade: () => {},
        }),
      create,
      fallback,
    });
    expect(created.persistent).toBe(true);
    expect(fallback).not.toHaveBeenCalled();
    created.database?.close();

    Object.defineProperty(globalThis, "indexedDB", {
      configurable: true,
      value: undefined,
    });
    await expect(
      createIndexedDbStore({ open: vi.fn(), create, fallback }),
    ).resolves.toEqual({ persistent: false });

    Object.defineProperty(globalThis, "indexedDB", {
      configurable: true,
      value: {
        open: () => {
          throw new Error("blocked");
        },
      },
    });
    await expect(
      createIndexedDbStore({
        open: () =>
          openIndexedDbDatabase({
            name: "it-tools-helper-blocked-test",
            version: 1,
            upgrade: () => {},
          }),
        create,
        fallback,
      }),
    ).resolves.toEqual({ persistent: false });
  });
});
