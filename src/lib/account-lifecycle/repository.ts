import type { Pool, PoolClient } from "pg";

import type { AuthDeploymentRegion } from "@/lib/auth/config";

export interface AccountDeletionMarker {
  requestId: string;
  accountHash: string;
  deploymentRegion: AuthDeploymentRegion;
  requestedAt: number;
  completedAt: number;
  replayUntil: number;
}

export type AccountDeletionJobErrorCode =
  "LEDGER_DELIVERY_FAILED" | "BILLING_CLEANUP_FAILED";

export interface AccountDeletionJob extends AccountDeletionMarker {
  accountId: string;
  billingCustomerId: string | null;
  attempts: number;
  leaseId: string;
}

export interface AccountLifecycleRepository {
  readSyncKeyVersion(accountId: string): Promise<number>;
  resetSyncKey(input: {
    accountId: string;
    requestId: string;
    now: number;
  }): Promise<"accepted" | "replayed" | "conflict">;
  deleteAccount(input: {
    accountId: string;
    requestId: string;
    accountHash: string;
    deploymentRegion: AuthDeploymentRegion;
    now: number;
    replayUntil: number;
  }): Promise<"accepted" | "replayed" | "conflict">;
  claimAccountDeletionJob(input: {
    workerId: string;
    now: number;
    leaseMs: number;
  }): Promise<AccountDeletionJob | null>;
  completeAccountDeletionJob(input: {
    requestId: string;
    leaseId: string;
  }): Promise<boolean>;
  retryAccountDeletionJob(input: {
    requestId: string;
    leaseId: string;
    errorCode: AccountDeletionJobErrorCode;
    availableAt: number;
  }): Promise<boolean>;
  countOverdueAccountDeletionJobs(cutoff: number): Promise<number>;
  listActiveDeletionMarkers(now: number): Promise<AccountDeletionMarker[]>;
  listAccountIds(): Promise<string[]>;
  deleteAccountsById(accountIds: readonly string[]): Promise<number>;
}

export class MemoryAccountLifecycleRepository implements AccountLifecycleRepository {
  readonly accounts = new Set<string>();
  readonly sessionAccounts = new Set<string>();
  readonly syncAccounts = new Set<string>();
  readonly customerIds = new Map<string, string>();
  readonly syncKeyVersions = new Map<string, number>();
  readonly deletionMarkers = new Map<string, AccountDeletionMarker>();
  readonly deletionJobs = new Map<
    string,
    AccountDeletionJob & { status: "pending" | "leased"; availableAt: number }
  >();
  private readonly resetOperations = new Map<
    string,
    { accountId: string; requestId: string }
  >();

  async readSyncKeyVersion(accountId: string) {
    return this.syncKeyVersions.get(accountId) ?? 1;
  }

  async resetSyncKey(input: {
    accountId: string;
    requestId: string;
    now: number;
  }) {
    const existing = this.resetOperations.get(input.requestId);
    if (existing) {
      return existing.accountId === input.accountId ? "replayed" : "conflict";
    }
    if (!this.accounts.has(input.accountId)) return "conflict";
    const currentKeyVersion = await this.readSyncKeyVersion(input.accountId);
    if (currentKeyVersion >= 255) return "conflict";
    this.syncKeyVersions.set(input.accountId, currentKeyVersion + 1);
    this.syncAccounts.delete(input.accountId);
    this.sessionAccounts.delete(input.accountId);
    this.resetOperations.set(input.requestId, {
      accountId: input.accountId,
      requestId: input.requestId,
    });
    return "accepted";
  }

