import { readAuthServerConfig } from "@/lib/auth/config";
import { getAuthRuntime } from "@/lib/auth/server";
import { readBillingServerConfig } from "@/lib/billing/config";
import { createStripeBillingProvider } from "@/lib/billing/provider";
import { createGlobalSingleton } from "@/lib/server/singleton";
import {
  readAccountDeletionWorkerConfig,
  readAccountLifecycleServerConfig,
} from "./config";
import { createHttpAccountDeletionLedger } from "./ledger";
import { createPostgresAccountLifecycleRepository } from "./repository";

export function createAccountLifecycleRuntime(
  environment: NodeJS.ProcessEnv = process.env,
) {
  const authRuntime = getAuthRuntime();
  const authConfig = readAuthServerConfig(environment);
  const lifecycleConfig = readAccountLifecycleServerConfig(environment);
  if (!authRuntime || !authConfig || !lifecycleConfig) return null;
  const billingConfig =
    lifecycleConfig.deploymentRegion === "global"
      ? readBillingServerConfig(environment)
      : null;
  const billingProvider = billingConfig
    ? createStripeBillingProvider(billingConfig)
    : null;
  const billingCleanup = billingProvider?.deleteCustomer
    ? {
        deleteCustomer: (customerId: string, requestId: string) =>
          billingProvider.deleteCustomer!(customerId, requestId),
      }
    : null;
  const deletionWorkerCandidate = readAccountDeletionWorkerConfig(environment);
  const deletionWorkerConfig =
    deletionWorkerCandidate?.deploymentRegion === "global" && billingCleanup
      ? deletionWorkerCandidate
      : null;
  return {
    auth: authRuntime.auth,
    authConfig,
    lifecycleConfig,
    repository: createPostgresAccountLifecycleRepository(authRuntime.pool),
    deletionWorkerConfig,
    deletionLedger: deletionWorkerConfig
      ? createHttpAccountDeletionLedger({
          url: deletionWorkerConfig.ledgerUrl,
          token: deletionWorkerConfig.ledgerToken,
        })
      : null,
    billingCleanup,
  };
}

type AccountLifecycleRuntime = NonNullable<
  ReturnType<typeof createAccountLifecycleRuntime>
>;

declare global {
  var itToolsAccountLifecycleRuntime: AccountLifecycleRuntime | undefined;
}

const accountLifecycleRuntimeSingleton =
  createGlobalSingleton<AccountLifecycleRuntime>(
    "itToolsAccountLifecycleRuntime",
  );

export function getAccountLifecycleRuntime(): AccountLifecycleRuntime | null {
  return accountLifecycleRuntimeSingleton.getOrCreate(
    createAccountLifecycleRuntime,
  );
}
