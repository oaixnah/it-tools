import type { AuthDeploymentRegion } from "@/lib/auth/config";
import type { AccountLifecycleBillingCleanup } from "./service";
import type { AccountDeletionLedger } from "./ledger";
import type { AccountLifecycleRepository } from "./repository";

export const accountDeletionJobLeaseMs = 60 * 1_000;
export const accountDeletionOnlineSlaMs = 24 * 60 * 60 * 1_000;
export const accountDeletionJobMaximumBatch = 25;

function retryDelayMs(attempts: number) {
  return Math.min(
    2 * 60 * 60 * 1_000,
    60 * 1_000 * 2 ** Math.min(7, attempts - 1),
  );
}

export async function runAccountDeletionJobs(input: {
  repository: AccountLifecycleRepository;
  ledger: AccountDeletionLedger;
  billingCleanup: AccountLifecycleBillingCleanup | null;
  deploymentRegion: AuthDeploymentRegion;
  workerId: string;
  maximumJobs?: number;
  now?: number;
}) {
  const now = input.now ?? Date.now();
  const maximumJobs = Math.min(
    accountDeletionJobMaximumBatch,
    Math.max(1, input.maximumJobs ?? 10),
  );
  let processed = 0;
  let completed = 0;
  let retried = 0;
  const overdue = await input.repository.countOverdueAccountDeletionJobs(
    now - accountDeletionOnlineSlaMs,
  );
  for (let index = 0; index < maximumJobs; index += 1) {
    const job = await input.repository.claimAccountDeletionJob({
      workerId: input.workerId,
      now,
      leaseMs: accountDeletionJobLeaseMs,
    });
    if (!job) break;
    processed += 1;
    const marker = {
      requestId: job.requestId,
      accountHash: job.accountHash,
      deploymentRegion: job.deploymentRegion,
      requestedAt: job.requestedAt,
      completedAt: job.completedAt,
      replayUntil: job.replayUntil,
    };
    try {
      if (job.deploymentRegion !== input.deploymentRegion) {
        throw new Error("REGION_MISMATCH");
      }
      await input.ledger.deliver(marker);
    } catch {
      await input.repository.retryAccountDeletionJob({
        requestId: job.requestId,
        leaseId: job.leaseId,
        errorCode: "LEDGER_DELIVERY_FAILED",
        availableAt: now + retryDelayMs(job.attempts),
      });
      retried += 1;
      continue;
    }
    if (job.billingCustomerId) {
      try {
        if (!input.billingCleanup) throw new Error("BILLING_UNAVAILABLE");
        await input.billingCleanup.deleteCustomer(
          job.billingCustomerId,
          job.requestId,
        );
      } catch {
        await input.repository.retryAccountDeletionJob({
          requestId: job.requestId,
          leaseId: job.leaseId,
          errorCode: "BILLING_CLEANUP_FAILED",
          availableAt: now + retryDelayMs(job.attempts),
        });
        retried += 1;
        continue;
      }
    }
    if (
      await input.repository.completeAccountDeletionJob({
        requestId: job.requestId,
        leaseId: job.leaseId,
      })
    ) {
      completed += 1;
    } else {
      retried += 1;
    }
  }
  return { processed, completed, retried, overdue };
}
