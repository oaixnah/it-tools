import { describe, expect, it } from "vitest";

import type { AccountSessionSnapshot } from "@/lib/pro/account-session";
import {
  MemoryAccountLifecycleRepository,
  type AccountDeletionMarker,
} from "./repository";
import {
  accountDeletionReplayRetentionMs,
  createAccountDeletionHash,
  deleteAccount,
  replayAccountDeletionLedger,
  replayAccountDeletionMarkers,
  resetEncryptedSyncKey,
} from "./service";

const accountId = "00000000-0000-4000-8000-000000000001";
const otherAccountId = "00000000-0000-4000-8000-000000000002";
const sessionId = "00000000-0000-4000-8000-000000000003";
const requestId = "00000000-0000-4000-8000-000000000004";
const secret = "regional-deletion-secret-value-123456";
const now = 10_000;

function session(createdAt = now - 1_000): AccountSessionSnapshot {
  return {
    schemaVersion: 1,
    sessionId,
    accountId,
    authenticationMethod: "email-magic-link",
    createdAt,
    lastVerifiedAt: createdAt,
    expiresAt: now + 60_000,
  };
}

describe("account lifecycle service", () => {
  it("requires a recent session and idempotently clears only sync state", async () => {
    const repository = new MemoryAccountLifecycleRepository();
    repository.accounts.add(accountId);
    repository.syncAccounts.add(accountId);
    repository.sessionAccounts.add(accountId);
    await expect(
      resetEncryptedSyncKey({
        session: session(now - 11 * 60 * 1_000),
        requestId,
        repository,
        now,
      }),
    ).resolves.toMatchObject({
      ok: false,
      error: "REAUTHENTICATION_REQUIRED",
    });
    expect(repository.syncAccounts.has(accountId)).toBe(true);

    await expect(
      resetEncryptedSyncKey({
        session: session(),
        requestId,
        repository,
        now,
      }),
    ).resolves.toMatchObject({ ok: true, replayed: false });
    expect(repository.accounts.has(accountId)).toBe(true);
    expect(await repository.readSyncKeyVersion(accountId)).toBe(2);
    expect(repository.syncAccounts.has(accountId)).toBe(false);
    expect(repository.sessionAccounts.has(accountId)).toBe(false);
    await expect(
      resetEncryptedSyncKey({
        session: session(),
        requestId,
        repository,
        now,
      }),
    ).resolves.toMatchObject({ ok: true, replayed: true });
  });

  it("deletes online data immediately and queues provider cleanup behind an anonymous marker", async () => {
    const repository = new MemoryAccountLifecycleRepository();
    repository.accounts.add(accountId);
    repository.syncAccounts.add(accountId);
    repository.customerIds.set(accountId, "cus_private_123");
    await expect(
      deleteAccount({
        session: session(),
        requestId,
        repository,
        deletionSecret: secret,
        deploymentRegion: "global",
        now,
      }),
    ).resolves.toMatchObject({ ok: true, operation: "delete-account" });
    expect(repository.accounts.has(accountId)).toBe(false);
    const serialized = JSON.stringify([...repository.deletionMarkers.values()]);
    expect(serialized).not.toContain(accountId);
    expect(serialized).not.toContain("cus_private_123");
    expect(serialized).toContain(
      createAccountDeletionHash(secret, "global", accountId),
    );
    expect(repository.deletionJobs.get(requestId)).toMatchObject({
      accountId,
      billingCustomerId: "cus_private_123",
      status: "pending",
    });
  });

  it("replays only active markers from the same deployment region", async () => {
    const repository = new MemoryAccountLifecycleRepository();
    repository.accounts.add(accountId);
    repository.accounts.add(otherAccountId);
    const marker = (overrides: Partial<AccountDeletionMarker> = {}) => ({
      requestId,
      accountHash: createAccountDeletionHash(secret, "global", accountId),
      deploymentRegion: "global" as const,
      requestedAt: now - 1_000,
      completedAt: now - 900,
      replayUntil: now + accountDeletionReplayRetentionMs,
      ...overrides,
    });
    await expect(
      replayAccountDeletionMarkers({
        markers: [
          marker(),
          marker({
            accountHash: createAccountDeletionHash(
              secret,
              "cn",
              otherAccountId,
            ),
            deploymentRegion: "cn",
          }),
          marker({ replayUntil: now }),
        ],
        repository,
        deletionSecret: secret,
        deploymentRegion: "global",
        now,
      }),
    ).resolves.toEqual({ scanned: 2, deleted: 1 });
    expect(repository.accounts.has(accountId)).toBe(false);
    expect(repository.accounts.has(otherAccountId)).toBe(true);
  });

  it("replays the regional deletion ledger before a restored database opens", async () => {
    const ledger = new MemoryAccountLifecycleRepository();
    ledger.deletionMarkers.set(
      createAccountDeletionHash(secret, "global", accountId),
      {
        requestId,
        accountHash: createAccountDeletionHash(secret, "global", accountId),
        deploymentRegion: "global",
        requestedAt: now - 1_000,
        completedAt: now - 900,
        replayUntil: now + accountDeletionReplayRetentionMs,
      },
    );
    const restoredRepository = new MemoryAccountLifecycleRepository();
    restoredRepository.accounts.add(accountId);
    restoredRepository.accounts.add(otherAccountId);
    restoredRepository.sessionAccounts.add(accountId);

    await expect(
      replayAccountDeletionLedger({
        ledger,
        restoredRepository,
        deletionSecret: secret,
        deploymentRegion: "global",
        now,
      }),
    ).resolves.toEqual({ scanned: 2, deleted: 1 });
    expect(restoredRepository.accounts.has(accountId)).toBe(false);
    expect(restoredRepository.sessionAccounts.has(accountId)).toBe(false);
    expect(restoredRepository.accounts.has(otherAccountId)).toBe(true);
  });
});
