import {
  createExternalEvidenceTemplate,
  createExternalEvidenceStatusReport,
  createExternalReleaseGateReport,
} from "./external-release-evidence.mjs";

const revision = "a".repeat(40);
const checks = [
  "CI / quality",
  "Regional container / image (global)",
  "Regional container / image (cn)",
];

function url(name: string) {
  return `https://evidence.example/${name}`;
}

function successfulCheck(name: string) {
  return { commit: revision, status: "success", evidenceUrl: url(name) };
}

function validEvidence() {
  return {
    schemaVersion: 1,
    candidate: {
      commit: revision,
      branch: "codex/dev",
      prUrl: url("pull/42"),
    },
    remote: {
      quality: successfulCheck("quality"),
      regionalContainers: [
        { region: "global", ...successfulCheck("container-global") },
        { region: "cn", ...successfulCheck("container-cn") },
      ],
      fullBrowser: [
        {
          ...successfulCheck("browser-1"),
          applicationCommit: revision,
          trigger: "push",
          completedAt: "2026-08-01T10:00:00Z",
          unchangedApplicationEvidenceUrl: null,
        },
        {
          ...successfulCheck("browser-2"),
          applicationCommit: revision,
          trigger: "schedule",
          completedAt: "2026-08-02T10:00:00Z",
          unchangedApplicationEvidenceUrl: null,
        },
        {
          ...successfulCheck("browser-3"),
          applicationCommit: revision,
          trigger: "workflow_dispatch",
          completedAt: "2026-08-03T10:00:00+00:00",
          unchangedApplicationEvidenceUrl: null,
        },
      ],
      fullBrowserConsecutive: true,
      fullBrowserSequenceUrl: url("browser-sequence"),
      branchProtection: [
        {
          branch: "main",
          enabled: true,
          requiredChecks: checks,
          evidenceUrl: url("branch-main"),
        },
        {
          branch: "codex/dev",
          enabled: true,
          requiredChecks: checks,
          evidenceUrl: url("branch-dev"),
        },
      ],
    },
    manual: {
      keyboard: {
        commit: revision,
        status: "passed",
        reviewerId: "reviewer-keyboard",
        completedAt: "2026-08-03T11:00:00+08:00",
        evidenceUrl: url("manual-keyboard"),
      },
      voiceOver: {
        commit: revision,
        status: "passed",
        reviewerId: "reviewer-voiceover",
        completedAt: "2026-08-03T12:00:00+08:00",
        evidenceUrl: url("manual-voiceover"),
      },
      privacy: {
        commit: revision,
        status: "passed",
        reviewerId: "reviewer-privacy",
        completedAt: "2026-08-03T13:00:00+08:00",
        evidenceUrl: url("manual-privacy"),
      },
    },
    usability: {
      commit: revision,
      participants: { total: 5, zh: 2, en: 3, excluded: 1 },
      tasks: [
        {
          id: "json-yaml",
          attempts: 5,
          independent: 4,
          assisted: 1,
          failed: 0,
        },
        {
          id: "draft-lifecycle",
          attempts: 5,
          independent: 4,
          assisted: 0,
          failed: 1,
        },
        {
          id: "secure-generator",
          attempts: 5,
          independent: 4,
          assisted: 1,
          failed: 0,
        },
      ],
      repeatedBlockingIssueByLocale: false,
      unresolvedBlockerOrSevere: false,
      privacyUnderstandingPassed: true,
      evidenceUrl: url("usability"),
    },
  };
}

function validPromotion() {
  return {
    schemaVersion: 1,
    ok: true,
    decision: "eligible-for-regional-manual-approval",
    revision,
    evidenceMode: "staging",
    artifactStrategy: "regional-images-from-one-revision",
    crossRegionFallback: false,
    crossRegionDataSync: false,
    manualApprovalRequired: true,
    regions: { global: { smoke: {} }, cn: { smoke: {} } },
  };
}

