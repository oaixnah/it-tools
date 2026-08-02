import { readAuthServerConfig } from "@/lib/auth/config";
import { getAuthRuntime } from "@/lib/auth/server";
import { readBillingServerConfig } from "@/lib/billing/config";
import { createStripeBillingProvider } from "@/lib/billing/provider";
import { readAccountLifecycleServerConfig } from "./config";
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
  return {
    auth: authRuntime.auth,
    authConfig,
    lifecycleConfig,
    repository: createPostgresAccountLifecycleRepository(authRuntime.pool),
    billingCleanup: billingProvider?.deleteCustomer
      ? {
          deleteCustomer: (customerId: string, requestId: string) =>
            billingProvider.deleteCustomer!(customerId, requestId),
        }
      : null,
  };
}

type AccountLifecycleRuntime = NonNullable<
  ReturnType<typeof createAccountLifecycleRuntime>
>;

declare global {
  var itToolsAccountLifecycleRuntime: AccountLifecycleRuntime | undefined;
}

export function getAccountLifecycleRuntime(): AccountLifecycleRuntime | null {
  if (!globalThis.itToolsAccountLifecycleRuntime) {
    globalThis.itToolsAccountLifecycleRuntime =
      createAccountLifecycleRuntime() ?? undefined;
  }
  return globalThis.itToolsAccountLifecycleRuntime ?? null;
}
