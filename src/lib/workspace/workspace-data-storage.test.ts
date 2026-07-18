import { IDBFactory } from "fake-indexeddb";
import { afterEach, describe, expect, it } from "vitest";

import type { ToolSlug } from "@/lib/tools/registry";
import {
  createWorkspaceDraft,
  createWorkspaceDataStore,
  isWorkspaceDraft,
  isWorkspacePreset,
  isValidPresetName,
  MemoryWorkspaceDataStore,
  workspaceDataDatabaseName,
  workspaceDraftByteLimit,
  workspacePresetLimit,
} from "./workspace-data-storage";

const originalIndexedDb = globalThis.indexedDB;

afterEach(() => {
  Object.defineProperty(globalThis, "indexedDB", {
    configurable: true,
    value: originalIndexedDb,
  });
});

function draft(toolSlug: ToolSlug, text: string, updatedAt = 1) {
  return { toolSlug, adapterVersion: 1, text, updatedAt };
}

function preset(id: string, name: string) {
  return {
    id,
    toolSlug: "json-formatter" as const,
    name,
    kind: "data-format:json",
    adapterVersion: 1,
    state: { targetFormat: "yaml" },
    updatedAt: Number(id),
  };
}

describe("workspace data storage", () => {
  it("stores one versioned draft per tool and its opt-in setting", async () => {
    const store = new MemoryWorkspaceDataStore();
    const result = await store.writeDraft(draft("json-formatter", "first"));
    expect(result.ok).toBe(true);
    await store.writeDraft(draft("json-formatter", "latest", 2));
    expect(await store.getDraft("json-formatter")).toMatchObject({
      version: 1,
      text: "latest",
      adapterVersion: 1,
    });

    await store.setSetting({ toolSlug: "json-formatter", enabled: true });
    expect(await store.getSetting("json-formatter")).toEqual({
      toolSlug: "json-formatter",
      enabled: true,
    });
    await store.deleteDraft("json-formatter");
    expect(await store.getDraft("json-formatter")).toBeUndefined();
  });

  it("rejects oversized drafts without truncating them", async () => {
    const store = new MemoryWorkspaceDataStore();
    const result = await store.writeDraft(
      draft("json-formatter", "x".repeat(workspaceDraftByteLimit)),
    );
    expect(result).toEqual({ ok: false, reason: "too-large" });
    expect(await store.getDraft("json-formatter")).toBeUndefined();
    expect(
      createWorkspaceDraft(draft("json-formatter", "ok")).sizeBytes,
    ).toBeGreaterThan(2);
  });

  it("evicts the oldest drafts when the global capacity is exceeded", async () => {
    const store = new MemoryWorkspaceDataStore();
    for (let index = 0; index < 45; index += 1) {
      await store.writeDraft(
        draft(
          `capacity-tool-${index}` as ToolSlug,
          "x".repeat(240 * 1024),
          index,
        ),
      );
    }
    expect(await store.getDraft("capacity-tool-44" as ToolSlug)).toBeDefined();
    expect(await store.getDraft("capacity-tool-0" as ToolSlug)).toBeUndefined();
  });

  it("normalizes preset names, updates by id, and enforces uniqueness and limits", async () => {
    const store = new MemoryWorkspaceDataStore();
    expect(isValidPresetName("  compact  ")).toBe(true);
    expect(isValidPresetName(" ")).toBe(false);
    expect(await store.writePreset(preset("1", "  compact  "))).toMatchObject({
      ok: true,
      preset: { name: "compact" },
    });
    expect(await store.writePreset(preset("2", "COMPACT"))).toEqual({
      ok: false,
      reason: "duplicate",
    });

    await store.writePreset({ ...preset("1", "expanded"), updatedAt: 3 });
    expect((await store.listPresets("json-formatter"))[0]).toMatchObject({
      id: "1",
      name: "expanded",
    });
    for (let index = 2; index <= workspacePresetLimit; index += 1) {
      await store.writePreset(preset(String(index), `preset-${index}`));
    }
    expect(await store.writePreset(preset("overflow", "overflow"))).toEqual({
      ok: false,
      reason: "limit",
    });
    expect(await store.writePreset(preset("invalid", "x".repeat(61)))).toEqual({
      ok: false,
      reason: "invalid",
    });
    await store.removePreset("1");
    expect(
      (await store.listPresets("json-formatter")).some(({ id }) => id === "1"),
    ).toBe(false);
    store.close();
  });

  it("validates versioned draft and preset snapshots", () => {
    const validDraft = createWorkspaceDraft(draft("json-formatter", "ok"));
    expect(isWorkspaceDraft(validDraft)).toBe(true);
    expect(isWorkspaceDraft(null)).toBe(false);
    expect(isWorkspaceDraft({ ...validDraft, version: 2 })).toBe(false);
    expect(isWorkspaceDraft({ ...validDraft, updatedAt: Number.NaN })).toBe(
      false,
    );

    const validPreset = { ...preset("1", "compact"), version: 1 as const };
    expect(isWorkspacePreset(validPreset)).toBe(true);
    expect(isWorkspacePreset(null)).toBe(false);
    expect(isWorkspacePreset({ ...validPreset, name: " " })).toBe(false);
    expect(isWorkspacePreset({ ...validPreset, updatedAt: Number.NaN })).toBe(
      false,
    );
  });

  it("persists drafts, settings, and presets in the versioned IndexedDB", async () => {
    Object.defineProperty(globalThis, "indexedDB", {
      configurable: true,
      value: new IDBFactory(),
    });
    const store = await createWorkspaceDataStore();
    expect(store.persistent).toBe(true);

    const written = await store.writeDraft(draft("json-formatter", "indexed"));
    expect(written).toMatchObject({ ok: true, draft: { text: "indexed" } });
    expect(await store.getDraft("json-formatter")).toMatchObject({
      text: "indexed",
    });
    expect(
      await store.writeDraft(
        draft("json-formatter", "x".repeat(workspaceDraftByteLimit)),
      ),
    ).toEqual({ ok: false, reason: "too-large" });

    expect(await store.getSetting("json-formatter")).toBeUndefined();
    await store.setSetting({ toolSlug: "json-formatter", enabled: true });
    expect(await store.getSetting("json-formatter")).toEqual({
      toolSlug: "json-formatter",
      enabled: true,
    });

    expect(await store.writePreset(preset("1", " compact "))).toMatchObject({
      ok: true,
      preset: { name: "compact" },
    });
    expect(await store.writePreset(preset("2", "COMPACT"))).toEqual({
      ok: false,
      reason: "duplicate",
    });
    expect(await store.writePreset(preset("3", " "))).toEqual({
      ok: false,
      reason: "invalid",
    });
    expect(await store.listPresets("json-formatter")).toHaveLength(1);
    await store.removePreset("1");
    expect(await store.listPresets("json-formatter")).toEqual([]);
    await store.deleteDraft("json-formatter");
    expect(await store.getDraft("json-formatter")).toBeUndefined();
    store.close();

    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.deleteDatabase(workspaceDataDatabaseName);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  });

  it("falls back to session memory when IndexedDB is unavailable", async () => {
    Object.defineProperty(globalThis, "indexedDB", {
      configurable: true,
      value: undefined,
    });
    expect((await createWorkspaceDataStore()).persistent).toBe(false);

    Object.defineProperty(globalThis, "indexedDB", {
      configurable: true,
      value: {
        open: () => {
          throw new Error("blocked");
        },
      },
    });
    expect((await createWorkspaceDataStore()).persistent).toBe(false);
  });
});
