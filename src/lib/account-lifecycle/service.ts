import { createHmac, timingSafeEqual } from "node:crypto";

import type { AuthDeploymentRegion } from "@/lib/auth/config";
import type { AccountSessionSnapshot } from "@/lib/pro/account-session";
import { isFreshAccountSession } from "@/lib/pro/account-session";
import {
  accountLifecycleSchemaVersion,
  type AccountLifecycleErrorCode,
  type AccountLifecycleOperation,
  type AccountLifecycleResponse,
} from "./contracts";
import type {
  AccountDeletionMarker,
  AccountLifecycleRepository,
} from "./repository";

export const accountDeletionReplayRetentionMs = 35 * 24 * 60 * 60 * 1_000;

export interface AccountLifecycleBillingCleanup {
  deleteCustomer(customerId: string, requestId: string): Promise<void>;
}

function error(
  code: AccountLifecycleErrorCode,
  requestId: string | null,
): AccountLifecycleResponse {
  return {
    schemaVersion: accountLifecycleSchemaVersion,
    ok: false,
    error: code,
    requestId,
  };
}

function success(
  operation: AccountLifecycleOperation,
  reference: string,
  replayed: boolean,
): AccountLifecycleResponse {
  return {
    schemaVersion: accountLifecycleSchemaVersion,
    ok: true,
    operation,
    reference,
    replayed,
  };
}

export function createAccountDeletionHash(
  secret: string,
  deploymentRegion: AuthDeploymentRegion,
  accountId: string,
) {
  return createHmac("sha256", secret)
    .update("it-tools:account-deletion:v1\0", "utf8")
    .update(deploymentRegion, "utf8")
    .update("\0", "utf8")
    .update(accountId, "utf8")
    .digest("hex");
}

function authorizedSession(
  session: AccountSessionSnapshot | null,
  now: number,
  requestId: string,
) {
  if (!session) return error("UNAUTHENTICATED", requestId);
  if (!isFreshAccountSession(session, now)) {
    return error("REAUTHENTICATION_REQUIRED", requestId);
  }
  return session;
}

export async function resetEncryptedSyncKey(input: {
  session: AccountSessionSnapshot | null;
  requestId: string;
  repository: AccountLifecycleRepository;
  now?: number;
}): Promise<AccountLifecycleResponse> {
  const now = input.now ?? Date.now();
  const session = authorizedSession(input.session, now, input.requestId);
  if (!("accountId" in session)) return session;
  try {
    const result = await input.repository.resetSyncKey({
      accountId: session.accountId,
      requestId: input.requestId,
      now,
    });
    return result === "conflict"
      ? error("INVALID_REQUEST", input.requestId)
      : success("reset-sync-key", input.requestId, result === "replayed");
  } catch {
    return error("UNAVAILABLE", input.requestId);
  }
}

export async function deleteAccount(input: {
  session: AccountSessionSnapshot | null;
  requestId: string;
  repository: AccountLifecycleRepository;
  billingCleanup: AccountLifecycleBillingCleanup | null;
  deletionSecret: string;
  deploymentRegion: AuthDeploymentRegion;
  now?: number;
}): Promise<AccountLifecycleResponse> {
  const now = input.now ?? Date.now();
  const session = authorizedSession(input.session, now, input.requestId);
  if (!("accountId" in session)) return session;
  try {
    const customerId = await input.repository.readBillingCustomerId(
      session.accountId,
    );
    if (customerId) {
      if (!input.billingCleanup) {
        return error("EXTERNAL_CLEANUP_FAILED", input.requestId);
      }
      try {
        await input.billingCleanup.deleteCustomer(customerId, input.requestId);
      } catch {
        return error("EXTERNAL_CLEANUP_FAILED", input.requestId);
      }
    }
    const result = await input.repository.deleteAccount({
      accountId: session.accountId,
      requestId: input.requestId,
      accountHash: createAccountDeletionHash(
        input.deletionSecret,
        input.deploymentRegion,
        session.accountId,
      ),
      deploymentRegion: input.deploymentRegion,
      now,
      replayUntil: now + accountDeletionReplayRetentionMs,
    });
    return result === "conflict"
      ? error("INVALID_REQUEST", input.requestId)
      : success("delete-account", input.requestId, result === "replayed");
  } catch {
    return error("UNAVAILABLE", input.requestId);
  }
}

function safeHashEqual(left: string, right: string) {
  const leftBytes = Buffer.from(left, "hex");
  const rightBytes = Buffer.from(right, "hex");
  return (
    leftBytes.byteLength === 32 &&
    rightBytes.byteLength === 32 &&
    timingSafeEqual(leftBytes, rightBytes)
  );
}

export async function replayAccountDeletionMarkers(input: {
  markers: readonly AccountDeletionMarker[];
  repository: AccountLifecycleRepository;
  deletionSecret: string;
  deploymentRegion: AuthDeploymentRegion;
  now?: number;
}) {
  const now = input.now ?? Date.now();
  const activeHashes = input.markers
    .filter(
      (marker) =>
        marker.deploymentRegion === input.deploymentRegion &&
        marker.requestedAt <= now &&
        marker.completedAt >= marker.requestedAt &&
        marker.replayUntil > now &&
        /^[a-f0-9]{64}$/u.test(marker.accountHash),
    )
    .map(({ accountHash }) => accountHash);
  if (activeHashes.length === 0) return { scanned: 0, deleted: 0 };
  const accountIds = await input.repository.listAccountIds();
  const matches = accountIds.filter((accountId) => {
    const candidate = createAccountDeletionHash(
      input.deletionSecret,
      input.deploymentRegion,
      accountId,
    );
    return activeHashes.some((hash) => safeHashEqual(hash, candidate));
  });
  return {
    scanned: accountIds.length,
    deleted: await input.repository.deleteAccountsById(matches),
  };
}

export async function replayAccountDeletionLedger(input: {
  ledger: AccountLifecycleRepository;
  restoredRepository: AccountLifecycleRepository;
  deletionSecret: string;
  deploymentRegion: AuthDeploymentRegion;
  now?: number;
}) {
  const now = input.now ?? Date.now();
  return replayAccountDeletionMarkers({
    markers: await input.ledger.listActiveDeletionMarkers(now),
    repository: input.restoredRepository,
    deletionSecret: input.deletionSecret,
    deploymentRegion: input.deploymentRegion,
    now,
  });
}
