import { deploymentRuntimeRegions } from "../../src/lib/deployment/runtime-contract.mjs";

const fullShaPattern = /^[0-9a-f]{40}$/u;
const sha256Pattern = /^[0-9a-f]{64}$/u;
const reviewerIdPattern = /^[A-Za-z0-9._-]{2,64}$/u;
const backupReferencePattern = /^[A-Za-z0-9][A-Za-z0-9._:-]{1,127}$/u;
const timestampPattern =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?(?:Z|[+-]\d{2}:\d{2})$/u;
const cspPageIds = ["home", "turnstile", "feedback", "worker", "pwa", "tool"];

export const stagingSecurityClientIpHeaders = [
  "cf-connecting-ip",
  "x-real-ip",
  "x-forwarded-for",
];

function fail(code, message) {
  throw new Error(`${code}: ${message}`);
}

function record(value, label, keys) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    fail("INVALID_EVIDENCE", `${label} must be an object`);
  }
  const actual = Object.keys(value).sort();
  const expected = [...keys].sort();
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    fail("INVALID_EVIDENCE", `${label} has unexpected or missing fields`);
  }
  return value;
}

function fullSha(value, label) {
  if (typeof value !== "string" || !fullShaPattern.test(value)) {
    fail("REVISION_MISMATCH", `${label} must be a full lowercase commit SHA`);
  }
  return value;
}

function sha256(value, label) {
  if (typeof value !== "string" || !sha256Pattern.test(value)) {
    fail("INVALID_EVIDENCE", `${label} must be a lowercase SHA-256 hex digest`);
  }
  return value;
}

function integer(value, label, minimum = 0) {
  if (!Number.isInteger(value) || value < minimum) {
    fail("INVALID_EVIDENCE", `${label} must be an integer >= ${minimum}`);
  }
  return value;
}

function timestamp(value, label) {
  if (
    typeof value !== "string" ||
    !timestampPattern.test(value) ||
    !Number.isFinite(Date.parse(value))
  ) {
    fail("INVALID_EVIDENCE", `${label} must be an ISO timestamp with timezone`);
  }
  return value;
}

function evidenceUrl(value, label) {
  try {
    const parsed = new URL(value);
    if (
      parsed.protocol !== "https:" ||
      parsed.username ||
      parsed.password ||
      parsed.search ||
      parsed.hash ||
      parsed.hostname === "replace.invalid"
    ) {
      throw new Error("invalid evidence URL");
    }
    return parsed.toString();
  } catch {
    fail(
      "INVALID_EVIDENCE",
      `${label} must be a credential-free HTTPS URL without query, fragment, or template placeholder`,
    );
  }
}

function reviewerId(value, label) {
  if (
    typeof value !== "string" ||
    !reviewerIdPattern.test(value) ||
    value.startsWith("pending-")
  ) {
    fail("INVALID_EVIDENCE", `${label} must be a 2-64 character reviewer ID`);
  }
  return value;
}

function backupReference(value, label) {
  if (
    typeof value !== "string" ||
    !backupReferencePattern.test(value) ||
    value === "pending"
  ) {
    fail(
      "INVALID_EVIDENCE",
      `${label} must be an opaque snapshot reference without whitespace or credentials`,
    );
  }
  return value;
}

function validateMigrationLedger(rawLedger) {
  const ledger = record(rawLedger, "migrationLedger", [
    "schemaVersion",
    "ok",
    "count",
    "migrations",
  ]);
  if (ledger.schemaVersion !== 1 || ledger.ok !== true) {
    fail("MIGRATION_LEDGER_MISMATCH", "migration ledger is not valid");
  }
  if (!Array.isArray(ledger.migrations) || ledger.migrations.length === 0) {
    fail("MIGRATION_LEDGER_MISMATCH", "migration ledger is empty");
  }
  const count = integer(ledger.count, "migrationLedger.count", 1);
  if (count !== ledger.migrations.length) {
    fail("MIGRATION_LEDGER_MISMATCH", "migration ledger count is inconsistent");
  }
  const migrations = ledger.migrations.map((item, index) => {
    const migration = record(item, `migrationLedger.migrations[${index}]`, [
      "version",
      "name",
      "fileName",
      "sha256",
      "bytes",
    ]);
    const version = integer(
      migration.version,
      `migrationLedger.migrations[${index}].version`,
      1,
    );
    if (version !== index + 1) {
      fail(
        "MIGRATION_LEDGER_MISMATCH",
        "migration ledger versions must be contiguous from 1",
      );
    }
    if (
      typeof migration.name !== "string" ||
      !migration.name ||
      typeof migration.fileName !== "string" ||
      !migration.fileName
    ) {
      fail("MIGRATION_LEDGER_MISMATCH", "migration ledger names are invalid");
    }
    integer(migration.bytes, `migrationLedger.migrations[${index}].bytes`);
    return {
      version,
      sha256: sha256(
        migration.sha256,
        `migrationLedger.migrations[${index}].sha256`,
      ),
    };
  });
  return {
    count,
    latest: migrations[migrations.length - 1],
  };
}

