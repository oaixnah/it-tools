import { readAuthServerConfig } from "@/lib/auth/config";
import { getAuthRuntime } from "@/lib/auth/server";
import { createGlobalSingleton } from "@/lib/server/singleton";
import { readBillingServerConfig } from "./config";
import { createStripeBillingProvider } from "./provider";
import { createPostgresBillingRepository } from "./repository";

export function createBillingRuntime() {
  const authRuntime = getAuthRuntime();
  const authConfig = readAuthServerConfig();
  const billingConfig = readBillingServerConfig();
  if (
    !authRuntime ||
    !authConfig ||
    authConfig.deploymentRegion !== "global" ||
    !billingConfig
  ) {
    return null;
  }
  return {
    auth: authRuntime.auth,
    authConfig,
    billingConfig,
    repository: createPostgresBillingRepository(authRuntime.pool),
    provider: createStripeBillingProvider(billingConfig),
  };
}

type BillingRuntime = NonNullable<ReturnType<typeof createBillingRuntime>>;

declare global {
  var itToolsBillingRuntime: BillingRuntime | undefined;
}

const billingRuntimeSingleton = createGlobalSingleton<BillingRuntime>(
  "itToolsBillingRuntime",
);

export function getBillingRuntime(): BillingRuntime | null {
  return billingRuntimeSingleton.getOrCreate(createBillingRuntime);
}
