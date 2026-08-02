import { createBillingAccountEntitlementAdapter } from "@/lib/auth/adapters";
import { readAuthServerConfig } from "@/lib/auth/config";
import { getAuthRuntime } from "@/lib/auth/server";
import { createPostgresBillingRepository } from "@/lib/billing/repository";
import { readTeamSpacesServerConfig } from "./config";
import { createPostgresTeamSpacesRepository } from "./repository";

export function createTeamSpacesRuntime(
  environment: NodeJS.ProcessEnv = process.env,
) {
  const auth = getAuthRuntime();
  const authConfig = readAuthServerConfig(environment);
  const config = readTeamSpacesServerConfig(environment);
  if (!auth || !authConfig || !config) return null;
  return {
    auth: auth.auth,
    authConfig,
    config,
    repository: createPostgresTeamSpacesRepository(auth.pool),
    entitlements: createBillingAccountEntitlementAdapter(
      createPostgresBillingRepository(auth.pool),
    ),
  };
}

type TeamSpacesRuntime = NonNullable<
  ReturnType<typeof createTeamSpacesRuntime>
>;

declare global {
  var itToolsTeamSpacesRuntime: TeamSpacesRuntime | undefined;
}

export function getTeamSpacesRuntime(): TeamSpacesRuntime | null {
  if (!globalThis.itToolsTeamSpacesRuntime) {
    globalThis.itToolsTeamSpacesRuntime =
      createTeamSpacesRuntime() ?? undefined;
  }
  return globalThis.itToolsTeamSpacesRuntime ?? null;
}