function normalizePages(rawPages, region, label) {
  const pages = record(rawPages, label, cspPageIds);
  for (const page of cspPageIds) {
    const notApplicable =
      region === "cn" && (page === "turnstile" || page === "feedback");
    if (notApplicable) {
      if (pages[page] !== null) {
        fail(
          "INVALID_EVIDENCE",
          `${label}.${page} must be null for the cn region`,
        );
      }
    } else if (pages[page] !== true) {
      fail("CSP_OBSERVATION_INCOMPLETE", `${label}.${page} was not observed`);
    }
  }
  return { ...pages };
}

function normalizeCsp(rawCsp, region) {
  const label = `regions.${region}.csp`;
  const csp = record(rawCsp, label, [
    "status",
    "observedMode",
    "observedFrom",
    "observedTo",
    "pages",
    "violationCount",
    "unexpectedOrigins",
    "enforceDecision",
    "reviewedBy",
    "reviewedAt",
    "evidenceUrl",
  ]);
  if (csp.status !== "passed") {
    fail("CSP_NOT_OBSERVED", `${region} CSP observation is incomplete`);
  }
  if (csp.observedMode !== "report-only") {
    fail("CSP_MODE_INVALID", `${region} CSP must be observed in report-only`);
  }
  const observedFrom = timestamp(csp.observedFrom, `${label}.observedFrom`);
  const observedTo = timestamp(csp.observedTo, `${label}.observedTo`);
  if (Date.parse(observedTo) <= Date.parse(observedFrom)) {
    fail(
      "CSP_OBSERVATION_INCOMPLETE",
      `${region} CSP observation window is invalid`,
    );
  }
  const pages = normalizePages(csp.pages, region, `${label}.pages`);
  const violationCount = integer(csp.violationCount, `${label}.violationCount`);
  if (!Array.isArray(csp.unexpectedOrigins)) {
    fail("INVALID_EVIDENCE", `${label}.unexpectedOrigins must be an array`);
  }
  for (const origin of csp.unexpectedOrigins) {
    if (typeof origin !== "string") {
      fail(
        "INVALID_EVIDENCE",
        `${label}.unexpectedOrigins must contain strings`,
      );
    }
  }
  if (csp.unexpectedOrigins.length > 0) {
    fail(
      "CSP_ORIGIN_UNEXPECTED",
      `${region} CSP observed unexpected external origins`,
    );
  }
  if (csp.enforceDecision !== "approved") {
    fail("CSP_ENFORCE_NOT_APPROVED", `${region} CSP enforce is not approved`);
  }
  const reviewedBy = reviewerId(csp.reviewedBy, `${label}.reviewedBy`);
  const reviewedAt = timestamp(csp.reviewedAt, `${label}.reviewedAt`);
  if (Date.parse(reviewedAt) < Date.parse(observedTo)) {
    fail(
      "CSP_OBSERVATION_INCOMPLETE",
      `${region} CSP review predates observation`,
    );
  }
  return {
    status: "passed",
    observedMode: "report-only",
    observedFrom,
    observedTo,
    pages,
    violationCount,
    unexpectedOrigins: [],
    enforceDecision: "approved",
    reviewedBy,
    reviewedAt,
    evidenceUrl: evidenceUrl(csp.evidenceUrl, `${label}.evidenceUrl`),
  };
}

