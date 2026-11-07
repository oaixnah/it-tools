import { describe, expect, it } from "vitest";

import { workflowSyncTombstoneRetentionDays } from "@/lib/pro/contracts";
import { MemoryWorkflowSyncRepository } from "./repository";
import {
  decodeWorkflowSyncCursor,
  deleteWorkflowSyncRecord,
  encodeWorkflowSyncCursor,
  listWorkflowSyncRecords,
  parseWorkflowSyncPrecondition,
  putWorkflowSyncRecord,
} from "./service";
import {
  syncTestAccountId,
  syncTestEntitlement,
  syncTestEnvelope,
  syncTestRequestId,
  syncTestResourceId,
  syncTestTombstone,
} from "./test-fixtures";

const secret = "s".repeat(32);
const now = 10_000;

function put(
  repository: MemoryWorkflowSyncRepository,
  input: {
    requestId: string;
    envelope?: ReturnType<typeof syncTestEnvelope>;
    precondition?: { kind: "create" } | { kind: "match"; etag: string };
    entitlement?: ReturnType<typeof syncTestEntitlement>;
    expectedKeyVersion?: number;
    at?: number;
  },
) {
  const envelope = input.envelope ?? syncTestEnvelope();
  return putWorkflowSyncRecord({
    accountId: syncTestAccountId,
    requestId: input.requestId,
    entitlement: input.entitlement ?? syncTestEntitlement("write", now),
    repository,
    operationSecret: secret,
    resourceId: envelope.resourceId,
    item: envelope,
    precondition: input.precondition ?? { kind: "create" },
    clientKeyVersion: envelope.keyVersion,
    expectedKeyVersion: input.expectedKeyVersion ?? 1,
    now: input.at ?? now,
  });
}