  async deleteAccount(input: {
    accountId: string;
    requestId: string;
    accountHash: string;
    deploymentRegion: AuthDeploymentRegion;
    now: number;
    replayUntil: number;
  }) {
    const existing = this.deletionMarkers.get(input.accountHash);
    if (existing) {
      return existing.requestId === input.requestId ? "replayed" : "conflict";
    }
    if (this.deletionJobs.has(input.requestId)) return "conflict";
    if (!this.accounts.has(input.accountId)) return "conflict";
    const billingCustomerId = this.customerIds.get(input.accountId) ?? null;
    this.accounts.delete(input.accountId);
    this.sessionAccounts.delete(input.accountId);
    this.syncAccounts.delete(input.accountId);
    this.customerIds.delete(input.accountId);
    this.syncKeyVersions.delete(input.accountId);
    const marker = {
      requestId: input.requestId,
      accountHash: input.accountHash,
      deploymentRegion: input.deploymentRegion,
      requestedAt: input.now,
      completedAt: input.now,
      replayUntil: input.replayUntil,
    };
    this.deletionMarkers.set(input.accountHash, marker);
    this.deletionJobs.set(input.requestId, {
      ...marker,
      accountId: input.accountId,
      billingCustomerId,
      attempts: 0,
      leaseId: "",
      status: "pending",
      availableAt: input.now,
    });
    return "accepted";
  }

  async claimAccountDeletionJob(input: {
    workerId: string;
    now: number;
    leaseMs: number;
  }) {
    for (const job of this.deletionJobs.values()) {
      if (job.status === "leased" && job.availableAt <= input.now) {
        job.status = "pending";
        job.leaseId = "";
      }
    }
    const job = [...this.deletionJobs.values()]
      .filter(({ status, availableAt }) =>
        status === "pending" ? availableAt <= input.now : false,
      )
      .sort((left, right) => left.requestedAt - right.requestedAt)[0];
    if (!job) return null;
    job.status = "leased";
    job.leaseId = input.workerId;
    job.availableAt = input.now + input.leaseMs;
    job.attempts += 1;
    return { ...job };
  }

  async completeAccountDeletionJob(input: {
    requestId: string;
    leaseId: string;
  }) {
    const job = this.deletionJobs.get(input.requestId);
    return Boolean(
      job?.status === "leased" &&
      job.leaseId === input.leaseId &&
      this.deletionJobs.delete(input.requestId),
    );
  }

  async retryAccountDeletionJob(input: {
    requestId: string;
    leaseId: string;
    errorCode: AccountDeletionJobErrorCode;
    availableAt: number;
  }) {
    const job = this.deletionJobs.get(input.requestId);
    if (!job || job.status !== "leased" || job.leaseId !== input.leaseId) {
      return false;
    }
    job.status = "pending";
    job.leaseId = "";
    job.availableAt = input.availableAt;
    return true;
  }

  async countOverdueAccountDeletionJobs(cutoff: number) {
    return [...this.deletionJobs.values()].filter(
      ({ requestedAt }) => requestedAt <= cutoff,
    ).length;
  }

  async listAccountIds() {
    return [...this.accounts];
  }

  async listActiveDeletionMarkers(now: number) {
    return [...this.deletionMarkers.values()]
      .filter((marker) => marker.replayUntil > now)
      .sort((left, right) => left.requestedAt - right.requestedAt);
  }

  async deleteAccountsById(accountIds: readonly string[]) {
    let deleted = 0;
    for (const accountId of new Set(accountIds)) {
      if (this.accounts.delete(accountId)) deleted += 1;
      this.sessionAccounts.delete(accountId);
      this.syncAccounts.delete(accountId);
      this.customerIds.delete(accountId);
      this.syncKeyVersions.delete(accountId);
    }
    return deleted;
  }
}

