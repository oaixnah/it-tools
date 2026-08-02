import {
  authDeploymentRegions,
  readAuthServerConfig,
  type AuthDeploymentRegion,
} from "@/lib/auth/config";

export interface AccountLifecycleServerConfig {
  deploymentRegion: AuthDeploymentRegion;
  deletionSecret: string;
}

export interface AccountLifecyclePublicAvailability {
  resetSyncKey: boolean;
  deleteAccount: boolean;
}

function nonEmpty(value: string | undefined) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

export function readAccountLifecycleServerConfig(
  environment: NodeJS.ProcessEnv = process.env,
): AccountLifecycleServerConfig | null {
  const auth = readAuthServerConfig(environment);
  const deletionSecret = nonEmpty(environment.ACCOUNT_DELETION_SECRET);
  if (
    !auth ||
    environment.IT_TOOLS_ACCOUNT_LIFECYCLE_ENABLED !== "true" ||
    !deletionSecret ||
    deletionSecret.length < 32 ||
    !authDeploymentRegions.includes(auth.deploymentRegion)
  ) {
    return null;
  }
  return {
    deploymentRegion: auth.deploymentRegion,
    deletionSecret,
  };
}

export function getAccountLifecyclePublicAvailability(
  environment: NodeJS.ProcessEnv = process.env,
): AccountLifecyclePublicAvailability {
  const available = Boolean(readAccountLifecycleServerConfig(environment));
  return { resetSyncKey: available, deleteAccount: available };
}
