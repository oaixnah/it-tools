import {
  accountLifecycleSchemaVersion,
  isAccountLifecycleResponse,
  type AccountLifecycleOperation,
  type AccountLifecycleResponse,
} from "./contracts";

type Fetcher = typeof fetch;

export async function requestAccountLifecycleOperation(input: {
  operation: AccountLifecycleOperation;
  requestId: string;
  confirmation: string;
  fetcher?: Fetcher;
}): Promise<AccountLifecycleResponse> {
  const path =
    input.operation === "reset-sync-key"
      ? "/api/account/sync-key"
      : "/api/account/delete";
  try {
    const response = await (input.fetcher ?? fetch)(path, {
      method: "POST",
      credentials: "same-origin",
      cache: "no-store",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        schemaVersion: accountLifecycleSchemaVersion,
        requestId: input.requestId,
        confirmation: input.confirmation,
      }),
    });
    const value: unknown = await response.json();
    return isAccountLifecycleResponse(value) && value.ok === response.ok
      ? value
      : {
          schemaVersion: accountLifecycleSchemaVersion,
          ok: false,
          error: "UNAVAILABLE",
          requestId: input.requestId,
        };
  } catch {
    return {
      schemaVersion: accountLifecycleSchemaVersion,
      ok: false,
      error: "UNAVAILABLE",
      requestId: input.requestId,
    };
  }
}