function normalizeProxy(rawProxy, region) {
  const label = `regions.${region}.proxy`;
  const proxy = record(rawProxy, label, [
    "status",
    "header",
    "trustedHops",
    "spoofedLeftEntriesIgnored",
    "rateLimitKeyStable",
    "turnstileRemoteIpStable",
    "observedAt",
    "evidenceUrl",
  ]);
  if (proxy.status !== "passed") {
    fail("PROXY_NOT_VERIFIED", `${region} proxy verification is incomplete`);
  }
  if (!stagingSecurityClientIpHeaders.includes(proxy.header)) {
    fail("PROXY_POLICY_INVALID", `${region} client IP header is invalid`);
  }
  const trustedHops = integer(proxy.trustedHops, `${label}.trustedHops`, 1);
  if (trustedHops > 8) {
    fail("PROXY_POLICY_INVALID", `${region} trusted hop count exceeds 8`);
  }
  if (proxy.header !== "x-forwarded-for" && trustedHops !== 1) {
    fail(
      "PROXY_POLICY_INVALID",
      `${region} non-XFF headers must use exactly one trusted hop`,
    );
  }
  if (proxy.spoofedLeftEntriesIgnored !== true) {
    fail(
      "PROXY_SPOOF_ACCEPTED",
      `${region} leftmost forwarded entries were trusted`,
    );
  }
  if (proxy.rateLimitKeyStable !== true) {
    fail(
      "PROXY_RATE_LIMIT_UNSTABLE",
      `${region} rate-limit key changed under spoofing`,
    );
  }
  if (region === "global") {
    if (proxy.turnstileRemoteIpStable !== true) {
      fail(
        "PROXY_TURNSTILE_UNVERIFIED",
        "global Turnstile remoteip was not verified",
      );
    }
  } else if (proxy.turnstileRemoteIpStable !== null) {
    fail(
      "INVALID_EVIDENCE",
      "cn proxy evidence must mark turnstileRemoteIpStable as null",
    );
  }
  return {
    status: "passed",
    header: proxy.header,
    trustedHops,
    spoofedLeftEntriesIgnored: true,
    rateLimitKeyStable: true,
    turnstileRemoteIpStable: region === "global" ? true : null,
    observedAt: timestamp(proxy.observedAt, `${label}.observedAt`),
    evidenceUrl: evidenceUrl(proxy.evidenceUrl, `${label}.evidenceUrl`),
  };
}

function normalizeInternal(rawInternal, region) {
  const label = `regions.${region}.internal`;
  const internal = record(rawInternal, label, [
    "status",
    "allowlistConfigured",
    "authorizedStatus",
    "missingTokenStatus",
    "outsideAllowlistStatus",
    "rateLimitedStatus",
    "noConfigurationLeak",
    "observedAt",
    "evidenceUrl",
  ]);
  if (internal.status !== "passed") {
    fail(
      "INTERNAL_NOT_VERIFIED",
      `${region} internal access drill is incomplete`,
    );
  }
  if (internal.allowlistConfigured !== true) {
    fail(
      "INTERNAL_ACL_NOT_CONFIGURED",
      `${region} ACL allowlist is not configured`,
    );
  }
  const expectedStatuses = {
    authorizedStatus: 200,
    missingTokenStatus: 401,
    outsideAllowlistStatus: 403,
    rateLimitedStatus: 429,
  };
  for (const [field, expected] of Object.entries(expectedStatuses)) {
    if (integer(internal[field], `${label}.${field}`) !== expected) {
      fail(
        "INTERNAL_STATUS_MISMATCH",
        `${region} ${field} must be ${expected}`,
      );
    }
  }
  if (internal.noConfigurationLeak !== true) {
    fail(
      "INTERNAL_CONFIGURATION_LEAK",
      `${region} internal response leaked configuration details`,
    );
  }
  return {
    status: "passed",
    allowlistConfigured: true,
    authorizedStatus: 200,
    missingTokenStatus: 401,
    outsideAllowlistStatus: 403,
    rateLimitedStatus: 429,
    noConfigurationLeak: true,
    observedAt: timestamp(internal.observedAt, `${label}.observedAt`),
    evidenceUrl: evidenceUrl(internal.evidenceUrl, `${label}.evidenceUrl`),
  };
}

