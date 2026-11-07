import { describe, expect, it, vi } from "vitest";

import {
  encryptSavedWorkflowForSync,
  generateWorkflowSyncKey,
} from "@/lib/pro/workflow-sync-crypto";
import { createWorkflowSyncVerificationWorkflow } from "@/lib/pro/workflow-sync-verification";
import { proContractSchemaVersion } from "@/lib/pro/contracts";
import {
  beginWorkflowSyncEnrollment,
  completeWorkflowSyncEnrollment,
  discoverWorkflowSyncEnrollment,
  recoverWorkflowSyncEnrollment,
} from "./enrollment";
import { MemoryWorkflowSyncStateStore } from "./state-storage";
import {
  syncTestAccountId,
  syncTestDeviceId,
  syncTestRequestId,
} from "./test-fixtures";

function fetcher(response: Response) {
  return vi.fn(
    async (_input: string | URL | Request, _init?: RequestInit) => response,
  );
}

describe("workflow sync enrollment", () => {
  it("stores no key until the full recovery code is confirmed and marker uploads", async () => {
    const generated = await beginWorkflowSyncEnrollment();
    if (!generated.ok) throw new Error(generated.error);
    const store = new MemoryWorkflowSyncStateStore();
    const network = fetcher(
      new Response(null, { status: 201, headers: { ETag: '"revision:1"' } }),
    );
    await expect(
      completeWorkflowSyncEnrollment({
        accountId: syncTestAccountId,
        generated: generated.value,
        keyVersion: 2,
        confirmation: `${generated.value.recoveryCode}x`,
        stateStore: store,
        deviceId: syncTestDeviceId,
        requestId: syncTestRequestId(500),
        fetcher: network as unknown as typeof fetch,
        now: 10_000,
      }),
    ).resolves.toEqual({ ok: false, error: "INVALID_RECOVERY_CODE" });
    expect(network).not.toHaveBeenCalled();
    expect(await store.readState(syncTestAccountId)).toBeNull();

    const completed = await completeWorkflowSyncEnrollment({
      accountId: syncTestAccountId,
      generated: generated.value,
      keyVersion: 2,
      confirmation: generated.value.recoveryCode,
      stateStore: store,
      deviceId: syncTestDeviceId,
      requestId: syncTestRequestId(500),
      fetcher: network as unknown as typeof fetch,
      now: 10_000,
    });
    expect(completed.ok).toBe(true);
    expect((await store.readState(syncTestAccountId))?.key.extractable).toBe(
      false,
    );
    expect((await store.readState(syncTestAccountId))?.keyVersion).toBe(2);
    const request = network.mock.calls[0]![1] as RequestInit;
    const body = String(request.body);
    expect(body).not.toContain(generated.value.recoveryCode);
    expect(body).not.toContain("IT Tools encrypted sync key check");
  });

  it("verifies an existing marker before accepting a recovery code", async () => {
    const generated = await generateWorkflowSyncKey(() =>
      new Uint8Array(32).fill(7),
    );
    if (!generated.ok) throw new Error(generated.error);
    const marker = createWorkflowSyncVerificationWorkflow(
      syncTestAccountId,
      10_000,
    );
    if (!marker) throw new Error("marker");
    const encrypted = await encryptSavedWorkflowForSync(marker, {
      ownerId: syncTestAccountId,
      deviceId: syncTestDeviceId,
      key: generated.value.key,
      randomBytes: () => new Uint8Array(12).fill(3),
    });
    if (!encrypted.ok) throw new Error(encrypted.error);
    const store = new MemoryWorkflowSyncStateStore();
    await expect(
      recoverWorkflowSyncEnrollment({
        accountId: syncTestAccountId,
        recoveryCode: "A".repeat(43),
        marker: encrypted.value,
        stateStore: store,
        deviceId: syncTestDeviceId,
        now: 20_000,
      }),
    ).resolves.toEqual({ ok: false, error: "INVALID_RECOVERY_CODE" });
    await expect(
      recoverWorkflowSyncEnrollment({
        accountId: syncTestAccountId,
        recoveryCode: generated.value.recoveryCode,
        marker: encrypted.value,
        stateStore: store,
        deviceId: syncTestDeviceId,
        now: 20_000,
      }),
    ).resolves.toMatchObject({ ok: true });
  });

  it("discovers the reserved marker without decrypting other records", async () => {
    const marker = {
      schemaVersion: proContractSchemaVersion,
      kind: "encrypted-workflow" as const,
      resourceId: "78899aab-bccd-4eef-8011-223344556676",
      ownerId: syncTestAccountId,
      keyVersion: 1,
      contentVersion: 1 as const,
      algorithm: "A256GCM" as const,
      iv: "AAAAAAAAAAAAAAAA",
      ciphertext: "AAAAAAAAAAAAAAAAAAAAAA",
      updatedAt: 10_000,
      deviceId: syncTestDeviceId,
    };
    const network = fetcher(
      Response.json({
        schemaVersion: 1,
        records: [{ schemaVersion: 1, etag: '"revision:1"', item: marker }],
        cursor: "A".repeat(32),
        serverTime: 10_000,
      }),
    );
    await expect(
      discoverWorkflowSyncEnrollment({
        accountId: syncTestAccountId,
        fetcher: network as unknown as typeof fetch,
      }),
    ).resolves.toEqual({
      ok: true,
      value: { marker, hasRemoteData: true },
    });
  });
});
