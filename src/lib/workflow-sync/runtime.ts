import { readAuthServerConfig } from "@/lib/auth/config";
import { getAuthRuntime } from "@/lib/auth/server";
import { createPostgresBillingRepository } from "@/lib/billing/repository";
import { deriveProEntitlementSnapshot } from "@/lib/pro/billing-projection";
import { createPostgresAccountLifecycleRepository } from "@/lib/account-lifecycle/repository";
import { createGlobalSingleton } from "@/lib/server/singleton";
import { createPostgresWorkflowSyncRepository } from "./repository";

export function createWorkflowSyncRuntime(
  environment: NodeJS.ProcessEnv = process.env,
) {
  const authRuntime = getAuthRuntime();
  const authConfig = readAuthServerConfig(environment);
  if (
    !authRuntime ||
    !authConfig ||
    environment.IT_TOOLS_WORKFLOW_SYNC_ENABLED !== "true"
  ) {
    return null;
  }
  const billing = createPostgresBillingRepository(authRuntime.pool);
  const lifecycle = createPostgresAccountLifecycleRepository(authRuntime.pool);
  return {
    auth: authRuntime.auth,
    authConfig,
    cursorSecret: authConfig.secret,
    operationSecret: authConfig.secret,
    repository: createPostgresWorkflowSyncRepository(authRuntime.pool),
    readSyncKeyVersion: (accountId: string) =>
      lifecycle.readSyncKeyVersion(accountId),
    async readEntitlement(accountId: string, now: number) {
      const result = deriveProEntitlementSnapshot(
        accountId,
        await billing.readSubscription(accountId),
        now,
      );
      return result.ok ? result.value : null;
    },
  };
}

type WorkflowSyncRuntime = NonNullable<
  ReturnType<typeof createWorkflowSyncRuntime>
>;

declare global {
  var itToolsWorkflowSyncRuntime: WorkflowSyncRuntime | undefined;
}

const workflowSyncRuntimeSingleton = createGlobalSingleton<WorkflowSyncRuntime>(
  "itToolsWorkflowSyncRuntime",
);

export function getWorkflowSyncRuntime(): WorkflowSyncRuntime | null {
  return workflowSyncRuntimeSingleton.getOrCreate(createWorkflowSyncRuntime);
}
