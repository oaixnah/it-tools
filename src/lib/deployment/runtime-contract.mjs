import deploymentContract from "../../../config/deployment-regions.json" with { type: "json" };

const deploymentRegions = Object.freeze(
  Object.keys(deploymentContract.regions),
);
const featureFlagNames = Object.freeze([...deploymentContract.featureFlags]);

const feedbackProviderNames = Object.freeze([
  "NEXT_PUBLIC_TURNSTILE_SITE_KEY",
  "TURNSTILE_SECRET_KEY",
  "TURNSTILE_ALLOWED_HOSTNAMES",
  "RESEND_API_KEY",
  "FEEDBACK_FROM_EMAIL",
  "FEEDBACK_TO_EMAIL",
  "UPSTASH_REDIS_REST_URL",
  "UPSTASH_REDIS_REST_TOKEN",
  "FEEDBACK_RATE_LIMIT_SECRET",
]);

const authProviderNames = Object.freeze([
  "DATABASE_URL",
  "BETTER_AUTH_SECRET",
  "AUTH_FROM_EMAIL",
  "GITHUB_CLIENT_ID",
  "GITHUB_CLIENT_SECRET",
]);

const billingProviderNames = Object.freeze([
  "STRIPE_SECRET_KEY",
  "STRIPE_WEBHOOK_SECRET",
  "STRIPE_PRO_MONTHLY_PRICE_ID",
  "STRIPE_PRO_YEARLY_PRICE_ID",
  "STRIPE_PORTAL_CONFIGURATION_ID",
]);

const automationProviderNames = Object.freeze([
  "AUTOMATION_API_KEY_SECRET",
  "AUTOMATION_API_KEY_SECRET_PREVIOUS",
]);

const teamProviderNames = Object.freeze([
  "TEAM_INVITE_SECRET",
  "TEAM_INVITE_SECRET_PREVIOUS",
]);

const deletionWorkerProviderNames = Object.freeze([
  "ACCOUNT_DELETION_WORKER_SECRET",
  "ACCOUNT_DELETION_LEDGER_URL",
  "ACCOUNT_DELETION_LEDGER_TOKEN",
]);

const lifecycleProviderNames = Object.freeze([
  "ACCOUNT_DELETION_SECRET",
  ...deletionWorkerProviderNames,
]);

const protectedSecretNames = Object.freeze([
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
]);

const cnForbiddenProviderNames = Object.freeze([
  ...feedbackProviderNames,
  ...authProviderNames,
  ...billingProviderNames,
  ...automationProviderNames,
  ...teamProviderNames,
  ...lifecycleProviderNames,
]);

function value(environment, name) {
  return environment[name]?.trim() ?? "";
}

function parseOrigin(candidate, production) {
  try {
    const url = new URL(candidate);
    const validProtocol = production
      ? url.protocol === "https:"
      : url.protocol === "https:" || url.protocol === "http:";
    if (
      !validProtocol ||
      url.username ||
      url.password ||
      url.pathname !== "/" ||
      url.search ||
      url.hash
    ) {
      return null;
    }
    return url.origin;
  } catch {
    return null;
  }
}

export function evaluateDeploymentRuntime(
  environment = process.env,
  options = {},
) {
  const issues = [];
  const production =
    options.production ?? value(environment, "NODE_ENV") === "production";
  const regionValue = value(environment, "IT_TOOLS_DEPLOYMENT_REGION");
  const region = deploymentRegions.includes(regionValue) ? regionValue : null;
  if (!region) issues.push("REGION_INVALID");

  const origin = parseOrigin(
    value(environment, "IT_TOOLS_PUBLIC_ORIGIN"),
    production,
  );
  if (!origin) issues.push("PUBLIC_ORIGIN_INVALID");

  const revision = value(environment, "IT_TOOLS_APP_REVISION");
  if (!/^[0-9a-f]{40}$/.test(revision)) issues.push("REVISION_INVALID");

  for (const name of featureFlagNames) {
    const configured = value(environment, name);
    if (configured && configured !== "true" && configured !== "false") {
      issues.push("FEATURE_FLAG_INVALID");
    }
    if (region === "cn" && configured === "true") {
      issues.push("CN_SERVER_FEATURE_ENABLED");
    }
  }

  if (
    region === "cn" &&
    cnForbiddenProviderNames.some((name) => value(environment, name))
  ) {
    issues.push("CN_PROVIDER_CONFIGURED");
  }

  const authOrigin = value(environment, "BETTER_AUTH_URL");
  if (origin && authOrigin && parseOrigin(authOrigin, production) !== origin) {
    issues.push("AUTH_ORIGIN_MISMATCH");
  }

  const ledgerRegion = value(environment, "ACCOUNT_DELETION_LEDGER_REGION");
  if (region && ledgerRegion && ledgerRegion !== region) {
    issues.push("LEDGER_REGION_MISMATCH");
  }

  const uniqueIssues = [...new Set(issues)];
  return {
    schemaVersion: 1,
    ok: uniqueIssues.length === 0,
    region,
    origin,
    revision: /^[0-9a-f]{40}$/.test(revision) ? revision : null,
    issues: uniqueIssues,
  };
}

export const deploymentRuntimeRegions = deploymentRegions;
export const deploymentRuntimeFeatureFlags = featureFlagNames;
export const deploymentRuntimeFeedbackProviders = feedbackProviderNames;
export const deploymentRuntimeAuthProviders = authProviderNames;
export const deploymentRuntimeBillingProviders = billingProviderNames;
export const deploymentRuntimeDeletionWorkerProviders =
  deletionWorkerProviderNames;
export const deploymentRuntimeProtectedSecrets = protectedSecretNames;
export const deploymentRuntimeCnForbiddenProviders = cnForbiddenProviderNames;