function normalizeMigrations(rawMigrations, region, ledger) {
  const label = `regions.${region}.migrations`;
  const migrations = record(rawMigrations, label, [
    "status",
    "targetVersion",
    "targetChecksum",
    "dryRunAt",
    "dryRunPendingVersions",
    "appliedAt",
    "readinessAfterApply",
    "restoredAt",
    "restoredVersion",
    "ledgerMatchesAfterRestore",
    "backupReference",
    "evidenceUrl",
  ]);
  if (migrations.status !== "passed") {
    fail(
      "MIGRATION_DRILL_NOT_COMPLETED",
      `${region} migration drill is incomplete`,
    );
  }
  const targetVersion = integer(
    migrations.targetVersion,
    `${label}.targetVersion`,
    1,
  );
  const targetChecksum = sha256(
    migrations.targetChecksum,
    `${label}.targetChecksum`,
  );
  if (
    targetVersion !== ledger.latest.version ||
    targetChecksum !== ledger.latest.sha256
  ) {
    fail(
      "MIGRATION_LEDGER_MISMATCH",
      `${region} drill does not match the current migration ledger`,
    );
  }
  const dryRunAt = timestamp(migrations.dryRunAt, `${label}.dryRunAt`);
  const appliedAt = timestamp(migrations.appliedAt, `${label}.appliedAt`);
  const restoredAt = timestamp(migrations.restoredAt, `${label}.restoredAt`);
  if (Date.parse(dryRunAt) > Date.parse(appliedAt)) {
    fail("MIGRATION_TIMELINE_INVALID", `${region} dry-run follows apply`);
  }
  if (Date.parse(appliedAt) >= Date.parse(restoredAt)) {
    fail(
      "MIGRATION_TIMELINE_INVALID",
      `${region} restore does not follow apply`,
    );
  }
  if (!Array.isArray(migrations.dryRunPendingVersions)) {
    fail("INVALID_EVIDENCE", `${label}.dryRunPendingVersions must be an array`);
  }
  const pendingVersions = migrations.dryRunPendingVersions.map(
    (version, index) =>
      integer(version, `${label}.dryRunPendingVersions[${index}]`, 1),
  );
  for (let index = 1; index < pendingVersions.length; index += 1) {
    if (pendingVersions[index] <= pendingVersions[index - 1]) {
      fail(
        "INVALID_EVIDENCE",
        `${label}.dryRunPendingVersions must be ascending and unique`,
      );
    }
  }
  if (pendingVersions.some((version) => version > targetVersion)) {
    fail(
      "MIGRATION_LEDGER_MISMATCH",
      `${region} dry-run pending versions exceed the target version`,
    );
  }
  if (
    integer(migrations.readinessAfterApply, `${label}.readinessAfterApply`) !==
    200
  ) {
    fail(
      "MIGRATION_READINESS_FAILED",
      `${region} readiness after apply is not 200`,
    );
  }
  const restoredVersion = integer(
    migrations.restoredVersion,
    `${label}.restoredVersion`,
    1,
  );
  if (restoredVersion !== targetVersion) {
    fail("MIGRATION_RESTORE_MISMATCH", `${region} restored version differs`);
  }
  if (migrations.ledgerMatchesAfterRestore !== true) {
    fail(
      "MIGRATION_LEDGER_MISMATCH",
      `${region} migration ledger differs after restore`,
    );
  }
  return {
    status: "passed",
    targetVersion,
    targetChecksum,
    dryRunAt,
    dryRunPendingVersions: pendingVersions,
    appliedAt,
    readinessAfterApply: 200,
    restoredAt,
    restoredVersion,
    ledgerMatchesAfterRestore: true,
    backupReference: backupReference(
      migrations.backupReference,
      `${label}.backupReference`,
    ),
    evidenceUrl: evidenceUrl(migrations.evidenceUrl, `${label}.evidenceUrl`),
  };
}

function normalizeRegion(rawRegion, region, ledger) {
  const value = record(rawRegion, `regions.${region}`, [
    "csp",
    "proxy",
    "internal",
    "migrations",
  ]);
  return {
    csp: normalizeCsp(value.csp, region),
    proxy: normalizeProxy(value.proxy, region),
    internal: normalizeInternal(value.internal, region),
    migrations: normalizeMigrations(value.migrations, region, ledger),
  };
}

