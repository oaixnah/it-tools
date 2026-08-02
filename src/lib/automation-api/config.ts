import {
  readAuthServerConfig,
  type AuthDeploymentRegion,
} from "@/lib/auth/config";
import { readBillingServerConfig } from "@/lib/billing/config";

export interface AutomationApiServerConfig {
  deploymentRegion: AuthDeploymentRegion;
  hmacSecret: string;
}

export function readAutomationApiServerConfig(
  environment: NodeJS.ProcessEnv = process.env,
): AutomationApiServerConfig | null {
  const auth = readAuthServerConfig(environment);
  const billing = readBillingServerConfig(environment);
  const hmacSecret = environment.AUTOMATION_API_KEY_SECRET?.trim() ?? "";
  if (
    environment.IT_TOOLS_AUTOMATION_API_ENABLED !== "true" ||
    !auth ||
    auth.deploymentRegion !== "global" ||
    !billing ||
    hmacSecret.length < 32
  ) {
    return null;
  }
  return { deploymentRegion: auth.deploymentRegion, hmacSecret };
}
