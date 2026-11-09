import {
  authDeploymentRegions,
  readAuthServerConfig,
  type AuthDeploymentRegion,
} from "@/lib/auth/config";
import {
  readAccountDeletionWorkerConfig,
  readAccountLifecycleServerConfig,
} from "@/lib/account-lifecycle/config";
import { readAutomationApiServerConfig } from "@/lib/automation-api/config";
import { readBillingServerConfig } from "@/lib/billing/config";
import { readFeedbackConfig } from "@/lib/feedback/server";
import { readClientIpPolicy } from "@/lib/security/client-ip";
import {
  readRegionalHmacKeyring,
  type RegionalHmacKeyring,
} from "@/lib/security/regional-hmac";
import { readTeamSpacesServerConfig } from "@/lib/team-spaces/config";
import type {
  DeploymentCapabilityId,
  DeploymentCapabilityReadiness,
  DeploymentConfigurationReport,
  DeploymentReadinessIssueCode,
} from "./contracts";

const feedbackNames = [
  "NEXT_PUBLIC_TURNSTILE_SITE_KEY",
  "TURNSTILE_SECRET_KEY",
  "TURNSTILE_ALLOWED_HOSTNAMES",
  "RESEND_API_KEY",
  "FEEDBACK_FROM_EMAIL",
  "FEEDBACK_TO_EMAIL",
  "UPSTASH_REDIS_REST_URL",
  "UPSTASH_REDIS_REST_TOKEN",
  "FEEDBACK_RATE_LIMIT_SECRET",
] as const;

const authNames = [
  "DATABASE_URL",
  "BETTER_AUTH_SECRET",
  "AUTH_FROM_EMAIL",
  "GITHUB_CLIENT_ID",
  "GITHUB_CLIENT_SECRET",
] as const;

const billingNames = [
  "STRIPE_SECRET_KEY",
  "STRIPE_WEBHOOK_SECRET",
  "STRIPE_PRO_MONTHLY_PRICE_ID",
  "STRIPE_PRO_YEARLY_PRICE_ID",
  "STRIPE_PORTAL_CONFIGURATION_ID",
] as const;

const deletionWorkerNames = [
  "ACCOUNT_DELETION_WORKER_SECRET",
  "ACCOUNT_DELETION_LEDGER_URL",
  "ACCOUNT_DELETION_LEDGER_TOKEN",
] as const;

const protectedSecretNames = [
  "BETTER_AUTH_SECRET",
  "TURNSTILE_SECRET_KEY",
  "FEEDBACK_RATE_LIMIT_SECRET",
  "STRIPE_SECRET_KEY",
  "STRIPE_WEBHOOK_SECRET",
  "AUTOMATION_API_KEY_SECRET",
  "AUTOMATION_API_KEY_SECRET_PREVIOUS",
  "TEAM_INVITE_SECRET",
  "TEAM_INVITE_SECRET_PREVIOUS",
  "ACCOUNT_DELETION_SECRET",
  "ACCOUNT_DELETION_WORKER_SECRET",
  "ACCOUNT_DELETION_LEDGER_TOKEN",
] as const;

function value(environment: NodeJS.ProcessEnv, name: string) {
  return environment[name]?.trim() ?? "";
}

function hasAny(environment: NodeJS.ProcessEnv, names: readonly string[]) {
  return names.some((name) => value(environment, name).length > 0);
}

function flag(environment: NodeJS.ProcessEnv, name: string) {
  const configured = value(environment, name);
  return {
    enabled: configured === "true",
    valid: configured === "" || configured === "true" || configured === "false",
  };
}

function capability(
  id: DeploymentCapabilityId,
  requested: boolean,
  issues: readonly DeploymentReadinessIssueCode[],
): DeploymentCapabilityReadiness {
  const uniqueIssues = [...new Set(issues)];
  if (!requested) {
    return { id, state: "disabled", issues: [] };
  }
  return {
    id,
    state: uniqueIssues.length === 0 ? "ready" : "error",
    issues: uniqueIssues,
  };
}

function dependencyIssue(ready: boolean) {
  return ready ? [] : (["DEPENDENCY_UNAVAILABLE"] as const);
}

