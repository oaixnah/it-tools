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

export interface AccountLifecycleRepository {
  readBillingCustomerId(accountId: string): Promise<string | null>;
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
  private readonly resetOperations = new Map<
    string,
    { accountId: string; requestId: string }
  >();

  async readBillingCustomerId(accountId: string) {
    return this.customerIds.get(accountId) ?? null;
  }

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
    if (!this.accounts.has(input.accountId)) return "conflict";
    this.accounts.delete(input.accountId);
    this.sessionAccounts.delete(input.accountId);
    this.syncAccounts.delete(input.accountId);
    this.customerIds.delete(input.accountId);
    this.syncKeyVersions.delete(input.accountId);
    this.deletionMarkers.set(input.accountHash, {
      requestId: input.requestId,
      accountHash: input.accountHash,
      deploymentRegion: input.deploymentRegion,
      requestedAt: input.now,
      completedAt: input.now,
      replayUntil: input.replayUntil,
    });
    return "accepted";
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
    async readBillingCustomerId(accountId) {
      const result = await pool.query(
        `SELECT stripe_customer_id
           FROM billing_customer
          WHERE account_id = $1`,
        [accountId],
      );
      return result.rows[0]?.stripe_customer_id ?? null;
    },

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
        await client.query("DELETE FROM auth_user WHERE id = $1", [
          input.accountId,
        ]);
        return "accepted";
      });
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