async function transaction<T>(
  pool: Pool,
  run: (client: PoolClient) => Promise<T>,
) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await run(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export function createPostgresAccountLifecycleRepository(
  pool: Pool,
): AccountLifecycleRepository {
  return {
    async readSyncKeyVersion(accountId) {
      const result = await pool.query(
        `SELECT key_version
           FROM account_sync_key_state
          WHERE account_id = $1`,
        [accountId],
      );
      return result.rowCount ? Number(result.rows[0].key_version) : 1;
    },

    async resetSyncKey(input) {
      return transaction(pool, async (client) => {
        await client.query(
          "SELECT pg_advisory_xact_lock(hashtextextended($1, 0))",
          [input.accountId],
        );
        await client.query(
          "DELETE FROM account_lifecycle_operation WHERE created_at < $1",
          [new Date(input.now - 24 * 60 * 60 * 1_000)],
        );
        const existing = await client.query(
          `SELECT account_id, kind
             FROM account_lifecycle_operation
            WHERE request_id = $1`,
          [input.requestId],
        );
        if (existing.rowCount) {
          return existing.rows[0].account_id === input.accountId &&
            existing.rows[0].kind === "reset-sync-key"
            ? "replayed"
            : "conflict";
        }
        const account = await client.query(
          "SELECT id FROM auth_user WHERE id = $1 FOR UPDATE",
          [input.accountId],
        );
        if (!account.rowCount) return "conflict";
        const keyVersion = await client.query(
          `INSERT INTO account_sync_key_state (
             account_id, key_version, reset_at
           ) VALUES ($1, 2, $2)
           ON CONFLICT (account_id) DO UPDATE
             SET key_version = account_sync_key_state.key_version + 1,
                 reset_at = EXCLUDED.reset_at
           WHERE account_sync_key_state.key_version < 255
           RETURNING key_version`,
          [input.accountId, new Date(input.now)],
        );
        if (!keyVersion.rowCount) return "conflict";
        await client.query(
          "DELETE FROM workflow_sync_operation WHERE account_id = $1",
          [input.accountId],
        );
        await client.query(
          "DELETE FROM workflow_sync_write_event WHERE account_id = $1",
          [input.accountId],
        );
        await client.query(
          "DELETE FROM workflow_sync_record WHERE account_id = $1",
          [input.accountId],
        );
        await client.query('DELETE FROM auth_session WHERE "userId" = $1', [
          input.accountId,
        ]);
        await client.query(
          `INSERT INTO account_lifecycle_operation (
             request_id, account_id, kind, created_at
           ) VALUES ($1, $2, 'reset-sync-key', $3)`,
          [input.requestId, input.accountId, new Date(input.now)],
        );
        return "accepted";
      });
    },

    async deleteAccount(input) {
      return transaction(pool, async (client) => {
        await client.query(
          "SELECT pg_advisory_xact_lock(hashtextextended($1, 0))",
          [input.accountId],
        );
        await client.query(
          "DELETE FROM account_deletion_marker WHERE replay_until <= $1",
          [new Date(input.now)],
        );
        const existing = await client.query(
          `SELECT request_id
             FROM account_deletion_marker
            WHERE account_hash = $1`,
          [input.accountHash],
        );
        if (existing.rowCount) {
          return existing.rows[0].request_id === input.requestId
            ? "replayed"
            : "conflict";
        }
        const account = await client.query(
          "SELECT id FROM auth_user WHERE id = $1 FOR UPDATE",
          [input.accountId],
        );
        if (!account.rowCount) return "conflict";
        const billing = await client.query(
          `SELECT stripe_customer_id
             FROM billing_customer
            WHERE account_id = $1`,
          [input.accountId],
        );
        const billingCustomerId = billing.rows[0]?.stripe_customer_id ?? null;
        await client.query(
          `INSERT INTO account_deletion_marker (
             request_id, account_hash, deployment_region,
             requested_at, completed_at, replay_until
           ) VALUES ($1, $2, $3, $4, $4, $5)`,
          [
            input.requestId,
            input.accountHash,
            input.deploymentRegion,
            new Date(input.now),
            new Date(input.replayUntil),
          ],
        );
        await client.query(
          `INSERT INTO account_deletion_job (
             request_id, account_id, account_hash, deployment_region,
             billing_customer_id, status, attempts, available_at,
             requested_at, completed_at, replay_until
           ) VALUES (
             $1, $2, $3, $4, $5, 'pending', 0, $6, $6, $6, $7
           )`,
          [
            input.requestId,
            input.accountId,
            input.accountHash,
            input.deploymentRegion,
            billingCustomerId,
            new Date(input.now),
            new Date(input.replayUntil),
          ],
        );
        await client.query("DELETE FROM auth_user WHERE id = $1", [
          input.accountId,
        ]);
        return "accepted";
      });
    },

    async claimAccountDeletionJob(input) {
      return transaction(pool, async (client) => {
        await client.query(
          `UPDATE account_deletion_job
              SET status = 'pending',
                  available_at = $1,
                  lease_id = NULL,
                  lease_expires_at = NULL
            WHERE status = 'leased' AND lease_expires_at <= $1`,
          [new Date(input.now)],
        );
        const selected = await client.query(
          `SELECT request_id
             FROM account_deletion_job
            WHERE status = 'pending'
              AND available_at <= $1
            ORDER BY requested_at, request_id
            FOR UPDATE SKIP LOCKED
            LIMIT 1`,
          [new Date(input.now)],
        );
        if (!selected.rowCount) return null;
        const result = await client.query(
          `UPDATE account_deletion_job
              SET status = 'leased',
                  attempts = attempts + 1,
                  lease_id = $2,
                  lease_expires_at = $3
            WHERE request_id = $1
            RETURNING request_id, account_id, account_hash,
                      deployment_region, billing_customer_id, attempts,
                      requested_at, completed_at, replay_until, lease_id`,
          [
            selected.rows[0].request_id,
            input.workerId,
            new Date(input.now + input.leaseMs),
          ],
        );
        const row = result.rows[0];
        if (!row) return null;
        return {
          requestId: String(row.request_id),
          accountId: String(row.account_id),
          accountHash: String(row.account_hash),
          deploymentRegion: row.deployment_region as AuthDeploymentRegion,
          billingCustomerId: row.billing_customer_id
            ? String(row.billing_customer_id)
            : null,
          attempts: Number(row.attempts),
          requestedAt: new Date(row.requested_at).getTime(),
          completedAt: new Date(row.completed_at).getTime(),
          replayUntil: new Date(row.replay_until).getTime(),
          leaseId: String(row.lease_id),
        };
      });
    },

    async completeAccountDeletionJob(input) {
      const result = await pool.query(
        `DELETE FROM account_deletion_job
          WHERE request_id = $1 AND status = 'leased' AND lease_id = $2`,
        [input.requestId, input.leaseId],
      );
      return result.rowCount === 1;
    },

    async retryAccountDeletionJob(input) {
      const result = await pool.query(
        `UPDATE account_deletion_job
            SET status = 'pending',
                available_at = $3,
                lease_id = NULL,
                lease_expires_at = NULL,
                last_error_code = $4
          WHERE request_id = $1 AND status = 'leased' AND lease_id = $2`,
        [
          input.requestId,
          input.leaseId,
          new Date(input.availableAt),
          input.errorCode,
        ],
      );
      return result.rowCount === 1;
    },

    async countOverdueAccountDeletionJobs(cutoff) {
      const result = await pool.query(
        `SELECT count(*)::integer AS count
           FROM account_deletion_job
          WHERE requested_at <= $1`,
        [new Date(cutoff)],
      );
      return Number(result.rows[0]?.count ?? 0);
    },

    async listAccountIds() {
      const result = await pool.query("SELECT id FROM auth_user ORDER BY id");
      return result.rows.map(({ id }) => String(id));
    },

    async listActiveDeletionMarkers(now) {
      const result = await pool.query(
        `SELECT request_id, account_hash, deployment_region,
                requested_at, completed_at, replay_until
           FROM account_deletion_marker
          WHERE replay_until > $1
          ORDER BY requested_at, request_id`,
        [new Date(now)],
      );
      return result.rows.map((row) => ({
        requestId: String(row.request_id),
        accountHash: String(row.account_hash),
        deploymentRegion: row.deployment_region as AuthDeploymentRegion,
        requestedAt: new Date(row.requested_at).getTime(),
        completedAt: new Date(row.completed_at).getTime(),
        replayUntil: new Date(row.replay_until).getTime(),
      }));
    },

    async deleteAccountsById(accountIds) {
      if (accountIds.length === 0) return 0;
      const result = await pool.query(
        "DELETE FROM auth_user WHERE id = ANY($1::uuid[]) RETURNING id",
        [[...new Set(accountIds)]],
      );
      return result.rowCount ?? 0;
    },
  };
}
