import { createBillingAccountEntitlementAdapter } from "@/lib/auth/adapters";
import { readAuthServerConfig } from "@/lib/auth/config";
import { getAuthRuntime } from "@/lib/auth/server";
import { createPostgresBillingRepository } from "@/lib/billing/repository";
import { readAutomationApiServerConfig } from "./config";
import { createGlobalSingleton } from "@/lib/server/singleton";
import { createPostgresAutomationApiRepository } from "./repository";

export function createAutomationApiRuntime(
  environment: NodeJS.ProcessEnv = process.env,
) {
  const auth = getAuthRuntime();
  const authConfig = readAuthServerConfig(environment);
  const config = readAutomationApiServerConfig(environment);
  if (!auth || !authConfig || !config) return null;
  return {
    auth: auth.auth,
    authConfig,
    config,
    repository: createPostgresAutomationApiRepository(auth.pool),
    entitlements: createBillingAccountEntitlementAdapter(
      createPostgresBillingRepository(auth.pool),
    ),
  };
}

type AutomationApiRuntime = NonNullable<
  ReturnType<typeof createAutomationApiRuntime>
>;

declare global {
  var itToolsAutomationApiRuntime: AutomationApiRuntime | undefined;
}

const automationApiRuntimeSingleton =
  createGlobalSingleton<AutomationApiRuntime>("itToolsAutomationApiRuntime");

export function getAutomationApiRuntime(): AutomationApiRuntime | null {
  return automationApiRuntimeSingleton.getOrCreate(createAutomationApiRuntime);
}
