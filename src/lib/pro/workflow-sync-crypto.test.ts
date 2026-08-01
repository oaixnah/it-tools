import { describe, expect, it } from "vitest";

import { createSavedWorkflow } from "@/lib/workspace/saved-workflows";
import {
  decryptSavedWorkflowFromSync,
  encryptSavedWorkflowForSync,
  generateWorkflowSyncKey,
  importWorkflowSyncRecoveryCode,
} from "./workflow-sync-crypto";

function idFactory(start = 10) {
  let next = start;
  return () => `00000000-0000-4000-8000-${String(next++).padStart(12, "0")}`;
}

function workflow() {
  const created = createSavedWorkflow(
    "Private JSON to YAML",
    ["json-formatter", "yaml-formatter"],
    { createId: idFactory(), now: 1_000 },
  );
  if (!created.ok) throw new Error(created.error.message);
  return created.value;
}

const ownerId = "00000000-0000-4000-8000-000000000001";
const otherOwnerId = "00000000-0000-4000-8000-000000000002";
const deviceId = "00000000-0000-4000-8000-000000000003";

async function key(byte: number) {
  const generated = await generateWorkflowSyncKey(() =>
    new Uint8Array(32).fill(byte),
  );
  if (!generated.ok) throw new Error(generated.error);
  return generated.value;
}

describe("workflow sync key recovery", () => {
  it("generates a user-held recovery code and imports a non-extractable key", async () => {
    const generated = await key(7);
    expect(generated.recoveryCode).toMatch(/^[A-Za-z0-9_-]{43}$/u);
    expect(generated.key.extractable).toBe(false);
    const imported = await importWorkflowSyncRecoveryCode(
      generated.recoveryCode,
    );
    expect(imported.ok).toBe(true);
    if (imported.ok) expect(imported.value.extractable).toBe(false);
  });

  it("rejects malformed, non-canonical, and wrong-length recovery codes", async () => {
    await expect(importWorkflowSyncRecoveryCode("A")).resolves.toEqual({
      ok: false,
      error: "INVALID_KEY",
    });
    await expect(importWorkflowSyncRecoveryCode("AB")).resolves.toEqual({
      ok: false,
      error: "INVALID_KEY",
    });
    await expect(
      importWorkflowSyncRecoveryCode("+".repeat(43)),
    ).resolves.toEqual({ ok: false, error: "INVALID_KEY" });
  });
});

describe("saved workflow encryption", () => {
  it("round-trips configuration while preserving only the stable resource ID", async () => {
    const original = workflow();
    const generated = await key(7);
    const encrypted = await encryptSavedWorkflowForSync(original, {
      ownerId,
      deviceId,
      key: generated.key,
      updatedAt: 2_000,
      randomBytes: () => new Uint8Array(12).fill(3),
    });
    expect(encrypted.ok).toBe(true);
    if (!encrypted.ok) return;
    const serializedEnvelope = JSON.stringify(encrypted.value);
    expect(serializedEnvelope).not.toContain(original.name);
    expect(serializedEnvelope).not.toContain("json-formatter");
    expect(serializedEnvelope).not.toContain("yaml-formatter");
    expect(serializedEnvelope).not.toContain("toolInput");

    const restored = await decryptSavedWorkflowFromSync(
      encrypted.value,
      generated.key,
      { createId: idFactory(30) },
    );
    expect(restored.ok).toBe(true);
    if (!restored.ok) return;
    expect(restored.value.id).toBe(original.id);
    expect(restored.value.name).toBe(original.name);
    expect(restored.value.steps.map((step) => step.toolSlug)).toEqual([
      "json-formatter",
      "yaml-formatter",
    ]);
    expect(restored.value.steps[0]!.id).not.toBe(original.steps[0]!.id);
    expect(restored.value.updatedAt).toBe(2_000);
  });

  it("fails closed for a wrong key and authenticated metadata or ciphertext changes", async () => {
    const firstKey = await key(7);
    const secondKey = await key(8);
    const encrypted = await encryptSavedWorkflowForSync(workflow(), {
      ownerId,
      deviceId,
      key: firstKey.key,
      randomBytes: () => new Uint8Array(12).fill(3),
    });
    if (!encrypted.ok) throw new Error(encrypted.error);

    await expect(
      decryptSavedWorkflowFromSync(encrypted.value, secondKey.key),
    ).resolves.toEqual({ ok: false, error: "DECRYPTION_FAILED" });
    await expect(
      decryptSavedWorkflowFromSync(
        { ...encrypted.value, ownerId: otherOwnerId },
        firstKey.key,
      ),
    ).resolves.toEqual({ ok: false, error: "DECRYPTION_FAILED" });
    await expect(
      decryptSavedWorkflowFromSync(
        {
          ...encrypted.value,
          ciphertext: `B${encrypted.value.ciphertext.slice(1)}`,
        },
        firstKey.key,
      ),
    ).resolves.toEqual({ ok: false, error: "DECRYPTION_FAILED" });
  });

  it("rejects invalid workflow metadata and IV generation before encryption", async () => {
    const generated = await key(7);
    await expect(
      encryptSavedWorkflowForSync(workflow(), {
        ownerId: "not-an-account",
        deviceId,
        key: generated.key,
      }),
    ).resolves.toEqual({ ok: false, error: "INVALID_METADATA" });
    await expect(
      encryptSavedWorkflowForSync(workflow(), {
        ownerId,
        deviceId,
        key: generated.key,
        randomBytes: () => new Uint8Array(11),
      }),
    ).resolves.toEqual({ ok: false, error: "INVALID_METADATA" });
  });
});
