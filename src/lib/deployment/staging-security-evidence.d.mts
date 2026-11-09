export interface MigrationLedgerEntry {
  version: number;
  name: string;
  fileName: string;
  sha256: string;
  bytes: number;
}

export interface MigrationLedgerReport {
  schemaVersion: 1;
  ok: true;
  count: number;
  migrations: MigrationLedgerEntry[];
}

export interface StagingSecurityCspEvidence {
  status: "passed";
  observedMode: "report-only";
  observedFrom: string;
  observedTo: string;
  pages: {
    home: boolean;
    turnstile: boolean | null;
    feedback: boolean | null;
    worker: boolean;
    pwa: boolean;
    tool: boolean;
  };
  violationCount: number;
  unexpectedOrigins: string[];
  enforceDecision: "approved";
  reviewedBy: string;
  reviewedAt: string;
  evidenceUrl: string;
}

export interface StagingSecurityProxyEvidence {
  status: "passed";
  header: "cf-connecting-ip" | "x-real-ip" | "x-forwarded-for";
  trustedHops: number;
  spoofedLeftEntriesIgnored: true;
  rateLimitKeyStable: true;
  turnstileRemoteIpStable: boolean | null;
  observedAt: string;
  evidenceUrl: string;
}

export interface StagingSecurityInternalEvidence {
  status: "passed";
  allowlistConfigured: true;
  authorizedStatus: 200;
  missingTokenStatus: 401;
  outsideAllowlistStatus: 403;
  rateLimitedStatus: 429;
  noConfigurationLeak: true;
  observedAt: string;
  evidenceUrl: string;
}

export interface StagingSecurityMigrationEvidence {
  status: "passed";
  targetVersion: number;
  targetChecksum: string;
  dryRunAt: string;
  dryRunPendingVersions: number[];
  appliedAt: string;
  readinessAfterApply: 200;
  restoredAt: string;
  restoredVersion: number;
  ledgerMatchesAfterRestore: true;
  backupReference: string;
  evidenceUrl: string;
}

export interface StagingSecurityRegionEvidence {
  csp: StagingSecurityCspEvidence;
  proxy: StagingSecurityProxyEvidence;
  internal: StagingSecurityInternalEvidence;
  migrations: StagingSecurityMigrationEvidence;
}

export interface StagingSecurityEvidence {
  schemaVersion: 1;
  revision: string;
  environment: "staging";
  regions: {
    global: StagingSecurityRegionEvidence;
    cn: StagingSecurityRegionEvidence;
  };
}

export interface StagingSecurityGateReport {
  schemaVersion: 1;
  ok: true;
  decision: "eligible-for-staging-security-manual-approval";
  evidenceMode: "staging";
  revision: string;
  manualApprovalRequired: true;
  crossRegionFallback: false;
  migrationLedger: {
    latestVersion: number;
    latestChecksum: string;
  };
  regions: {
    global: StagingSecurityRegionEvidence;
    cn: StagingSecurityRegionEvidence;
  };
}

export const stagingSecurityClientIpHeaders: readonly string[];

export function createStagingSecurityEvidenceTemplate(
  revision: string,
  ledger: MigrationLedgerReport,
): StagingSecurityEvidence;

export function createStagingSecurityGateReport(
  evidence: StagingSecurityEvidence,
  ledger: MigrationLedgerReport,
  expectedCommit: string,
): StagingSecurityGateReport;
