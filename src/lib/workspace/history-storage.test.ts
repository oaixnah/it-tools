import { describe, expect, it } from "vitest";

import {
  historyPerToolLimit,
  historyRecordByteLimit,
  MemoryHistoryStore,
} from "./history-storage";

function record(id: string, detail = "1 char") {
  return {
    id,
    toolSlug: "json-formatter" as const,
    action: "format",
    completedAt: Number(id),
    sensitivity: "normal" as const,
    summary: { label: "format", detail },
    snapshot: {
      version: 1 as const,
      kind: "data-format:json",
      state: { input: id },
    },
  };
}

describe("memory history storage", () => {
  it("writes, lists, removes, clears, and stores settings", async () => {
    const store = new MemoryHistoryStore();
    await store.write(record("1"));
    await store.write(record("2"));
    expect((await store.list("json-formatter")).map((item) => item.id)).toEqual(
      ["2", "1"],
    );

    await store.remove("2");
    expect(await store.list("json-formatter")).toHaveLength(1);
    await store.setSetting({ toolSlug: "json-formatter", enabled: true });
    expect(await store.getSetting("json-formatter")).toEqual({
      toolSlug: "json-formatter",
      enabled: true,
    });
    await store.clear("json-formatter");
    expect(await store.list("json-formatter")).toEqual([]);
  });

  it("keeps only the newest records within the per-tool limit", async () => {
    const store = new MemoryHistoryStore();
    for (let index = 0; index < historyPerToolLimit + 3; index += 1) {
      await store.write(record(String(index)));
    }
    const records = await store.list("json-formatter");
    expect(records).toHaveLength(historyPerToolLimit);
    expect(records[0]?.id).toBe(String(historyPerToolLimit + 2));
    expect(records.at(-1)?.id).toBe("3");
  });

  it("rejects records larger than the byte limit without truncation", async () => {
    const store = new MemoryHistoryStore();
    const result = await store.write({
      ...record("1"),
      snapshot: {
        version: 1,
        kind: "data-format:json",
        state: { input: "x".repeat(historyRecordByteLimit) },
      },
    });
    expect(result).toEqual({ ok: false, reason: "too-large" });
    expect(await store.list("json-formatter")).toEqual([]);
  });
});