describe("external release evidence", () => {
  it("binds every release gate to one candidate without declaring Go", () => {
    expect(
      createExternalReleaseGateReport(
        validEvidence(),
        validPromotion(),
        revision,
      ),
    ).toMatchObject({
      ok: true,
      decision: "eligible-for-final-manual-go-no-go",
      candidate: { commit: revision },
      regionalPromotion: "eligible-for-regional-manual-approval",
      usability: {
        participants: { total: 5, zh: 2, en: 3, excluded: 1 },
        attempts: 15,
        independent: 12,
        independentCompletionRate: 0.8,
      },
      manualApprovalRequired: true,
    });
  });

  it("rejects evidence from another candidate", () => {
    const evidence = validEvidence();
    evidence.remote.quality.commit = "b".repeat(40);
    expect(() =>
      createExternalReleaseGateReport(evidence, validPromotion(), revision),
    ).toThrow(/REVISION_MISMATCH/);
  });

  it("requires three chronological browser runs including a schedule", () => {
    const evidence = validEvidence();
    evidence.remote.fullBrowser[1]!.trigger = "push";
    expect(() =>
      createExternalReleaseGateReport(evidence, validPromotion(), revision),
    ).toThrow(/scheduled full browser run/);

    const reversed = validEvidence();
    reversed.remote.fullBrowser[1]!.completedAt = "2026-07-31T10:00:00Z";
    expect(() =>
      createExternalReleaseGateReport(reversed, validPromotion(), revision),
    ).toThrow(/chronological/);

    const nonConsecutive = validEvidence();
    nonConsecutive.remote.fullBrowserConsecutive = false;
    expect(() =>
      createExternalReleaseGateReport(
        nonConsecutive,
        validPromotion(),
        revision,
      ),
    ).toThrow(/not confirmed consecutive/);
  });

  it("accepts an unchanged-app successor only with explicit diff evidence", () => {
    const evidence = validEvidence();
    evidence.remote.fullBrowser[2]!.commit = "b".repeat(40);
    evidence.remote.fullBrowser[2]!.unchangedApplicationEvidenceUrl =
      url("unchanged-app-diff");
    expect(() =>
      createExternalReleaseGateReport(evidence, validPromotion(), revision),
    ).not.toThrow();

    const missingDiff = validEvidence();
    missingDiff.remote.fullBrowser[2]!.commit = "b".repeat(40);
    expect(() =>
      createExternalReleaseGateReport(missingDiff, validPromotion(), revision),
    ).toThrow(/unchangedApplicationEvidenceUrl/);
  });

  it("requires both branches and all protected checks", () => {
    const evidence = validEvidence();
    evidence.remote.branchProtection[0]!.requiredChecks = ["CI / quality"];
    expect(() =>
      createExternalReleaseGateReport(evidence, validPromotion(), revision),
    ).toThrow(/BRANCH_PROTECTION_FAILED/);
  });

  it("requires eligible regional promotion evidence", () => {
    const promotion = validPromotion();
    promotion.crossRegionFallback = true;
    expect(() =>
      createExternalReleaseGateReport(validEvidence(), promotion, revision),
    ).toThrow(/REGIONAL_PROMOTION_FAILED/);

    const local = validPromotion();
    local.evidenceMode = "ci-local";
    expect(() =>
      createExternalReleaseGateReport(validEvidence(), local, revision),
    ).toThrow(/REGIONAL_PROMOTION_FAILED/);
  });

  it("requires every manual review to pass on the candidate", () => {
    const evidence = validEvidence();
    evidence.manual.voiceOver.status = "failed";
    expect(() =>
      createExternalReleaseGateReport(evidence, validPromotion(), revision),
    ).toThrow(/MANUAL_CHECK_FAILED/);
  });

  it("enforces sample, completion, blocker and privacy thresholds", () => {
    const lowCompletion = validEvidence();
    lowCompletion.usability.tasks[0]!.independent = 3;
    lowCompletion.usability.tasks[0]!.assisted = 2;
    expect(() =>
      createExternalReleaseGateReport(
        lowCompletion,
        validPromotion(),
        revision,
      ),
    ).toThrow(/USABILITY_FAILED/);

    const privacyFailure = validEvidence();
    privacyFailure.usability.privacyUnderstandingPassed = false;
    expect(() =>
      createExternalReleaseGateReport(
        privacyFailure,
        validPromotion(),
        revision,
      ),
    ).toThrow(/USABILITY_FAILED/);
  });
});