describe("workflow sync conditional service", () => {
  it("creates, replays, updates, lists deltas, and writes a tombstone", async () => {
    const repository = new MemoryWorkflowSyncRepository();
    const firstRequestId = syncTestRequestId(10);
    const created = await put(repository, { requestId: firstRequestId });
    expect(created).toMatchObject({
      ok: true,
      status: 201,
      etag: '"revision:1"',
      replayed: false,
    });
    await expect(
      put(repository, { requestId: firstRequestId }),
    ).resolves.toMatchObject({
      ok: true,
      status: 201,
      replayed: true,
    });

    const firstList = await listWorkflowSyncRecords({
      accountId: syncTestAccountId,
      requestId: syncTestRequestId(11),
      entitlement: syncTestEntitlement("write", now),
      repository,
      cursorSecret: secret,
      cursor: null,
      now,
    });
    expect(firstList.ok).toBe(true);
    if (!firstList.ok) return;
    expect(firstList.response.records).toHaveLength(1);
    const firstCursor = firstList.response.cursor;

    const stale = await put(repository, {
      requestId: syncTestRequestId(12),
      envelope: syncTestEnvelope({ updatedAt: 2_000 }),
      precondition: { kind: "match", etag: '"revision:99"' },
    });
    expect(stale).toMatchObject({
      ok: false,
      error: "SYNC_CONFLICT",
      currentEtag: '"revision:1"',
    });

    const updated = await put(repository, {
      requestId: syncTestRequestId(13),
      envelope: syncTestEnvelope({ updatedAt: 2_000 }),
      precondition: { kind: "match", etag: '"revision:1"' },
    });
    expect(updated).toMatchObject({
      ok: true,
      status: 204,
      etag: '"revision:2"',
    });

    const delta = await listWorkflowSyncRecords({
      accountId: syncTestAccountId,
      requestId: syncTestRequestId(14),
      entitlement: syncTestEntitlement("read", now),
      repository,
      cursorSecret: secret,
      cursor: firstCursor,
      now,
    });
    expect(delta.ok && delta.response.records[0]?.etag).toBe('"revision:2"');

    const deleted = await deleteWorkflowSyncRecord({
      accountId: syncTestAccountId,
      requestId: syncTestRequestId(15),
      entitlement: syncTestEntitlement("write", now),
      repository,
      operationSecret: secret,
      resourceId: syncTestResourceId,
      item: syncTestTombstone(),
      precondition: { kind: "match", etag: '"revision:2"' },
      clientKeyVersion: 1,
      expectedKeyVersion: 1,
      now,
    });
    expect(deleted).toMatchObject({
      ok: true,
      status: 204,
      etag: '"revision:3"',
    });
  });

  it("rejects missing or malformed preconditions and tampered cursors", () => {
    expect(parseWorkflowSyncPrecondition(null, null)).toBe("missing");
    expect(parseWorkflowSyncPrecondition(null, "*")).toEqual({
      kind: "create",
    });
    expect(parseWorkflowSyncPrecondition('W/"weak"', null)).toBeNull();
    expect(parseWorkflowSyncPrecondition('"revision:1"', "*")).toBeNull();
    const cursor = encodeWorkflowSyncCursor(secret, syncTestAccountId, 42)!;
    expect(decodeWorkflowSyncCursor(secret, syncTestAccountId, cursor)).toBe(
      42,
    );
    expect(
      decodeWorkflowSyncCursor(
        secret,
        syncTestAccountId,
        `${cursor.slice(0, -1)}A`,
      ),
    ).toBeNull();
  });

  it("requires matching short-lived write entitlement and account ownership", async () => {
    const repository = new MemoryWorkflowSyncRepository();
    await expect(
      put(repository, {
        requestId: syncTestRequestId(20),
        entitlement: syncTestEntitlement("read", now),
      }),
    ).resolves.toMatchObject({ ok: false, error: "ENTITLEMENT_REQUIRED" });
    await expect(
      put(repository, {
        requestId: syncTestRequestId(21),
        envelope: syncTestEnvelope({
          ownerId: "00000000-0000-4000-8000-000000000099",
        }),
      }),
    ).resolves.toMatchObject({ ok: false, error: "INVALID_REQUEST" });
    await expect(
      put(repository, {
        requestId: syncTestRequestId(22),
        envelope: syncTestEnvelope({ updatedAt: now + 5 * 60 * 1_000 + 1 }),
      }),
    ).resolves.toMatchObject({ ok: false, error: "INVALID_REQUEST" });
  });

  it("rejects ciphertext from a stale key epoch after reset", async () => {
    const repository = new MemoryWorkflowSyncRepository();
    repository.keyVersions.set(syncTestAccountId, 2);
    await expect(
      put(repository, {
        requestId: syncTestRequestId(23),
        expectedKeyVersion: 2,
      }),
    ).resolves.toMatchObject({ ok: false, error: "INVALID_REQUEST" });
    await expect(
      put(repository, {
        requestId: syncTestRequestId(24),
        envelope: syncTestEnvelope({ keyVersion: 2 }),
        expectedKeyVersion: 2,
      }),
    ).resolves.toMatchObject({ ok: true, status: 201 });
  });

  it("expires server-timed tombstones after thirty days", async () => {
    const repository = new MemoryWorkflowSyncRepository();
    await put(repository, { requestId: syncTestRequestId(30) });
    await deleteWorkflowSyncRecord({
      accountId: syncTestAccountId,
      requestId: syncTestRequestId(31),
      entitlement: syncTestEntitlement("write", now),
      repository,
      operationSecret: secret,
      resourceId: syncTestResourceId,
      item: syncTestTombstone(),
      precondition: { kind: "match", etag: '"revision:1"' },
      clientKeyVersion: 1,
      expectedKeyVersion: 1,
      now,
    });
    const afterRetention =
      now + workflowSyncTombstoneRetentionDays * 24 * 60 * 60 * 1_000 + 1;
    const page = await repository.listRecords({
      accountId: syncTestAccountId,
      afterSequence: 0,
      limit: 50,
      now: afterRetention,
    });
    expect(page.records).toEqual([]);
  });
});
