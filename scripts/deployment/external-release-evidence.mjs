import { deploymentRuntimeRegions } from "../../src/lib/deployment/runtime-contract.mjs";

const fullShaPattern = /^[0-9a-f]{40}$/u;
const reviewerIdPattern = /^[A-Za-z0-9._-]{2,64}$/u;
const taskIds = ["json-yaml", "draft-lifecycle", "secure-generator"];
const requiredBranches = ["main"];
const requiredChecks = [
  "quality",
  ...deploymentRuntimeRegions.map((region) => `image (${region})`),
];
const placeholderOrigin = "https://replace.invalid";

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

function nonEmpty(value, label) {
  if (typeof value !== "string" || value.trim() !== value || !value) {
    fail("INVALID_EVIDENCE", `${label} must be a non-empty trimmed string`);
  }
  return value;
}

function fullSha(value, label) {
  if (typeof value !== "string" || !fullShaPattern.test(value)) {
    fail("REVISION_MISMATCH", `${label} must be a full lowercase commit SHA`);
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
      parsed.hash
    ) {
      throw new Error("invalid evidence URL");
    }
    return parsed.toString();
  } catch {
    fail(
      "INVALID_EVIDENCE",
      `${label} must be a credential-free HTTPS URL without query or fragment`,
    );
  }
}

function completedAt(value, label) {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?(?:Z|[+-]\d{2}:\d{2})$/u.test(
      value,
    ) ||
    !Number.isFinite(Date.parse(value))
  ) {
    fail("INVALID_EVIDENCE", `${label} must be an ISO timestamp with timezone`);
  }
  return value;
}

function integer(value, label, minimum = 0) {
  if (!Number.isInteger(value) || value < minimum) {
    fail("INVALID_EVIDENCE", `${label} must be an integer >= ${minimum}`);
  }
  return value;
}

function matchingCommit(value, label, candidateCommit) {
  const commit = fullSha(value, label);
  if (commit !== candidateCommit) {
    fail("REVISION_MISMATCH", `${label} does not match the candidate commit`);
  }
}

function successfulCheck(value, label, candidateCommit) {
  const item = record(value, label, ["commit", "status", "evidenceUrl"]);
  matchingCommit(item.commit, `${label}.commit`, candidateCommit);
  if (item.status !== "success") {
    fail("REMOTE_CHECK_FAILED", `${label} did not succeed`);
  }
  return evidenceUrl(item.evidenceUrl, `${label}.evidenceUrl`);
}

