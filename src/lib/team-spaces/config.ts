import { readAuthServerConfig } from "@/lib/auth/config";
import { readBillingServerConfig } from "@/lib/billing/config";
import {
  readRegionalHmacKeyring,
  type RegionalHmacKeyring,
} from "@/lib/security/regional-hmac";

export interface TeamSpacesServerConfig {
  deploymentRegion: "global";
  inviteHmacKeyring: RegionalHmacKeyring;
}

export function readTeamSpacesServerConfig(
  environment: NodeJS.ProcessEnv = process.env,
): TeamSpacesServerConfig | null {
  const auth = readAuthServerConfig(environment);
  const billing = readBillingServerConfig(environment);
  const inviteHmacKeyring = readRegionalHmacKeyring(
    environment,
    "TEAM_INVITE_SECRET",
    "TEAM_INVITE_SECRET_PREVIOUS",
  );
  if (
    environment.IT_TOOLS_TEAM_SPACES_ENABLED !== "true" ||
    !auth ||
    auth.deploymentRegion !== "global" ||
    !billing ||
    !inviteHmacKeyring
  ) {
    return null;
  }
  return { deploymentRegion: "global", inviteHmacKeyring };
}