export function readDeploymentReadinessKeyring(
  environment: NodeJS.ProcessEnv = process.env,
): RegionalHmacKeyring | null {
  const keyring = readRegionalHmacKeyring(
    environment,
    "DEPLOYMENT_READINESS_SECRET",
    "DEPLOYMENT_READINESS_SECRET_PREVIOUS",
  );
  if (!keyring) return null;
  if (
    [keyring.current, keyring.previous].some(
      (secret) =>
        secret !== null &&
        protectedSecretNames.some((name) => {
          const protectedSecret = value(environment, name);
          return protectedSecret.length > 0 && protectedSecret === secret;
        }),
    )
  ) {
    return null;
  }
  return keyring;
}

export function evaluateDeploymentConfiguration(
  environment: NodeJS.ProcessEnv = process.env,
): DeploymentConfigurationReport {
  const regionValue = value(environment, "IT_TOOLS_DEPLOYMENT_REGION");
  const deploymentRegion = authDeploymentRegions.includes(
    regionValue as AuthDeploymentRegion,
  )
    ? (regionValue as AuthDeploymentRegion)
    : null;
  const regionIssues = deploymentRegion ? [] : (["REGION_INVALID"] as const);

  const feedbackRequested = hasAny(environment, feedbackNames);
  const feedbackConfig = readFeedbackConfig(environment);
  const feedbackIssues: DeploymentReadinessIssueCode[] = [...regionIssues];
  if (feedbackRequested && deploymentRegion === "cn") {
    feedbackIssues.push("PROVIDER_NOT_ALLOWED_IN_REGION");
  } else if (feedbackRequested) {
    if (
      !feedbackConfig ||
      !value(environment, "NEXT_PUBLIC_TURNSTILE_SITE_KEY")
    ) {
      feedbackIssues.push("CONFIG_INVALID");
    }
    if (!readClientIpPolicy(environment)) {
      feedbackIssues.push("CONFIG_INVALID");
    }
  }
  const feedback = capability("feedback", feedbackRequested, feedbackIssues);

  const authRequested = hasAny(environment, authNames);
  const authConfig = readAuthServerConfig(environment);
  const authIssues: DeploymentReadinessIssueCode[] = [...regionIssues];
  if (authRequested && !authConfig) authIssues.push("CONFIG_INVALID");
  if (authRequested && authConfig && !authConfig.resend && !authConfig.github) {
    authIssues.push("AUTH_METHOD_MISSING");
  }
  if (authRequested && deploymentRegion === "cn") {
    authIssues.push("PROVIDER_NOT_ALLOWED_IN_REGION");
  }
  const auth = capability("auth", authRequested, authIssues);
  const authReady = auth.state === "ready";

  const salesFlag = flag(environment, "IT_TOOLS_PRO_SALES_ENABLED");
  const workflowFlag = flag(environment, "IT_TOOLS_WORKFLOW_SYNC_ENABLED");
  const billingRequested =
    hasAny(environment, billingNames) || salesFlag.enabled || !salesFlag.valid;
  const billingConfig = readBillingServerConfig(environment);
  const billingIssues: DeploymentReadinessIssueCode[] = [...regionIssues];
  if (!salesFlag.valid) billingIssues.push("FEATURE_FLAG_INVALID");
  if (billingRequested && !billingConfig) billingIssues.push("CONFIG_INVALID");
  if (billingRequested) billingIssues.push(...dependencyIssue(authReady));
  if (billingRequested && deploymentRegion === "cn") {
    billingIssues.push("PROVIDER_NOT_ALLOWED_IN_REGION");
  }
  if (salesFlag.enabled && !workflowFlag.enabled) {
    billingIssues.push("SALES_REQUIRES_WORKFLOW_SYNC");
  }
  const billing = capability("billing", billingRequested, billingIssues);
  const billingReady = billing.state === "ready";

  const workflowRequested = workflowFlag.enabled || !workflowFlag.valid;
  const workflowIssues: DeploymentReadinessIssueCode[] = [...regionIssues];
  if (!workflowFlag.valid) workflowIssues.push("FEATURE_FLAG_INVALID");
  if (workflowRequested) workflowIssues.push(...dependencyIssue(authReady));
  const workflow = capability(
    "workflow-sync",
    workflowRequested,
    workflowIssues,
  );

  const lifecycleFlag = flag(environment, "IT_TOOLS_ACCOUNT_LIFECYCLE_ENABLED");
  const lifecycleRequested = lifecycleFlag.enabled || !lifecycleFlag.valid;
  const lifecycleIssues: DeploymentReadinessIssueCode[] = [...regionIssues];
  if (!lifecycleFlag.valid) lifecycleIssues.push("FEATURE_FLAG_INVALID");
  if (lifecycleRequested && !readAccountLifecycleServerConfig(environment)) {
    lifecycleIssues.push("CONFIG_INVALID");
  }
  if (lifecycleRequested) lifecycleIssues.push(...dependencyIssue(authReady));
  const lifecycle = capability(
    "account-lifecycle",
    lifecycleRequested,
    lifecycleIssues,
  );
  const lifecycleReady = lifecycle.state === "ready";

  const deletionWorkerRequested = hasAny(environment, deletionWorkerNames);
  const deletionWorkerIssues: DeploymentReadinessIssueCode[] = [
    ...regionIssues,
  ];
  if (
    deletionWorkerRequested &&
    !readAccountDeletionWorkerConfig(environment)
  ) {
    deletionWorkerIssues.push("CONFIG_INVALID");
  }
  if (deletionWorkerRequested) {
    deletionWorkerIssues.push(...dependencyIssue(lifecycleReady));
  }
  if (deletionWorkerRequested && deploymentRegion === "global") {
    deletionWorkerIssues.push(...dependencyIssue(billingReady));
  }
  if (deletionWorkerRequested && deploymentRegion === "cn") {
    deletionWorkerIssues.push("PROVIDER_NOT_ALLOWED_IN_REGION");
  }
  const deletionWorker = capability(
    "account-deletion-worker",
    deletionWorkerRequested,
    deletionWorkerIssues,
  );

  const automationFlag = flag(environment, "IT_TOOLS_AUTOMATION_API_ENABLED");
  const automationRequested = automationFlag.enabled || !automationFlag.valid;
  const automationIssues: DeploymentReadinessIssueCode[] = [...regionIssues];
  if (!automationFlag.valid) automationIssues.push("FEATURE_FLAG_INVALID");
  if (automationRequested && !readAutomationApiServerConfig(environment)) {
    automationIssues.push("CONFIG_INVALID");
  }
  if (automationRequested) {
    automationIssues.push(...dependencyIssue(authReady && billingReady));
  }
  if (automationRequested && deploymentRegion === "cn") {
    automationIssues.push("PROVIDER_NOT_ALLOWED_IN_REGION");
  }
  const automation = capability(
    "automation-api",
    automationRequested,
    automationIssues,
  );

  const teamFlag = flag(environment, "IT_TOOLS_TEAM_SPACES_ENABLED");
  const teamRequested = teamFlag.enabled || !teamFlag.valid;
  const teamIssues: DeploymentReadinessIssueCode[] = [...regionIssues];
  if (!teamFlag.valid) teamIssues.push("FEATURE_FLAG_INVALID");
  if (teamRequested && !readTeamSpacesServerConfig(environment)) {
    teamIssues.push("CONFIG_INVALID");
  }
  if (teamRequested) {
    teamIssues.push(...dependencyIssue(authReady && billingReady));
  }
  if (teamRequested && deploymentRegion === "cn") {
    teamIssues.push("PROVIDER_NOT_ALLOWED_IN_REGION");
  }
  const team = capability("team-spaces", teamRequested, teamIssues);

  const capabilities = [
    feedback,
    auth,
    billing,
    workflow,
    lifecycle,
    deletionWorker,
    automation,
    team,
  ];
  return {
    schemaVersion: 1,
    ok:
      regionIssues.length === 0 &&
      capabilities.every((entry) => entry.state !== "error"),
    deploymentRegion,
    issues: regionIssues,
    capabilities,
  };
}
