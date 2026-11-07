import {
  createSavedWorkflow,
  getSavedWorkflowToolSlugs,
  validateSavedWorkflow,
  type SavedWorkflow,
} from "@/lib/workspace/saved-workflows";
import { isUuid } from "./contracts";

export const workflowSyncVerificationName = "IT Tools encrypted sync key check";
const workflowSyncVerificationTools = [
  "json-formatter",
  "yaml-formatter",
] as const;

function deriveUuid(accountId: string, namespace: number) {
  if (!isUuid(accountId) || !Number.isInteger(namespace)) return null;
  const hex = accountId.replaceAll("-", "");
  const bytes = Uint8Array.from({ length: 16 }, (_, index) => {
    const value = Number.parseInt(hex.slice(index * 2, index * 2 + 2), 16);
    return value ^ ((0x53 + namespace * 37 + index * 17) & 0xff);
  });
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const value = [...bytes]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
  return `${value.slice(0, 8)}-${value.slice(8, 12)}-${value.slice(12, 16)}-${value.slice(16, 20)}-${value.slice(20)}`;
}

export function getWorkflowSyncVerificationResourceId(accountId: string) {
  return deriveUuid(accountId, 1);
}

export function createWorkflowSyncVerificationWorkflow(
  accountId: string,
  now = Date.now(),
) {
  const id = getWorkflowSyncVerificationResourceId(accountId);
  const stepIds = [deriveUuid(accountId, 2), deriveUuid(accountId, 3)];
  if (!id || stepIds.some((stepId) => !stepId)) return null;
  let nextStep = 0;
  const result = createSavedWorkflow(
    workflowSyncVerificationName,
    workflowSyncVerificationTools,
    {
      id,
      createId: () => stepIds[nextStep++]!,
      createdAt: now,
      now,
    },
  );
  return result.ok ? result.value : null;
}

export function isWorkflowSyncVerificationWorkflow(
  value: unknown,
  accountId: string,
): value is SavedWorkflow {
  const validated = validateSavedWorkflow(value);
  return (
    validated.ok &&
    validated.value.id === getWorkflowSyncVerificationResourceId(accountId) &&
    validated.value.name === workflowSyncVerificationName &&
    getSavedWorkflowToolSlugs(validated.value).join("\0") ===
      workflowSyncVerificationTools.join("\0")
  );
}
