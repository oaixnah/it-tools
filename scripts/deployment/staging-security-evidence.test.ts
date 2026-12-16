import { describe, expect, it } from "vitest";

import { clientIpHeaders } from "../../src/lib/security/client-ip";
import {
  createStagingSecurityEvidenceTemplate,
  createStagingSecurityGateReport,
  stagingSecurityClientIpHeaders,
} from "./staging-security-evidence.mjs";
import type { MigrationLedgerReport } from "./staging-security-evidence.mjs";

const revision = "a".repeat(40);
const checksum = "b".repeat(64);

function validLedger(): MigrationLedgerReport {
  return {
    schemaVersion: 1,
    ok: true,
    count: 2,
    migrations: [
      {
        version: 1,
        name: "auth",
        fileName: "001-auth.sql",
        sha256: "c".repeat(64),
        bytes: 100,
      },
      {
        version: 2,
        name: "billing",
        fileName: "002-billing.sql",
        sha256: checksum,
        bytes: 200,
      },
    ],
  };
}

function validEvidence(): any {
  return {
    schemaVersion: 1,
    revision,
    environment: "staging",
    regions: {
      global: {
        csp: {
          status: "passed",
          observedMode: "report-only",
          observedFrom: "2026-11-09T10:00:00Z",
          observedTo: "2026-11-09T12:00:00Z",
          pages: {
            home: true,
            turnstile: true,
            feedback: true,
            worker: true,
            pwa: true,
            tool: true,
          },
          violationCount: 0,
          unexpectedOrigins: [],
          enforceDecision: "approved",
          reviewedBy: "reviewer-csp",
          reviewedAt: "2026-11-09T12:30:00Z",
          evidenceUrl: "https://evidence.example/global/csp",
        },
        proxy: {
          status: "passed",
          header: "x-forwarded-for",
          trustedHops: 2,
          spoofedLeftEntriesIgnored: true,
          rateLimitKeyStable: true,
          turnstileRemoteIpStable: true,
          observedAt: "2026-11-09T12:40:00Z",
          evidenceUrl: "https://evidence.example/global/proxy",
        },
        internal: {
          status: "passed",
          allowlistConfigured: true,
          authorizedStatus: 200,
          missingTokenStatus: 401,
          outsideAllowlistStatus: 403,
          rateLimitedStatus: 429,
          noConfigurationLeak: true,
          observedAt: "2026-11-09T12:45:00Z",
          evidenceUrl: "https://evidence.example/global/internal",
        },
        migrations: {
          status: "passed",
          targetVersion: 2,
          targetChecksum: checksum,
          dryRunAt: "2026-11-09T12:50:00Z",
          dryRunPendingVersions: [2],
          appliedAt: "2026-11-09T13:00:00Z",
          readinessAfterApply: 200,
          restoredAt: "2026-11-09T13:30:00Z",
          restoredVersion: 2,
          ledgerMatchesAfterRestore: true,
          backupReference: "snapshot-20261109-abc123",
          evidenceUrl: "https://evidence.example/global/migrations",
        },
      },
      cn: {
        csp: {
          status: "passed",
          observedMode: "report-only",
          observedFrom: "2026-11-09T10:00:00Z",
          observedTo: "2026-11-09T12:00:00Z",
          pages: {
            home: true,
            turnstile: null,
            feedback: null,
            worker: true,
            pwa: true,
            tool: true,
          },
          violationCount: 0,
          unexpectedOrigins: [],
          enforceDecision: "approved",
          reviewedBy: "reviewer-csp",
          reviewedAt: "2026-11-09T12:30:00Z",
          evidenceUrl: "https://evidence.example/cn/csp",
        },
        proxy: {
          status: "passed",
          header: "x-real-ip",
          trustedHops: 1,
          spoofedLeftEntriesIgnored: true,
          rateLimitKeyStable: true,
          turnstileRemoteIpStable: null,
          observedAt: "2026-11-09T12:40:00Z",
          evidenceUrl: "https://evidence.example/cn/proxy",
        },
        internal: {
          status: "passed",
          allowlistConfigured: true,
          authorizedStatus: 200,
          missingTokenStatus: 401,
          outsideAllowlistStatus: 403,
          rateLimitedStatus: 429,
          noConfigurationLeak: true,
          observedAt: "2026-11-09T12:45:00Z",
          evidenceUrl: "https://evidence.example/cn/internal",
        },
        migrations: {
          status: "passed",
          targetVersion: 2,
          targetChecksum: checksum,
          dryRunAt: "2026-11-09T12:50:00Z",
          dryRunPendingVersions: [],
          appliedAt: "2026-11-09T13:00:00Z",
          readinessAfterApply: 200,
          restoredAt: "2026-11-09T13:30:00Z",
          restoredVersion: 2,
          ledgerMatchesAfterRestore: true,
          backupReference: "snapshot-cn-20261109",
          evidenceUrl: "https://evidence.example/cn/migrations",
        },
      },
    },
  };
}

