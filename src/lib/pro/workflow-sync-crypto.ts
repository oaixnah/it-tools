import {
  parseSavedWorkflowArtifact,
  serializeSavedWorkflowArtifact,
  validateSavedWorkflow,
  type SavedWorkflow,
} from "@/lib/workspace/saved-workflows";
import {
  isEncryptedWorkflowSyncEnvelope,
  isUuid,
  proContractSchemaVersion,
  workflowSyncAlgorithm,
  workflowSyncContentVersion,
  type EncryptedWorkflowSyncEnvelope,
} from "./contracts";

const workflowSyncKeyBytes = 32;
const workflowSyncIvBytes = 12;
const workflowSyncTagBits = 128;

export type WorkflowSyncCryptoErrorCode =
  | "INVALID_WORKFLOW"
  | "INVALID_METADATA"
  | "INVALID_KEY"
  | "INVALID_ENVELOPE"
  | "ENCRYPTION_FAILED"
  | "DECRYPTION_FAILED";

export type WorkflowSyncCryptoResult<T> =
  { ok: true; value: T } | { ok: false; error: WorkflowSyncCryptoErrorCode };

export interface GeneratedWorkflowSyncKey {
  key: CryptoKey;
  recoveryCode: string;
}

type RandomBytes = (length: number) => Uint8Array;

function secureRandomBytes(length: number) {
  return crypto.getRandomValues(new Uint8Array(length));
}

function toArrayBuffer(bytes: Uint8Array) {
  return bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength,
  ) as ArrayBuffer;
}

function encodeBase64Url(bytes: Uint8Array) {
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 8192) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
  }
  return btoa(binary)
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/u, "");
}

function decodeBase64Url(value: string) {
  if (!/^[A-Za-z0-9_-]+$/u.test(value) || value.length % 4 === 1) return null;
  const padding = "=".repeat((4 - (value.length % 4)) % 4);
  try {
    const binary = atob(
      `${value.replaceAll("-", "+").replaceAll("_", "/")}${padding}`,
    );
    const bytes = Uint8Array.from(binary, (character) =>
      character.charCodeAt(0),
    );
    return encodeBase64Url(bytes) === value ? bytes : null;
  } catch {
    return null;
  }
}

export function isWorkflowSyncCryptoKey(key: CryptoKey) {
  try {
    const algorithm = key.algorithm as AesKeyAlgorithm;
    return (
      key.type === "secret" &&
      algorithm.name === "AES-GCM" &&
      algorithm.length === 256 &&
      key.usages.includes("encrypt") &&
      key.usages.includes("decrypt")
    );
  } catch {
    return false;
  }
}

