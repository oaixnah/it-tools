import { createBillingAccountEntitlementAdapter } from "@/lib/auth/adapters";
import { readAuthServerConfig } from "@/lib/auth/config";
import { getAuthRuntime } from "@/lib/auth/server";
import { createPostgresBillingRepository } from "@/lib/billing/repository";
import { readTeamSpacesServerConfig } from "./config";
import { createGlobalSingleton } from "@/lib/server/singleton";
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

const teamSpacesRuntimeSingleton = createGlobalSingleton<TeamSpacesRuntime>(
  "itToolsTeamSpacesRuntime",
);

export function getTeamSpacesRuntime(): TeamSpacesRuntime | null {
  return teamSpacesRuntimeSingleton.getOrCreate(createTeamSpacesRuntime);
}
