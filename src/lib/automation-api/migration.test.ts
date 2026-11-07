import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";

describe("automation API migration", () => {
  it("stores hashed keys and anonymous usage without request content", async () => {
    const sql = await readFile(
      new URL("../../../migrations/006-automation-api.sql", import.meta.url),
      "utf8",
    );
    expect(sql).toContain('CREATE TABLE "automation_api_key"');
    expect(sql).toContain('"key_hash"');
    expect(sql).toContain('CREATE TABLE "automation_run_event"');
    expect(sql).toContain('CREATE TABLE "automation_run_operation"');
    expect(sql).not.toMatch(
      /raw_key|secret|request_body|input|output|ciphertext/u,
    );
    expect(sql).toContain("ON DELETE CASCADE");
  });
});