function verifyRemote(remote, candidateCommit) {
  const value = record(remote, "remote", [
    "quality",
    "regionalContainers",
    "fullBrowser",
    "fullBrowserConsecutive",
    "fullBrowserSequenceUrl",
    "branchProtection",
  ]);
  const qualityUrl = successfulCheck(
    value.quality,
    "remote.quality",
    candidateCommit,
  );

  if (!Array.isArray(value.regionalContainers)) {
    fail("INVALID_EVIDENCE", "remote.regionalContainers must be an array");
  }
  const regionalUrls = {};
  for (const item of value.regionalContainers) {
    const check = record(item, "remote.regionalContainers[]", [
      "region",
      "commit",
      "status",
      "evidenceUrl",
    ]);
    if (!deploymentRuntimeRegions.includes(check.region)) {
      fail("INVALID_EVIDENCE", "regional container region is invalid");
    }
    if (regionalUrls[check.region]) {
      fail("INVALID_EVIDENCE", `duplicate ${check.region} container evidence`);
    }
    const { region, ...shared } = check;
    regionalUrls[region] = successfulCheck(
      shared,
      `remote.regionalContainers.${region}`,
      candidateCommit,
    );
  }
  if (deploymentRuntimeRegions.some((region) => !regionalUrls[region])) {
    fail("REMOTE_CHECK_FAILED", "both regional container checks are required");
  }

  if (!Array.isArray(value.fullBrowser) || value.fullBrowser.length !== 3) {
    fail("REMOTE_CHECK_FAILED", "exactly three full browser runs are required");
  }
  if (value.fullBrowserConsecutive !== true) {
    fail(
      "REMOTE_CHECK_FAILED",
      "full browser runs are not confirmed consecutive",
    );
  }
  let previousTime = -Infinity;
  let scheduledRuns = 0;
  const browserUrls = value.fullBrowser.map((item, index) => {
    const run = record(item, `remote.fullBrowser[${index}]`, [
      "commit",
      "applicationCommit",
      "status",
      "trigger",
      "completedAt",
      "evidenceUrl",
      "unchangedApplicationEvidenceUrl",
    ]);
    const runCommit = fullSha(
      run.commit,
      `remote.fullBrowser[${index}].commit`,
    );
    matchingCommit(
      run.applicationCommit,
      `remote.fullBrowser[${index}].applicationCommit`,
      candidateCommit,
    );
    if (run.status !== "success") {
      fail("REMOTE_CHECK_FAILED", `full browser run ${index + 1} failed`);
    }
    if (!new Set(["push", "schedule", "workflow_dispatch"]).has(run.trigger)) {
      fail(
        "INVALID_EVIDENCE",
        `full browser run ${index + 1} trigger is invalid`,
      );
    }
    if (run.trigger === "schedule") scheduledRuns += 1;
    const timestamp = completedAt(
      run.completedAt,
      `remote.fullBrowser[${index}].completedAt`,
    );
    const time = Date.parse(timestamp);
    if (time <= previousTime) {
      fail("REMOTE_CHECK_FAILED", "full browser runs must be chronological");
    }
    previousTime = time;
    const runUrl = evidenceUrl(
      run.evidenceUrl,
      `remote.fullBrowser[${index}].evidenceUrl`,
    );
    let unchangedApplicationEvidenceUrl = null;
    if (runCommit === candidateCommit) {
      if (run.unchangedApplicationEvidenceUrl !== null) {
        fail(
          "INVALID_EVIDENCE",
          `candidate browser run ${index + 1} must not claim successor evidence`,
        );
      }
    } else {
      unchangedApplicationEvidenceUrl = evidenceUrl(
        run.unchangedApplicationEvidenceUrl,
        `remote.fullBrowser[${index}].unchangedApplicationEvidenceUrl`,
      );
    }
    return {
      runUrl,
      commit: runCommit,
      applicationCommit: candidateCommit,
      trigger: run.trigger,
      unchangedApplicationEvidenceUrl,
    };
  });
  if (scheduledRuns < 1) {
    fail("REMOTE_CHECK_FAILED", "a scheduled full browser run is required");
  }

  if (!Array.isArray(value.branchProtection)) {
    fail("INVALID_EVIDENCE", "remote.branchProtection must be an array");
  }
  const branchUrls = {};
  for (const item of value.branchProtection) {
    const branch = record(item, "remote.branchProtection[]", [
      "branch",
      "enabled",
      "requiredChecks",
      "evidenceUrl",
    ]);
    if (
      !requiredBranches.includes(branch.branch) ||
      branchUrls[branch.branch]
    ) {
      fail(
        "INVALID_EVIDENCE",
        "branch protection branch is invalid or duplicate",
      );
    }
    if (branch.enabled !== true || !Array.isArray(branch.requiredChecks)) {
      fail("BRANCH_PROTECTION_FAILED", `${branch.branch} is not protected`);
    }
    const uniqueChecks = new Set(branch.requiredChecks);
    if (
      uniqueChecks.size !== branch.requiredChecks.length ||
      !requiredChecks.every((check) => uniqueChecks.has(check))
    ) {
      fail(
        "BRANCH_PROTECTION_FAILED",
        `${branch.branch} is missing required checks`,
      );
    }
    branchUrls[branch.branch] = evidenceUrl(
      branch.evidenceUrl,
      `remote.branchProtection.${branch.branch}.evidenceUrl`,
    );
  }
  if (!requiredBranches.every((branch) => branchUrls[branch])) {
    fail("BRANCH_PROTECTION_FAILED", "main branch protection is required");
  }

  return {
    qualityUrl,
    regionalUrls,
    browserUrls,
    browserSequenceUrl: evidenceUrl(
      value.fullBrowserSequenceUrl,
      "remote.fullBrowserSequenceUrl",
    ),
    branchUrls,
  };
}

