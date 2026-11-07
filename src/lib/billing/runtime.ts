import { readAuthServerConfig } from "@/lib/auth/config";
import { getAuthRuntime } from "@/lib/auth/server";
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

export function getBillingRuntime(): BillingRuntime | null {
  if (!globalThis.itToolsBillingRuntime) {
    globalThis.itToolsBillingRuntime = createBillingRuntime() ?? undefined;
  }
  return globalThis.itToolsBillingRuntime ?? null;
}
