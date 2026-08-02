import { describe, expect, it, vi } from "vitest";

import { runAccountDeletionJobs } from "./jobs";
import { MemoryAccountLifecycleRepository } from "./repository";
import { createAccountDeletionHash, deleteAccount } from "./service";

const accountId = "00000000-0000-4000-8000-000000000001";
const sessionId = "00000000-0000-4000-8000-000000000002";
const requestId = "00000000-0000-4000-8000-000000000003";
const workerId = "00000000-0000-4000-8000-000000000004";
const secret = "regional-deletion-secret-value-123456";
const now = 100_000_000;

async function queuedRepository(requestedAt = now) {
  const repository = new MemoryAccountLifecycleRepository();
  repository.accounts.add(accountId);
  repository.sessionAccounts.add(accountId);
  repository.customerIds.set(accountId, "cus_private_123");
  await deleteAccount({
    session: {
      schemaVersion: 1,
      sessionId,
      accountId,
      authenticationMethod: "email-magic-link",
      createdAt: requestedAt - 1_000,
      lastVerifiedAt: requestedAt - 1_000,
      expiresAt: requestedAt + 60_000,
    },
    requestId,
    repository,
    deletionSecret: secret,
    deploymentRegion: "global",
    now: requestedAt,
  });
  return repository;
}

describe("durable account deletion jobs", () => {
  it("delivers the anonymous ledger marker before provider cleanup", async () => {
    const repository = await queuedRepository();
    const calls: string[] = [];
    const ledger = {
      deliver: vi.fn(async (marker) => {
        calls.push("ledger");
        expect(JSON.stringify(marker)).not.toMatch(
          /00000000-0000-4000-8000-000000000001|cus_private/u,
        );
        expect(marker.accountHash).toBe(
          createAccountDeletionHash(secret, "global", accountId),
        );
      }),
    };
    const billingCleanup = {
      deleteCustomer: vi.fn(async () => {
        calls.push("billing");
      }),
    };
    await expect(
      runAccountDeletionJobs({
        repository,
        ledger,
        billingCleanup,
        deploymentRegion: "global",
        workerId,
        now,
      }),
    ).resolves.toEqual({
      processed: 1,
      completed: 1,
      retried: 0,
      overdue: 0,
    });
    expect(calls).toEqual(["ledger", "billing"]);
    expect(billingCleanup.deleteCustomer).toHaveBeenCalledWith(
      "cus_private_123",
      requestId,
    );
    expect(repository.deletionJobs.size).toBe(0);
  });

  it("backs off without provider cleanup when ledger delivery fails", async () => {
    const repository = await queuedRepository();
    const billingCleanup = { deleteCustomer: vi.fn(async () => undefined) };
    await expect(
      runAccountDeletionJobs({
        repository,
        ledger: { deliver: vi.fn(async () => Promise.reject()) },
        billingCleanup,
        deploymentRegion: "global",
        workerId,
        now,
      }),
    ).resolves.toMatchObject({ processed: 1, completed: 0, retried: 1 });
    expect(billingCleanup.deleteCustomer).not.toHaveBeenCalled();
    expect(repository.deletionJobs.get(requestId)).toMatchObject({
      status: "pending",
      attempts: 1,
      availableAt: now + 60_000,
    });
  });

  it("retries missing billing cleanup and reports the 24-hour SLA breach", async () => {
    const repository = await queuedRepository(now - 24 * 60 * 60 * 1_000);
    await expect(
      runAccountDeletionJobs({
        repository,
        ledger: { deliver: vi.fn(async () => undefined) },
        billingCleanup: null,
        deploymentRegion: "global",
        workerId,
        now,
      }),
    ).resolves.toEqual({
      processed: 1,
      completed: 0,
      retried: 1,
      overdue: 1,
    });
  });

  it("reports overdue backoff jobs even when none are ready to claim", async () => {
    const repository = await queuedRepository(now - 25 * 60 * 60 * 1_000);
    const job = repository.deletionJobs.get(requestId)!;
    job.availableAt = now + 60_000;
    await expect(
      runAccountDeletionJobs({
        repository,
        ledger: { deliver: vi.fn(async () => undefined) },
        billingCleanup: null,
        deploymentRegion: "global",
        workerId,
        now,
      }),
    ).resolves.toEqual({
      processed: 0,
      completed: 0,
      retried: 0,
      overdue: 1,
    });
  });
});