function verifyRegionalPromotion(value, candidateCommit) {
  const report = record(value, "regionalPromotion", [
    "schemaVersion",
    "ok",
    "decision",
    "revision",
    "evidenceMode",
    "artifactStrategy",
    "crossRegionFallback",
    "crossRegionDataSync",
    "manualApprovalRequired",
    "regions",
  ]);
  matchingCommit(
    report.revision,
    "regionalPromotion.revision",
    candidateCommit,
  );
  if (
    report.schemaVersion !== 1 ||
    report.ok !== true ||
    report.decision !== "eligible-for-regional-manual-approval" ||
    report.evidenceMode !== "staging" ||
    report.crossRegionFallback !== false ||
    report.crossRegionDataSync !== false ||
    report.manualApprovalRequired !== true ||
    !deploymentRuntimeRegions.every((region) => report.regions?.[region])
  ) {
    fail("REGIONAL_PROMOTION_FAILED", "regional promotion is not eligible");
  }
  return report.decision;
}

function verifyManual(manual, candidateCommit) {
  const value = record(manual, "manual", ["keyboard", "voiceOver", "privacy"]);
  const urls = {};
  for (const name of ["keyboard", "voiceOver", "privacy"]) {
    const check = record(value[name], `manual.${name}`, [
      "commit",
      "status",
      "reviewerId",
      "completedAt",
      "evidenceUrl",
    ]);
    matchingCommit(check.commit, `manual.${name}.commit`, candidateCommit);
    if (check.status !== "passed") {
      fail("MANUAL_CHECK_FAILED", `${name} did not pass`);
    }
    if (
      typeof check.reviewerId !== "string" ||
      !reviewerIdPattern.test(check.reviewerId)
    ) {
      fail("INVALID_EVIDENCE", `${name} reviewerId is invalid`);
    }
    completedAt(check.completedAt, `manual.${name}.completedAt`);
    urls[name] = evidenceUrl(check.evidenceUrl, `manual.${name}.evidenceUrl`);
  }
  return urls;
}

function verifyUsability(usability, candidateCommit) {
  const value = record(usability, "usability", [
    "commit",
    "participants",
    "tasks",
    "repeatedBlockingIssueByLocale",
    "unresolvedBlockerOrSevere",
    "privacyUnderstandingPassed",
    "evidenceUrl",
  ]);
  matchingCommit(value.commit, "usability.commit", candidateCommit);
  const participants = record(value.participants, "usability.participants", [
    "total",
    "zh",
    "en",
    "excluded",
  ]);
  const total = integer(participants.total, "participants.total", 5);
  if (
    total > 8 ||
    integer(participants.zh, "participants.zh") < 2 ||
    integer(participants.en, "participants.en") < 2 ||
    participants.zh + participants.en !== total
  ) {
    fail("USABILITY_FAILED", "participant and language thresholds are not met");
  }
  integer(participants.excluded, "participants.excluded");

  if (!Array.isArray(value.tasks) || value.tasks.length !== taskIds.length) {
    fail("USABILITY_FAILED", "all three usability tasks are required");
  }
  const seen = new Set();
  let attempts = 0;
  let independent = 0;
  for (const item of value.tasks) {
    const task = record(item, "usability.tasks[]", [
      "id",
      "attempts",
      "independent",
      "assisted",
      "failed",
    ]);
    if (!taskIds.includes(task.id) || seen.has(task.id)) {
      fail("USABILITY_FAILED", "usability task id is invalid or duplicate");
    }
    seen.add(task.id);
    const taskAttempts = integer(task.attempts, `${task.id}.attempts`);
    const taskIndependent = integer(task.independent, `${task.id}.independent`);
    const assisted = integer(task.assisted, `${task.id}.assisted`);
    const failed = integer(task.failed, `${task.id}.failed`);
    if (
      taskAttempts !== total ||
      taskIndependent + assisted + failed !== taskAttempts
    ) {
      fail("USABILITY_FAILED", `${task.id} totals are inconsistent`);
    }
    attempts += taskAttempts;
    independent += taskIndependent;
  }
  const independentCompletionRate = independent / attempts;
  if (
    independentCompletionRate < 0.8 ||
    value.repeatedBlockingIssueByLocale !== false ||
    value.unresolvedBlockerOrSevere !== false ||
    value.privacyUnderstandingPassed !== true
  ) {
    fail("USABILITY_FAILED", "usability release thresholds are not met");
  }
  return {
    participants: {
      total,
      zh: participants.zh,
      en: participants.en,
      excluded: participants.excluded,
    },
    attempts,
    independent,
    independentCompletionRate: Number(independentCompletionRate.toFixed(4)),
    evidenceUrl: evidenceUrl(value.evidenceUrl, "usability.evidenceUrl"),
  };
}