function mutableEvidence(): any {
  return structuredClone(validEvidence());
}

function gate(evidence: any, ledger: MigrationLedgerReport = validLedger()) {
  return createStagingSecurityGateReport(evidence, ledger, revision);
}

describe("staging security evidence contract", () => {
  it("requires the runtime client IP header set", () => {
    expect(stagingSecurityClientIpHeaders).toEqual([...clientIpHeaders]);
  });

  it("accepts valid two-region evidence and binds the migration ledger", () => {
    const report = gate(validEvidence());
    expect(report).toMatchObject({
      schemaVersion: 1,
      ok: true,
      decision: "eligible-for-staging-security-manual-approval",
      evidenceMode: "staging",
      revision,
      manualApprovalRequired: true,
      crossRegionFallback: false,
      migrationLedger: { latestVersion: 2, latestChecksum: checksum },
      regions: {
        global: {
          csp: { status: "passed", enforceDecision: "approved" },
          proxy: { turnstileRemoteIpStable: true },
        },
        cn: {
          csp: { status: "passed" },
          proxy: { turnstileRemoteIpStable: null },
        },
      },
    });
  });

  it("rejects the pending template", () => {
    const template = createStagingSecurityEvidenceTemplate(
      revision,
      validLedger(),
    );
    expect(template).toMatchObject({
      schemaVersion: 1,
      revision,
      environment: "staging",
      regions: {
        global: { csp: { status: "pending" } },
        cn: { migrations: { targetVersion: 2, targetChecksum: checksum } },
      },
    });
    expect(() => gate(template)).toThrow(/CSP_NOT_OBSERVED/);
  });

  it("rejects revision, environment, and region container mismatches", () => {
    const wrongRevision = mutableEvidence();
    wrongRevision.revision = "d".repeat(40);
    expect(() => gate(wrongRevision)).toThrow(/REVISION_MISMATCH/);

    const wrongEnvironment = mutableEvidence();
    wrongEnvironment.environment = "production";
    expect(() => gate(wrongEnvironment)).toThrow(/environment must be staging/);

    const missingRegion = mutableEvidence();
    delete missingRegion.regions.cn;
    expect(() => gate(missingRegion)).toThrow(/unexpected or missing fields/);

    const extraField = mutableEvidence();
    extraField.regions.global.csp.token = "secret";
    expect(() => gate(extraField)).toThrow(/unexpected or missing fields/);

    expect(() => gate(validEvidence(), validLedger())).not.toThrow();
    expect(() =>
      createStagingSecurityGateReport(validEvidence(), validLedger(), "short"),
    ).toThrow(/full lowercase commit SHA/);
  });

  it("rejects incomplete or unapproved CSP observation", () => {
    const pending = mutableEvidence();
    pending.regions.global.csp.status = "pending";
    expect(() => gate(pending)).toThrow(/CSP_NOT_OBSERVED/);

    const enforce = mutableEvidence();
    enforce.regions.global.csp.observedMode = "enforce";
    expect(() => gate(enforce)).toThrow(/report-only/);

    const missingPage = mutableEvidence();
    missingPage.regions.global.csp.pages.worker = false;
    expect(() => gate(missingPage)).toThrow(/was not observed/);

    const cnTurnstile = mutableEvidence();
    cnTurnstile.regions.cn.csp.pages.turnstile = true;
    expect(() => gate(cnTurnstile)).toThrow(/must be null/);

    const unexpectedOrigin = mutableEvidence();
    unexpectedOrigin.regions.global.csp.unexpectedOrigins = [
      "https://unexpected.example",
    ];
    expect(() => gate(unexpectedOrigin)).toThrow(/unexpected external origins/);

    const notApproved = mutableEvidence();
    notApproved.regions.global.csp.enforceDecision = "pending";
    expect(() => gate(notApproved)).toThrow(/enforce is not approved/);

    const emptyWindow = mutableEvidence();
    emptyWindow.regions.global.csp.observedTo =
      emptyWindow.regions.global.csp.observedFrom;
    expect(() => gate(emptyWindow)).toThrow(/observation window/);

    const earlyReview = mutableEvidence();
    earlyReview.regions.global.csp.reviewedAt = "2026-11-09T11:00:00Z";
    expect(() => gate(earlyReview)).toThrow(/review predates observation/);

    const insecureUrl = mutableEvidence();
    insecureUrl.regions.global.csp.evidenceUrl = "http://insecure.example/csp";
    expect(() => gate(insecureUrl)).toThrow(/HTTPS URL/);
  });

  it("rejects proxy policies that trust spoofed or unstable addresses", () => {
    const invalidHeader = mutableEvidence();
    invalidHeader.regions.global.proxy.header = "none";
    expect(() => gate(invalidHeader)).toThrow(/client IP header/);

    const nonXffHops = mutableEvidence();
    nonXffHops.regions.global.proxy.header = "x-real-ip";
    nonXffHops.regions.global.proxy.trustedHops = 2;
    expect(() => gate(nonXffHops)).toThrow(/exactly one trusted hop/);

    const tooManyHops = mutableEvidence();
    tooManyHops.regions.global.proxy.trustedHops = 9;
    expect(() => gate(tooManyHops)).toThrow(/exceeds 8/);

    const spoofed = mutableEvidence();
    spoofed.regions.global.proxy.spoofedLeftEntriesIgnored = false;
    expect(() => gate(spoofed)).toThrow(
      /leftmost forwarded entries were trusted/,
    );

    const unstableLimit = mutableEvidence();
    unstableLimit.regions.global.proxy.rateLimitKeyStable = false;
    expect(() => gate(unstableLimit)).toThrow(/rate-limit key changed/);

    const globalTurnstile = mutableEvidence();
    globalTurnstile.regions.global.proxy.turnstileRemoteIpStable = false;
    expect(() => gate(globalTurnstile)).toThrow(
      /Turnstile remoteip was not verified/,
    );

    const cnTurnstile = mutableEvidence();
    cnTurnstile.regions.cn.proxy.turnstileRemoteIpStable = true;
    expect(() => gate(cnTurnstile)).toThrow(
      /must mark turnstileRemoteIpStable as null/,
    );
  });

  it("rejects internal ACL and rate-limit evidence that does not match policy", () => {
    const noAllowlist = mutableEvidence();
    noAllowlist.regions.global.internal.allowlistConfigured = false;
    expect(() => gate(noAllowlist)).toThrow(/ACL allowlist is not configured/);

    const authorized = mutableEvidence();
    authorized.regions.global.internal.authorizedStatus = 401;
    expect(() => gate(authorized)).toThrow(/authorizedStatus must be 200/);

    const missingToken = mutableEvidence();
    missingToken.regions.global.internal.missingTokenStatus = 403;
    expect(() => gate(missingToken)).toThrow(/missingTokenStatus must be 401/);

    const outsideAllowlist = mutableEvidence();
    outsideAllowlist.regions.global.internal.outsideAllowlistStatus = 401;
    expect(() => gate(outsideAllowlist)).toThrow(
      /outsideAllowlistStatus must be 403/,
    );

    const rateLimited = mutableEvidence();
    rateLimited.regions.global.internal.rateLimitedStatus = 400;
    expect(() => gate(rateLimited)).toThrow(/rateLimitedStatus must be 429/);

    const leaked = mutableEvidence();
    leaked.regions.global.internal.noConfigurationLeak = false;
    expect(() => gate(leaked)).toThrow(/leaked configuration details/);
  });

  it("rejects migration drills that do not match the current ledger", () => {
    const pending = mutableEvidence();
    pending.regions.global.migrations.status = "pending";
    expect(() => gate(pending)).toThrow(/MIGRATION_DRILL_NOT_COMPLETED/);

    const wrongVersion = mutableEvidence();
    wrongVersion.regions.global.migrations.targetVersion = 1;
    expect(() => gate(wrongVersion)).toThrow(/MIGRATION_LEDGER_MISMATCH/);

    const wrongChecksum = mutableEvidence();
    wrongChecksum.regions.global.migrations.targetChecksum = "e".repeat(64);
    expect(() => gate(wrongChecksum)).toThrow(/MIGRATION_LEDGER_MISMATCH/);

    const dryRunAfterApply = mutableEvidence();
    dryRunAfterApply.regions.global.migrations.dryRunAt =
      "2026-11-09T13:10:00Z";
    expect(() => gate(dryRunAfterApply)).toThrow(/dry-run follows apply/);

    const restoreBeforeApply = mutableEvidence();
    restoreBeforeApply.regions.global.migrations.restoredAt =
      "2026-11-09T12:00:00Z";
    expect(() => gate(restoreBeforeApply)).toThrow(
      /restore does not follow apply/,
    );

    const futurePending = mutableEvidence();
    futurePending.regions.global.migrations.dryRunPendingVersions = [3];
    expect(() => gate(futurePending)).toThrow(/exceed the target version/);

    const unsortedPending = mutableEvidence();
    unsortedPending.regions.global.migrations.dryRunPendingVersions = [2, 1];
    expect(() => gate(unsortedPending)).toThrow(/ascending and unique/);

    const readiness = mutableEvidence();
    readiness.regions.global.migrations.readinessAfterApply = 500;
    expect(() => gate(readiness)).toThrow(/readiness after apply is not 200/);

    const restored = mutableEvidence();
    restored.regions.global.migrations.restoredVersion = 1;
    expect(() => gate(restored)).toThrow(/restored version differs/);

    const ledgerMismatch = mutableEvidence();
    ledgerMismatch.regions.global.migrations.ledgerMatchesAfterRestore = false;
    expect(() => gate(ledgerMismatch)).toThrow(/ledger differs after restore/);

    const backup = mutableEvidence();
    backup.regions.global.migrations.backupReference = "bad reference";
    expect(() => gate(backup)).toThrow(/opaque snapshot reference/);

    const pendingBackup = mutableEvidence();
    pendingBackup.regions.global.migrations.backupReference = "pending";
    expect(() => gate(pendingBackup)).toThrow(/opaque snapshot reference/);
  });

  it("rejects malformed migration ledgers", () => {
    const empty = validLedger();
    empty.count = 0;
    empty.migrations = [];
    expect(() => gate(validEvidence(), empty)).toThrow(
      /migration ledger is empty/,
    );

    const count = validLedger();
    count.count = 3;
    expect(() => gate(validEvidence(), count)).toThrow(/count is inconsistent/);

    const gap = validLedger();
    gap.migrations[1].version = 3;
    expect(() => gate(validEvidence(), gap)).toThrow(/contiguous from 1/);

    const checksum = validLedger();
    checksum.migrations[1].sha256 = "short";
    expect(() => gate(validEvidence(), checksum)).toThrow(/SHA-256/);

    const invalid = validLedger();
    invalid.ok = false as never;
    expect(() => gate(validEvidence(), invalid)).toThrow(
      /migration ledger is not valid/,
    );
  });

  it("rejects malformed URLs, timestamps, and reviewer IDs", () => {
    const query = mutableEvidence();
    query.regions.global.proxy.evidenceUrl =
      "https://evidence.example/global/proxy?token=secret";
    expect(() => gate(query)).toThrow(/HTTPS URL/);

    const timestamp = mutableEvidence();
    timestamp.regions.global.internal.observedAt = "yesterday";
    expect(() => gate(timestamp)).toThrow(/ISO timestamp/);

    const reviewer = mutableEvidence();
    reviewer.regions.global.csp.reviewedBy = "";
    expect(() => gate(reviewer)).toThrow(/reviewer ID/);

    const pendingReviewer = mutableEvidence();
    pendingReviewer.regions.global.csp.reviewedBy = "pending-csp";
    expect(() => gate(pendingReviewer)).toThrow(/reviewer ID/);

    const placeholder = mutableEvidence();
    placeholder.regions.global.csp.evidenceUrl =
      "https://replace.invalid/staging-security/global/csp";
    expect(() => gate(placeholder)).toThrow(/template placeholder/);

    const origins = mutableEvidence();
    origins.regions.global.csp.unexpectedOrigins = [42];
    expect(() => gate(origins)).toThrow(/must contain strings/);
  });
});