describe("external release evidence template", () => {
  function candidateReport(commit = revision, clean = true) {
    return {
      schemaVersion: 1,
      candidate: {
        commit,
        branch: "codex/dev",
        trackedWorktreeClean: clean,
      },
    };
  }

  it("prefills the candidate but remains deliberately ineligible", () => {
    const template = createExternalEvidenceTemplate(
      candidateReport(),
      revision,
    );
    expect(template).toMatchObject({
      candidate: { commit: revision, branch: "codex/dev" },
      remote: {
        quality: { status: "pending" },
        fullBrowserConsecutive: false,
        branchProtection: [
          { branch: "main", enabled: false },
          { branch: "codex/dev", enabled: false },
        ],
      },
      usability: {
        participants: { total: 0, zh: 0, en: 0 },
        privacyUnderstandingPassed: false,
      },
    });
    expect(JSON.stringify(template)).not.toMatch(
      /token|secret|password|readiness/iu,
    );
    expect(() =>
      createExternalReleaseGateReport(template, validPromotion(), revision),
    ).toThrow(/REMOTE_CHECK_FAILED/);
  });

  it("rejects stale or dirty candidate reports", () => {
    expect(() =>
      createExternalEvidenceTemplate(candidateReport("b".repeat(40)), revision),
    ).toThrow(/REVISION_MISMATCH/);
    expect(() =>
      createExternalEvidenceTemplate(
        candidateReport(revision, false),
        revision,
      ),
    ).toThrow(/clean release candidate report/);
  });
});

describe("external release evidence status", () => {
  it("reports one actionable issue for every pending gate", () => {
    const pending = createExternalEvidenceTemplate(
      {
        schemaVersion: 1,
        candidate: {
          commit: revision,
          branch: "codex/dev",
          trackedWorktreeClean: true,
        },
      },
      revision,
    );
    expect(
      createExternalEvidenceStatusReport(pending, null, revision),
    ).toMatchObject({
      ok: false,
      decision: "not-ready",
      gates: {
        candidate: { status: "ready", issue: null },
        remote: {
          status: "not-ready",
          issue: { code: "REMOTE_CHECK_FAILED" },
        },
        regionalPromotion: {
          status: "not-ready",
          issue: { code: "MISSING_EVIDENCE" },
        },
        manual: {
          status: "not-ready",
          issue: { code: "MANUAL_CHECK_FAILED" },
        },
        usability: {
          status: "not-ready",
          issue: { code: "INVALID_EVIDENCE" },
        },
      },
      strictVerificationRequired: true,
      manualApprovalRequired: true,
    });
  });

  it("only becomes ready for strict verification when every group is valid", () => {
    const report = createExternalEvidenceStatusReport(
      validEvidence(),
      validPromotion(),
      revision,
    );
    expect(report).toMatchObject({
      ok: true,
      decision: "ready-for-strict-verification",
      strictVerificationRequired: true,
      manualApprovalRequired: true,
    });
    expect(
      Object.values(report.gates).every(
        (gate) => gate.status === "ready" && gate.issue === null,
      ),
    ).toBe(true);
    expect(JSON.stringify(report)).not.toContain("eligible-for-final");
  });

  it("blocks downstream groups when candidate evidence is stale", () => {
    const evidence = validEvidence();
    evidence.candidate.commit = "b".repeat(40);
    expect(
      createExternalEvidenceStatusReport(evidence, validPromotion(), revision),
    ).toMatchObject({
      ok: false,
      gates: {
        candidate: {
          status: "not-ready",
          issue: { code: "REVISION_MISMATCH" },
        },
        remote: {
          status: "blocked",
          issue: { code: "CANDIDATE_REQUIRED" },
        },
        regionalPromotion: { status: "blocked" },
        manual: { status: "blocked" },
        usability: { status: "blocked" },
      },
    });
  });
});