function verifyCandidateEvidence(rawEvidence, expectedCommit) {
  const evidence = record(rawEvidence, "evidence", [
    "schemaVersion",
    "candidate",
    "remote",
    "manual",
    "usability",
  ]);
  if (evidence.schemaVersion !== 1) {
    fail("INVALID_EVIDENCE", "schemaVersion must be 1");
  }
  const candidate = record(evidence.candidate, "candidate", [
    "commit",
    "branch",
    "prUrl",
  ]);
  const commit = fullSha(candidate.commit, "candidate.commit");
  if (commit !== expectedCommit) {
    fail("REVISION_MISMATCH", "candidate commit does not match current HEAD");
  }
  const branch = nonEmpty(candidate.branch, "candidate.branch");
  const prUrl = evidenceUrl(candidate.prUrl, "candidate.prUrl");
  return { evidence, commit, branch, prUrl };
}

export function createExternalReleaseGateReport(
  rawEvidence,
  regionalPromotion,
  expectedCommit,
) {
  const { evidence, commit, branch, prUrl } = verifyCandidateEvidence(
    rawEvidence,
    expectedCommit,
  );
  const remote = verifyRemote(evidence.remote, commit);
  const regionalDecision = verifyRegionalPromotion(regionalPromotion, commit);
  const manual = verifyManual(evidence.manual, commit);
  const usability = verifyUsability(evidence.usability, commit);

  return {
    schemaVersion: 1,
    ok: true,
    decision: "eligible-for-final-manual-go-no-go",
    candidate: { commit, branch, prUrl },
    remote: {
      quality: remote.qualityUrl,
      regionalContainers: remote.regionalUrls,
      fullBrowserRuns: remote.browserUrls,
      fullBrowserSequence: remote.browserSequenceUrl,
      branchProtection: remote.branchUrls,
    },
    regionalPromotion: regionalDecision,
    manualEvidence: manual,
    usability,
    manualApprovalRequired: true,
  };
}

function issueFrom(error) {
  const message = error instanceof Error ? error.message : String(error);
  const code = /^([A-Z_]+):/u.exec(message)?.[1] ?? "INVALID_EVIDENCE";
  return { code, message };
}

function statusGate(check) {
  try {
    check();
    return { status: "ready", issue: null };
  } catch (error) {
    return { status: "not-ready", issue: issueFrom(error) };
  }
}

