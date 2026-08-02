import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";

describe("account lifecycle migration", () => {
  it("stores only HMAC deletion markers outside the account foreign-key tree", async () => {
    const sql = await readFile(
      new URL("../../../migrations/004-account-lifecycle.sql", import.meta.url),
      "utf8",
    );
    expect(sql).toContain('CREATE TABLE "account_sync_key_state"');
    expect(sql).toContain('"key_version" BETWEEN 1 AND 255');
    expect(sql).toContain('CREATE TABLE "account_deletion_marker"');
    expect(sql).toContain("^[a-f0-9]{64}$");
    expect(sql).toContain("replay_until");
    const markerDefinition = sql.slice(
      sql.indexOf('CREATE TABLE "account_deletion_marker"'),
    );
    expect(markerDefinition).not.toContain('REFERENCES "auth_user"');
    expect(markerDefinition).not.toMatch(/email|stripe_customer|ciphertext/u);
  });

  it("keeps retryable deletion jobs after the account row is removed", async () => {
    const sql = await readFile(
      new URL(
        "../../../migrations/005-account-deletion-jobs.sql",
        import.meta.url,
      ),
      "utf8",
    );
    expect(sql).toContain('CREATE TABLE "account_deletion_job"');
    expect(sql).toContain('"attempts" integer');
    expect(sql).not.toContain('"attempts" BETWEEN');
    expect(sql).toContain("LEDGER_DELIVERY_FAILED");
    expect(sql).toContain("BILLING_CLEANUP_FAILED");
    expect(sql).not.toContain('REFERENCES "auth_user"');
    expect(sql).not.toMatch(/email|ciphertext/u);
  });
});
