export type DeploymentRuntimeRegion = "global" | "cn";

export type DeploymentRuntimeIssue =
  | "REGION_INVALID"
  | "PUBLIC_ORIGIN_INVALID"
  | "REVISION_INVALID"
  | "FEATURE_FLAG_INVALID"
  | "CN_SERVER_FEATURE_ENABLED"
  | "CN_PROVIDER_CONFIGURED"
  | "AUTH_ORIGIN_MISMATCH"
  | "LEDGER_REGION_MISMATCH";

export interface DeploymentRuntimeReport {
  schemaVersion: 1;
  ok: boolean;
  region: DeploymentRuntimeRegion | null;
  origin: string | null;
  revision: string | null;
  issues: DeploymentRuntimeIssue[];
}

export function evaluateDeploymentRuntime(
  environment?: NodeJS.ProcessEnv | Record<string, string | undefined>,
  options?: { production?: boolean },
): DeploymentRuntimeReport;

export const deploymentRuntimeFeatureFlags: readonly string[];
export const deploymentRuntimeCnForbiddenProviders: readonly string[];
