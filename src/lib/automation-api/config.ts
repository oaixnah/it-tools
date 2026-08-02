import {
  readAuthServerConfig,
  type AuthDeploymentRegion,
} from "@/lib/auth/config";
import { readBillingServerConfig } from "@/lib/billing/config";
import {
  readRegionalHmacKeyring,
  type RegionalHmacKeyring,
} from "@/lib/security/regional-hmac";

export interface AutomationApiServerConfig {
  deploymentRegion: AuthDeploymentRegion;
  hmacKeyring: RegionalHmacKeyring;
}

export function readAutomationApiServerConfig(
  environment: NodeJS.ProcessEnv = process.env,
): AutomationApiServerConfig | null {
  const auth = readAuthServerConfig(environment);
  const billing = readBillingServerConfig(environment);
  const hmacKeyring = readRegionalHmacKeyring(
    environment,
    "AUTOMATION_API_KEY_SECRET",
    "AUTOMATION_API_KEY_SECRET_PREVIOUS",
  );
  if (
    environment.IT_TOOLS_AUTOMATION_API_ENABLED !== "true" ||
    !auth ||
    auth.deploymentRegion !== "global" ||
    !billing ||
    !hmacKeyring
  ) {
    return null;
  }
  return { deploymentRegion: auth.deploymentRegion, hmacKeyring };
}
