import { isUuid } from "@/lib/pro/contracts";
import type { AccountDeletionMarker } from "./repository";

export interface AccountDeletionLedger {
  deliver(marker: AccountDeletionMarker): Promise<void>;
}

function exactSuccess(value: unknown, requestId: string) {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    Object.keys(value).sort().join(",") === "ok,reference" &&
    (value as { ok?: unknown }).ok === true &&
    (value as { reference?: unknown }).reference === requestId
  );
}

async function readAcknowledgement(response: Response) {
  const declaredLength = Number(response.headers.get("content-length") ?? 0);
  if (declaredLength > 2_048) throw new Error("DELETION_LEDGER_REJECTED");
  const body = await response.text();
  if (body.length > 2_048) throw new Error("DELETION_LEDGER_REJECTED");
  try {
    return JSON.parse(body) as unknown;
  } catch {
    throw new Error("DELETION_LEDGER_REJECTED");
  }
}

export function createHttpAccountDeletionLedger(input: {
  url: string;
  token: string;
  fetcher?: typeof fetch;
}): AccountDeletionLedger {
  return {
    async deliver(marker) {
      if (
        !isUuid(marker.requestId) ||
        !/^[a-f0-9]{64}$/u.test(marker.accountHash)
      ) {
        throw new Error("INVALID_DELETION_MARKER");
      }
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10_000);
      try {
        const response = await (input.fetcher ?? fetch)(input.url, {
          method: "PUT",
          cache: "no-store",
          signal: controller.signal,
          headers: {
            Accept: "application/json",
            Authorization: `Bearer ${input.token}`,
            "Content-Type": "application/json",
            "Idempotency-Key": marker.requestId,
          },
          body: JSON.stringify({
            schemaVersion: 1,
            requestId: marker.requestId,
            accountHash: marker.accountHash,
            deploymentRegion: marker.deploymentRegion,
            requestedAt: marker.requestedAt,
            completedAt: marker.completedAt,
            replayUntil: marker.replayUntil,
          }),
        });
        const value = await readAcknowledgement(response);
        if (!response.ok || !exactSuccess(value, marker.requestId)) {
          throw new Error("DELETION_LEDGER_REJECTED");
        }
      } finally {
        clearTimeout(timeout);
      }
    },
  };
}
