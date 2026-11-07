import type { AuthDeploymentRegion } from "@/lib/auth/config";

export const deploymentCapabilityIds = [
  "feedback",
  "auth",
  "billing",
  "workflow-sync",
  "account-lifecycle",
  "account-deletion-worker",
  "automation-api",
  "team-spaces",
] as const;

export type DeploymentCapabilityId = (typeof deploymentCapabilityIds)[number];

export const deploymentReadinessIssueCodes = [
  "REGION_INVALID",
  "FEATURE_FLAG_INVALID",
  "CONFIG_INVALID",
  "AUTH_METHOD_MISSING",
  "DEPENDENCY_UNAVAILABLE",
  "PROVIDER_NOT_ALLOWED_IN_REGION",
  "SALES_REQUIRES_WORKFLOW_SYNC",
  "DATABASE_UNAVAILABLE",
  "MIGRATION_001_MISSING",
  "MIGRATION_002_MISSING",
  "MIGRATION_003_MISSING",
  "MIGRATION_004_MISSING",
  "MIGRATION_005_MISSING",
  "MIGRATION_006_MISSING",
  "MIGRATION_007_MISSING",
] as const;

export type DeploymentReadinessIssueCode =
  (typeof deploymentReadinessIssueCodes)[number];

export type DeploymentCapabilityState = "disabled" | "ready" | "error";

export interface DeploymentCapabilityReadiness {
  id: DeploymentCapabilityId;
  state: DeploymentCapabilityState;
  issues: readonly DeploymentReadinessIssueCode[];
}

export interface DeploymentConfigurationReport {
  schemaVersion: 1;
  ok: boolean;
  deploymentRegion: AuthDeploymentRegion | null;
  issues: readonly DeploymentReadinessIssueCode[];
  capabilities: readonly DeploymentCapabilityReadiness[];
}

export interface DeploymentReadinessReport extends DeploymentConfigurationReport {
  checkedAt: string;
}

export type DeploymentReadinessErrorCode = "UNAUTHORIZED" | "UNAVAILABLE";
