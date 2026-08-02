import { readAuthServerConfig } from "@/lib/auth/config";
import { readBillingServerConfig } from "@/lib/billing/config";

export interface TeamSpacesServerConfig {
  deploymentRegion: "global";
  inviteHmacSecret: string;
}

export function readTeamSpacesServerConfig(
  environment: NodeJS.ProcessEnv = process.env,
): TeamSpacesServerConfig | null {
  const auth = readAuthServerConfig(environment);
  const billing = readBillingServerConfig(environment);
  const inviteHmacSecret = environment.TEAM_INVITE_SECRET?.trim() ?? "";
  if (
    environment.IT_TOOLS_TEAM_SPACES_ENABLED !== "true" ||
    !auth ||
    auth.deploymentRegion !== "global" ||
    !billing ||
    inviteHmacSecret.length < 32
  ) {
    return null;
  }
  return { deploymentRegion: "global", inviteHmacSecret };
}
