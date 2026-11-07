import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

const migration = readFileSync(
  new URL("../../../migrations/003-workflow-sync.sql", import.meta.url),
  "utf8",
);

describe("workflow sync PostgreSQL migration", () => {
  it("fails closed when either ciphertext or tombstone required fields are null", () => {
    for (const column of [
      "key_version",
      "content_version",
      "algorithm",
      "iv",
      "ciphertext",
      "client_updated_at",
      "client_deleted_at",
    ]) {
      expect(migration).toContain(`"${column}" IS NOT NULL`);
    }
  });

  it("keeps idempotency metadata separate from ciphertext", () => {
    const operationTable = migration.slice(
      migration.indexOf('CREATE TABLE "workflow_sync_operation"'),
      migration.indexOf('CREATE INDEX "workflow_sync_operation_retention_idx"'),
    );
    expect(operationTable).toContain('"request_hash"');
    expect(operationTable).toContain('"response_etag"');
    expect(operationTable).not.toContain('"ciphertext"');
    expect(operationTable).not.toContain("plaintext");
    expect(migration).toContain("ON DELETE CASCADE");
  });
});