export function createExternalEvidenceStatusReport(
  rawEvidence,
  regionalPromotion,
  expectedCommit,
) {
  let candidate;
  const candidateGate = statusGate(() => {
    candidate = verifyCandidateEvidence(rawEvidence, expectedCommit);
  });
  const blockedGate = {
    status: "blocked",
    issue: {
      code: "CANDIDATE_REQUIRED",
      message: "CANDIDATE_REQUIRED: fix candidate evidence first",
    },
  };
  let gates;
  if (!candidate) {
    gates = {
      candidate: candidateGate,
      remote: blockedGate,
      regionalPromotion: blockedGate,
      manual: blockedGate,
      usability: blockedGate,
    };
  } else {
    const { evidence, commit } = candidate;
    gates = {
      candidate: candidateGate,
      remote: statusGate(() => verifyRemote(evidence.remote, commit)),
      regionalPromotion: statusGate(() => {
        if (!regionalPromotion) {
          fail("MISSING_EVIDENCE", "regional promotion evidence is missing");
        }
        verifyRegionalPromotion(regionalPromotion, commit);
      }),
      manual: statusGate(() => verifyManual(evidence.manual, commit)),
      usability: statusGate(() => verifyUsability(evidence.usability, commit)),
    };
  }
  const ready = Object.values(gates).every((gate) => gate.status === "ready");
  return {
    schemaVersion: 1,
    ok: ready,
    decision: ready ? "ready-for-strict-verification" : "not-ready",
    candidateCommit: expectedCommit,
    gates,
    strictVerificationRequired: true,
    manualApprovalRequired: true,
  };
}

function pendingCheck(commit, name) {
  return {
    commit,
    status: "pending",
    evidenceUrl: `${placeholderOrigin}/${name}`,
  };
}

export function createExternalEvidenceTemplate(
  candidateReport,
  expectedCommit,
) {
  const candidate = candidateReport?.candidate;
  const commit = fullSha(candidate?.commit, "candidateReport.candidate.commit");
  if (commit !== expectedCommit) {
    fail("REVISION_MISMATCH", "candidate report does not match current HEAD");
  }
  if (
    candidateReport?.schemaVersion !== 1 ||
    candidate?.trackedWorktreeClean !== true
  ) {
    fail("INVALID_EVIDENCE", "a clean release candidate report is required");
  }
  const branch = nonEmpty(candidate.branch, "candidateReport.candidate.branch");
  const manualCheck = (name) => ({
    commit,
    status: "pending",
    reviewerId: `pending-${name}`,
    completedAt: "2000-01-01T00:00:00Z",
    evidenceUrl: `${placeholderOrigin}/manual/${name}`,
  });
  const browserRun = (index, trigger, completedAt) => ({
    ...pendingCheck(commit, `full-browser-${index}`),
    applicationCommit: commit,
    trigger,
    completedAt,
    unchangedApplicationEvidenceUrl: null,
  });
  const task = (id) => ({
    id,
    attempts: 0,
    independent: 0,
    assisted: 0,
    failed: 0,
  });

  return {
    schemaVersion: 1,
    candidate: {
      commit,
      branch,
      prUrl: `${placeholderOrigin}/pull-request`,
    },
    remote: {
      quality: pendingCheck(commit, "quality"),
      regionalContainers: deploymentRuntimeRegions.map((region) => ({
        region,
        ...pendingCheck(commit, `container-${region}`),
      })),
      fullBrowser: [
        browserRun(1, "push", "2000-01-01T00:00:00Z"),
        browserRun(2, "schedule", "2000-01-02T00:00:00Z"),
        browserRun(3, "workflow_dispatch", "2000-01-03T00:00:00Z"),
      ],
      fullBrowserConsecutive: false,
      fullBrowserSequenceUrl: `${placeholderOrigin}/full-browser-sequence`,
      branchProtection: requiredBranches.map((protectedBranch) => ({
        branch: protectedBranch,
        enabled: false,
        requiredChecks: [],
        evidenceUrl: `${placeholderOrigin}/branch-protection/${protectedBranch.replace("/", "-")}`,
      })),
    },
    manual: {
      keyboard: manualCheck("keyboard"),
      voiceOver: manualCheck("voiceover"),
      privacy: manualCheck("privacy"),
    },
    usability: {
      commit,
      participants: { total: 0, zh: 0, en: 0, excluded: 0 },
      tasks: taskIds.map(task),
      repeatedBlockingIssueByLocale: true,
      unresolvedBlockerOrSevere: true,
      privacyUnderstandingPassed: false,
      evidenceUrl: `${placeholderOrigin}/usability-summary`,
    },
  };
}
