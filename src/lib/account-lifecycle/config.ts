import {
  authDeploymentRegions,
  readAuthServerConfig,
  type AuthDeploymentRegion,
} from "@/lib/auth/config";
import { readBillingServerConfig } from "@/lib/billing/config";

export interface AccountLifecycleServerConfig {
  deploymentRegion: AuthDeploymentRegion;
  deletionSecret: string;
}

export interface AccountDeletionWorkerConfig {
  deploymentRegion: AuthDeploymentRegion;
  workerSecret: string;
  ledgerUrl: string;
  ledgerToken: string;
}

export interface AccountLifecyclePublicAvailability {
  resetSyncKey: boolean;
  deleteAccount: boolean;
}

function nonEmpty(value: string | undefined) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function ledgerUrl(value: string | undefined) {
  try {
    const url = new URL(value ?? "");
    return url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash
      ? url.href
      : null;
  } catch {
    return null;
  }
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

export function readAccountDeletionWorkerConfig(
  environment: NodeJS.ProcessEnv = process.env,
): AccountDeletionWorkerConfig | null {
  const lifecycle = readAccountLifecycleServerConfig(environment);
  const workerSecret = nonEmpty(environment.ACCOUNT_DELETION_WORKER_SECRET);
  const url = ledgerUrl(environment.ACCOUNT_DELETION_LEDGER_URL);
  const ledgerToken = nonEmpty(environment.ACCOUNT_DELETION_LEDGER_TOKEN);
  if (
    !lifecycle ||
    !workerSecret ||
    workerSecret.length < 32 ||
    !url ||
    !ledgerToken ||
    ledgerToken.length < 32 ||
    environment.ACCOUNT_DELETION_LEDGER_REGION !== lifecycle.deploymentRegion
  ) {
    return null;
  }
  return {
    deploymentRegion: lifecycle.deploymentRegion,
    workerSecret,
    ledgerUrl: url,
    ledgerToken,
  };
}

export function getAccountLifecyclePublicAvailability(
  environment: NodeJS.ProcessEnv = process.env,
): AccountLifecyclePublicAvailability {
  const resetSyncKey = Boolean(readAccountLifecycleServerConfig(environment));
  const deletionWorker = readAccountDeletionWorkerConfig(environment);
  return {
    resetSyncKey,
    deleteAccount: Boolean(
      deletionWorker?.deploymentRegion === "global" &&
      readBillingServerConfig(environment),
    ),
  };
}