async function importRawKey(rawKey: Uint8Array) {
  return crypto.subtle.importKey(
    "raw",
    toArrayBuffer(rawKey),
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function generateWorkflowSyncKey(
  randomBytes: RandomBytes = secureRandomBytes,
): Promise<WorkflowSyncCryptoResult<GeneratedWorkflowSyncKey>> {
  let rawKey: Uint8Array | null = null;
  try {
    rawKey = randomBytes(workflowSyncKeyBytes);
    if (rawKey.byteLength !== workflowSyncKeyBytes) {
      return { ok: false, error: "INVALID_KEY" };
    }
    return {
      ok: true,
      value: {
        key: await importRawKey(rawKey),
        recoveryCode: encodeBase64Url(rawKey),
      },
    };
  } catch {
    return { ok: false, error: "INVALID_KEY" };
  } finally {
    rawKey?.fill(0);
  }
}

export async function importWorkflowSyncRecoveryCode(
  recoveryCode: string,
): Promise<WorkflowSyncCryptoResult<CryptoKey>> {
  const rawKey = decodeBase64Url(recoveryCode);
  if (!rawKey || rawKey.byteLength !== workflowSyncKeyBytes) {
    return { ok: false, error: "INVALID_KEY" };
  }
  try {
    return { ok: true, value: await importRawKey(rawKey) };
  } catch {
    return { ok: false, error: "INVALID_KEY" };
  } finally {
    rawKey.fill(0);
  }
}

export function createWorkflowSyncAdditionalData(
  envelope: Pick<
    EncryptedWorkflowSyncEnvelope,
    | "schemaVersion"
    | "kind"
    | "resourceId"
    | "ownerId"
    | "keyVersion"
    | "contentVersion"
    | "algorithm"
    | "updatedAt"
    | "deviceId"
  >,
) {
  return new TextEncoder().encode(
    JSON.stringify({
      schemaVersion: envelope.schemaVersion,
      kind: envelope.kind,
      resourceId: envelope.resourceId,
      ownerId: envelope.ownerId,
      keyVersion: envelope.keyVersion,
      contentVersion: envelope.contentVersion,
      algorithm: envelope.algorithm,
      updatedAt: envelope.updatedAt,
      deviceId: envelope.deviceId,
    }),
  );
}

export async function encryptSavedWorkflowForSync(
  workflow: SavedWorkflow,
  options: {
    ownerId: string;
    deviceId: string;
    key: CryptoKey;
    keyVersion?: number;
    updatedAt?: number;
    randomBytes?: RandomBytes;
  },
): Promise<WorkflowSyncCryptoResult<EncryptedWorkflowSyncEnvelope>> {
  const validated = validateSavedWorkflow(workflow);
  if (!validated.ok) return { ok: false, error: "INVALID_WORKFLOW" };
  const keyVersion = options.keyVersion ?? 1;
  const updatedAt = options.updatedAt ?? workflow.updatedAt;
  const metadata = {
    schemaVersion: proContractSchemaVersion,
    kind: "encrypted-workflow" as const,
    resourceId: workflow.id,
    ownerId: options.ownerId,
    keyVersion,
    contentVersion: workflowSyncContentVersion,
    algorithm: workflowSyncAlgorithm,
    updatedAt,
    deviceId: options.deviceId,
  };
  if (
    !isUuid(metadata.resourceId) ||
    !isUuid(metadata.ownerId) ||
    !isUuid(metadata.deviceId) ||
    !Number.isSafeInteger(keyVersion) ||
    keyVersion < 1 ||
    keyVersion > 255 ||
    !Number.isSafeInteger(updatedAt) ||
    updatedAt < 0
  ) {
    return { ok: false, error: "INVALID_METADATA" };
  }
  if (!isWorkflowSyncCryptoKey(options.key)) {
    return { ok: false, error: "INVALID_KEY" };
  }
  let iv: Uint8Array | null = null;
  try {
    iv = (options.randomBytes ?? secureRandomBytes)(workflowSyncIvBytes);
    if (iv.byteLength !== workflowSyncIvBytes) {
      return { ok: false, error: "INVALID_METADATA" };
    }
    const ciphertext = await crypto.subtle.encrypt(
      {
        name: "AES-GCM",
        iv: toArrayBuffer(iv),
        additionalData: toArrayBuffer(
          createWorkflowSyncAdditionalData(metadata),
        ),
        tagLength: workflowSyncTagBits,
      },
      options.key,
      new TextEncoder().encode(serializeSavedWorkflowArtifact(validated.value)),
    );
    const envelope = {
      ...metadata,
      iv: encodeBase64Url(iv),
      ciphertext: encodeBase64Url(new Uint8Array(ciphertext)),
    };
    return isEncryptedWorkflowSyncEnvelope(envelope)
      ? { ok: true, value: envelope }
      : { ok: false, error: "ENCRYPTION_FAILED" };
  } catch {
    return { ok: false, error: "ENCRYPTION_FAILED" };
  } finally {
    iv?.fill(0);
  }
}

export async function decryptSavedWorkflowFromSync(
  envelope: EncryptedWorkflowSyncEnvelope,
  key: CryptoKey,
  options: { createId?: () => string } = {},
): Promise<WorkflowSyncCryptoResult<SavedWorkflow>> {
  if (!isEncryptedWorkflowSyncEnvelope(envelope)) {
    return { ok: false, error: "INVALID_ENVELOPE" };
  }
  if (!isWorkflowSyncCryptoKey(key)) {
    return { ok: false, error: "INVALID_KEY" };
  }
  const iv = decodeBase64Url(envelope.iv);
  const ciphertext = decodeBase64Url(envelope.ciphertext);
  if (!iv || !ciphertext) return { ok: false, error: "INVALID_ENVELOPE" };
  try {
    const plaintext = await crypto.subtle.decrypt(
      {
        name: "AES-GCM",
        iv: toArrayBuffer(iv),
        additionalData: toArrayBuffer(
          createWorkflowSyncAdditionalData(envelope),
        ),
        tagLength: workflowSyncTagBits,
      },
      key,
      toArrayBuffer(ciphertext),
    );
    const serialized = new TextDecoder("utf-8", { fatal: true }).decode(
      plaintext,
    );
    const parsed = parseSavedWorkflowArtifact(serialized, {
      createId: options.createId,
      now: envelope.updatedAt,
    });
    if (!parsed.ok) return { ok: false, error: "INVALID_WORKFLOW" };
    const restored = {
      ...parsed.value,
      id: envelope.resourceId,
      createdAt: envelope.updatedAt,
      updatedAt: envelope.updatedAt,
    };
    const validated = validateSavedWorkflow(restored);
    return validated.ok
      ? { ok: true, value: validated.value }
      : { ok: false, error: "INVALID_WORKFLOW" };
  } catch {
    return { ok: false, error: "DECRYPTION_FAILED" };
  } finally {
    iv.fill(0);
    ciphertext.fill(0);
  }
}
