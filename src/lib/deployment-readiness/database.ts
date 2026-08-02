import type {
  DeploymentCapabilityId,
  DeploymentCapabilityReadiness,
  DeploymentConfigurationReport,
  DeploymentReadinessIssueCode,
  DeploymentReadinessReport,
} from "./contracts";

const databaseProbeTimeoutMs = 5_000;

const migrationRelations = {
  1: [
    "public.auth_user",
    "public.auth_session",
    "public.auth_account",
    "public.auth_verification",
    "public.auth_rate_limit",
  ],
  2: [
    "public.billing_customer",
    "public.billing_operation",
    "public.billing_webhook_event",
    "public.billing_subscription",
  ],
  3: [
    "public.workflow_sync_sequence",
    "public.workflow_sync_record",
    "public.workflow_sync_operation",
    "public.workflow_sync_write_event",
  ],
  4: [
    "public.account_sync_key_state",
    "public.account_lifecycle_operation",
    "public.account_deletion_marker",
  ],
  5: ["public.account_deletion_job"],
  6: [
    "public.automation_api_key",
    "public.automation_key_operation",
    "public.automation_run_operation",
    "public.automation_run_event",
  ],
  7: [
    "public.team_space",
    "public.team_member",
    "public.team_invite",
    "public.team_operation",
    "public.team_audit_event",
  ],
} as const;

type MigrationNumber = keyof typeof migrationRelations;

const capabilityMigrations: Partial<
  Record<DeploymentCapabilityId, readonly MigrationNumber[]>
> = {
  auth: [1],
  billing: [1, 2],
  "workflow-sync": [1, 2, 3, 4],
  "account-lifecycle": [1, 4],
  "account-deletion-worker": [1, 4, 5],
  "automation-api": [1, 2, 6],
  "team-spaces": [1, 2, 7],
};

const migrationIssueCodes: Record<
  MigrationNumber,
  DeploymentReadinessIssueCode
> = {
  1: "MIGRATION_001_MISSING",
  2: "MIGRATION_002_MISSING",
  3: "MIGRATION_003_MISSING",
  4: "MIGRATION_004_MISSING",
  5: "MIGRATION_005_MISSING",
  6: "MIGRATION_006_MISSING",
  7: "MIGRATION_007_MISSING",
};

export interface DeploymentReadinessDatabase {
  query(
    text: string,
    values: unknown[],
  ): Promise<{ rows: readonly Record<string, unknown>[] }>;
}

function requiredMigrations(report: DeploymentConfigurationReport) {
  const required = new Set<MigrationNumber>();
  for (const capability of report.capabilities) {
    if (capability.state !== "ready") continue;
    for (const migration of capabilityMigrations[capability.id] ?? []) {
      required.add(migration);
    }
  }
  return [...required].sort();
}

function withIssue(
  capability: DeploymentCapabilityReadiness,
  issue: DeploymentReadinessIssueCode,
): DeploymentCapabilityReadiness {
  return {
    ...capability,
    state: "error",
    issues: [...new Set([...capability.issues, issue])],
  };
}

function finalize(
  report: DeploymentConfigurationReport,
  capabilities: readonly DeploymentCapabilityReadiness[],
  checkedAt: number,
): DeploymentReadinessReport {
  return {
    ...report,
    ok:
      report.issues.length === 0 &&
      capabilities.every((capability) => capability.state !== "error"),
    capabilities,
    checkedAt: new Date(checkedAt).toISOString(),
  };
}

export async function probeDeploymentReadiness(input: {
  report: DeploymentConfigurationReport;
  database: DeploymentReadinessDatabase | null;
  checkedAt?: number;
}): Promise<DeploymentReadinessReport> {
  const checkedAt = input.checkedAt ?? Date.now();
  const required = requiredMigrations(input.report);
  if (required.length === 0) {
    return finalize(input.report, input.report.capabilities, checkedAt);
  }
  if (!input.database) {
    return finalize(
      input.report,
      input.report.capabilities.map((capability) =>
        capability.state === "ready" && capabilityMigrations[capability.id]
          ? withIssue(capability, "DATABASE_UNAVAILABLE")
          : capability,
      ),
      checkedAt,
    );
  }

  const relations = required.flatMap(
    (migration) => migrationRelations[migration],
  );
  try {
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const result = await Promise.race([
      input.database.query(
        `SELECT candidate AS relation,
                to_regclass(candidate) IS NOT NULL AS present
           FROM unnest($1::text[]) AS required(candidate)`,
        [relations],
      ),
      new Promise<never>((_, reject) => {
        timeout = setTimeout(
          () => reject(new Error("deployment readiness database timeout")),
          databaseProbeTimeoutMs,
        );
      }),
    ]).finally(() => clearTimeout(timeout));
    const present = new Map(
      result.rows.map((row) => [String(row.relation), row.present === true]),
    );
    const missing = new Set<MigrationNumber>();
    for (const migration of required) {
      if (
        migrationRelations[migration].some(
          (relation) => present.get(relation) !== true,
        )
      ) {
        missing.add(migration);
      }
    }
    return finalize(
      input.report,
      input.report.capabilities.map((capability) => {
        if (capability.state !== "ready") return capability;
        const missingForCapability = (
          capabilityMigrations[capability.id] ?? []
        ).filter((migration) => missing.has(migration));
        return missingForCapability.reduce(
          (current, migration) =>
            withIssue(current, migrationIssueCodes[migration]),
          capability,
        );
      }),
      checkedAt,
    );
  } catch {
    return finalize(
      input.report,
      input.report.capabilities.map((capability) =>
        capability.state === "ready" && capabilityMigrations[capability.id]
          ? withIssue(capability, "DATABASE_UNAVAILABLE")
          : capability,
      ),
      checkedAt,
    );
  }
}