function validateEvidence(rawEvidence, rawLedger, expectedCommit) {
  const commit = fullSha(expectedCommit, "expected commit");
  const ledger = validateMigrationLedger(rawLedger);
  const evidence = record(rawEvidence, "evidence", [
    "schemaVersion",
    "revision",
    "environment",
    "regions",
  ]);
  if (evidence.schemaVersion !== 1) {
    fail("INVALID_EVIDENCE", "schemaVersion must be 1");
  }
  const revision = fullSha(evidence.revision, "evidence.revision");
  if (revision !== commit) {
    fail("REVISION_MISMATCH", "evidence does not match the candidate commit");
  }
  if (evidence.environment !== "staging") {
    fail("INVALID_EVIDENCE", "environment must be staging");
  }
  const regionValues = record(
    evidence.regions,
    "regions",
    deploymentRuntimeRegions,
  );
  return {
    revision,
    ledger,
    regions: {
      global: normalizeRegion(regionValues.global, "global", ledger),
      cn: normalizeRegion(regionValues.cn, "cn", ledger),
    },
  };
}

export function createStagingSecurityGateReport(
  rawEvidence,
  rawLedger,
  expectedCommit,
) {
  const validated = validateEvidence(rawEvidence, rawLedger, expectedCommit);
  return {
    schemaVersion: 1,
    ok: true,
    decision: "eligible-for-staging-security-manual-approval",
    evidenceMode: "staging",
    revision: validated.revision,
    manualApprovalRequired: true,
    crossRegionFallback: false,
    migrationLedger: {
      latestVersion: validated.ledger.latest.version,
      latestChecksum: validated.ledger.latest.sha256,
    },
    regions: validated.regions,
  };
}

export function createStagingSecurityEvidenceTemplate(revision, rawLedger) {
  const commit = fullSha(revision, "revision");
  const ledger = validateMigrationLedger(rawLedger);
  const placeholder = (region, section) =>
    `https://replace.invalid/staging-security/${region}/${section}`;
  const regionEvidence = (region) => {
    const isGlobal = region === "global";
    return {
      csp: {
        status: "pending",
        observedMode: "report-only",
        observedFrom: "2000-01-01T00:00:00Z",
        observedTo: "2000-01-01T01:00:00Z",
        pages: {
          home: false,
          turnstile: isGlobal ? false : null,
          feedback: isGlobal ? false : null,
          worker: false,
          pwa: false,
          tool: false,
        },
        violationCount: 0,
        unexpectedOrigins: [],
        enforceDecision: "pending",
        reviewedBy: "pending-csp",
        reviewedAt: "2000-01-01T02:00:00Z",
        evidenceUrl: placeholder(region, "csp"),
      },
      proxy: {
        status: "pending",
        header: "x-forwarded-for",
        trustedHops: 1,
        spoofedLeftEntriesIgnored: false,
        rateLimitKeyStable: false,
        turnstileRemoteIpStable: isGlobal ? false : null,
        observedAt: "2000-01-01T03:00:00Z",
        evidenceUrl: placeholder(region, "proxy"),
      },
      internal: {
        status: "pending",
        allowlistConfigured: false,
        authorizedStatus: 0,
        missingTokenStatus: 0,
        outsideAllowlistStatus: 0,
        rateLimitedStatus: 0,
        noConfigurationLeak: false,
        observedAt: "2000-01-01T04:00:00Z",
        evidenceUrl: placeholder(region, "internal"),
      },
      migrations: {
        status: "pending",
        targetVersion: ledger.latest.version,
        targetChecksum: ledger.latest.sha256,
        dryRunAt: "2000-01-01T05:00:00Z",
        dryRunPendingVersions: [],
        appliedAt: "2000-01-01T06:00:00Z",
        readinessAfterApply: 0,
        restoredAt: "2000-01-01T07:00:00Z",
        restoredVersion: 0,
        ledgerMatchesAfterRestore: false,
        backupReference: "pending",
        evidenceUrl: placeholder(region, "migrations"),
      },
    };
  };

  return {
    schemaVersion: 1,
    revision: commit,
    environment: "staging",
    regions: {
      global: regionEvidence("global"),
      cn: regionEvidence("cn"),
    },
  };
}
