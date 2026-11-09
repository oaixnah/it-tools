import { describe, expect, it, vi } from "vitest";

import { createExternalReleaseGateReport } from "./external-release-evidence.mjs";
import { verifyGitHubReleaseEvidence } from "./github-evidence.mjs";

const revision = "a".repeat(40);
const successor = "b".repeat(40);
const repository = "owner/repo";
const serverUrl = "https://github.test";
const apiBaseUrl = "https://api.github.test";
const checks = [
  "CI / quality",
  "Regional container / image (global)",
  "Regional container / image (cn)",
];

function githubUrl(path: string) {
  return `${serverUrl}/${repository}${path}`;
}

function successfulCheck(path: string) {
  return { commit: revision, status: "success", evidenceUrl: githubUrl(path) };
}

function validEvidence() {
  return {
    schemaVersion: 1,
    candidate: {
      commit: revision,
      branch: "codex/dev",
      prUrl: githubUrl("/pull/42"),
    },
    remote: {
      quality: successfulCheck("/actions/runs/100"),
      regionalContainers: [
        { region: "global", ...successfulCheck("/actions/runs/101") },
        { region: "cn", ...successfulCheck("/actions/runs/102") },
      ],
      fullBrowser: [
        {
          ...successfulCheck("/actions/runs/103"),
          applicationCommit: revision,
          trigger: "push",
          completedAt: "2026-08-01T10:00:00Z",
          unchangedApplicationEvidenceUrl: null as string | null,
        },
        {
          ...successfulCheck("/actions/runs/104"),
          applicationCommit: revision,
          trigger: "schedule",
          completedAt: "2026-08-02T10:00:00Z",
          unchangedApplicationEvidenceUrl: null as string | null,
        },
        {
          ...successfulCheck("/actions/runs/105"),
          applicationCommit: revision,
          trigger: "workflow_dispatch",
          completedAt: "2026-08-03T10:00:00Z",
          unchangedApplicationEvidenceUrl: null as string | null,
        },
      ],
      fullBrowserConsecutive: true,
      fullBrowserSequenceUrl: githubUrl("/actions/workflows/full-browser.yml"),
      branchProtection: [
        {
          branch: "main",
          enabled: true,
          requiredChecks: checks,
          evidenceUrl: githubUrl("/settings/branches/main"),
        },
        {
          branch: "codex/dev",
          enabled: true,
          requiredChecks: checks,
          evidenceUrl: githubUrl("/settings/branches/codex-dev"),
        },
      ],
    },
    manual: {
      keyboard: {
        commit: revision,
        status: "passed",
        reviewerId: "reviewer-keyboard",
        completedAt: "2026-08-03T11:00:00+08:00",
        evidenceUrl: "https://evidence.example/manual-keyboard",
      },
      voiceOver: {
        commit: revision,
        status: "passed",
        reviewerId: "reviewer-voiceover",
        completedAt: "2026-08-03T12:00:00+08:00",
        evidenceUrl: "https://evidence.example/manual-voiceover",
      },
      privacy: {
        commit: revision,
        status: "passed",
        reviewerId: "reviewer-privacy",
        completedAt: "2026-08-03T13:00:00+08:00",
        evidenceUrl: "https://evidence.example/manual-privacy",
      },
    },
    usability: {
      commit: revision,
      participants: { total: 5, zh: 2, en: 3, excluded: 0 },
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
      evidenceUrl: "https://evidence.example/usability",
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

function reportFor(evidence = validEvidence()) {
  return createExternalReleaseGateReport(evidence, validPromotion(), revision);
}

function runBody(id: number, path: string, event: string, commit = revision) {
  return {
    id,
    head_sha: commit,
    status: "completed",
    conclusion: "success",
    path,
    event,
    html_url: githubUrl(`/actions/runs/${id}`),
    repository: { full_name: repository },
    run_attempt: 1,
  };
}

function successorBrowserRun() {
  return runBody(
    105,
    ".github/workflows/full-browser.yml",
    "workflow_dispatch",
    successor,
  );
}

function branchProtectionBody(contexts: string[] = checks) {
  return {
    required_status_checks: {
      contexts,
      checks: contexts.map((context) => ({ context })),
    },
  };
}

function defaultResponses() {
  const quality = runBody(100, ".github/workflows/ci.yml", "pull_request");
  const global = runBody(
    101,
    ".github/workflows/regional-container.yml",
    "pull_request",
  );
  const cn = runBody(
    102,
    ".github/workflows/regional-container.yml",
    "pull_request",
  );
  const browserPush = runBody(
    103,
    ".github/workflows/full-browser.yml",
    "push",
  );
  const browserSchedule = runBody(
    104,
    ".github/workflows/full-browser.yml",
    "schedule",
  );
  const browserManual = runBody(
    105,
    ".github/workflows/full-browser.yml",
    "workflow_dispatch",
  );
  return {
    "/repos/owner/repo/pulls/42": {
      head: { sha: revision },
      html_url: githubUrl("/pull/42"),
      state: "open",
      merged: false,
    },
    "/repos/owner/repo/actions/runs/100": quality,
    "/repos/owner/repo/actions/runs/101": global,
    "/repos/owner/repo/actions/runs/102": cn,
    "/repos/owner/repo/actions/runs/103": browserPush,
    "/repos/owner/repo/actions/runs/104": browserSchedule,
    "/repos/owner/repo/actions/runs/105": browserManual,
    "/repos/owner/repo/actions/workflows/full-browser.yml": {
      id: 700,
      path: ".github/workflows/full-browser.yml",
      html_url: githubUrl("/actions/workflows/full-browser.yml"),
    },
    "/repos/owner/repo/branches/main/protection": branchProtectionBody(),
    "/repos/owner/repo/branches/codex%2Fdev/protection": branchProtectionBody(),
    [`/repos/owner/repo/compare/${revision}...${successor}`]: {
      status: "ahead",
      base_commit: { sha: revision },
      merge_base_commit: { sha: revision },
      head_commit: { sha: successor },
      files: [{ filename: "docs/note.md" }],
    },
  } as Record<string, unknown>;
}

function fakeGitHub(
  overrides: Record<string, unknown | null> = {},
  status = 200,
) {
  const responses = { ...defaultResponses(), ...overrides };
  return vi.fn(async (input: RequestInfo | URL) => {
    if (status !== 200) return new Response("error", { status });
    const url = new URL(String(input));
    const body = responses[url.pathname];
    if (body === undefined || body === null) {
      return new Response("not found", { status: 404 });
    }
    return Response.json(body);
  }) as unknown as typeof fetch;
}

function options(fetcher: typeof fetch) {
  return {
    repository,
    token: "test-token",
    apiBaseUrl,
    serverUrl,
    fetcher,
  };
}

describe("GitHub release evidence verification", () => {
  it("verifies every remote gate against the GitHub API", async () => {
    const result = await verifyGitHubReleaseEvidence(
      reportFor(),
      options(fakeGitHub()),
    );
    expect(result).toMatchObject({
      schemaVersion: 1,
      repository,
      candidateCommit: revision,
      pullRequest: {
        number: 42,
        headSha: revision,
        merged: false,
      },
      runs: {
        quality: { id: 100, conclusion: "success", runAttempt: 1 },
        regionalContainers: {
          global: { id: 101 },
          cn: { id: 102 },
        },
        fullBrowser: [
          { id: 103, event: "push" },
          { id: 104, event: "schedule" },
          { id: 105, event: "workflow_dispatch" },
        ],
      },
      branchProtection: {
        main: { contexts: [...checks].sort() },
        "codex/dev": { contexts: [...checks].sort() },
      },
      successorApplicationUnchanged: [],
    });
    expect(JSON.stringify(result)).not.toContain("test-token");
  });

  it("rejects a run that does not exist", async () => {
    const evidence = validEvidence();
    evidence.remote.quality.evidenceUrl = githubUrl("/actions/runs/999");
    await expect(
      verifyGitHubReleaseEvidence(reportFor(evidence), options(fakeGitHub())),
    ).rejects.toThrow(/GITHUB_RUN_NOT_FOUND/);
  });

  it("rejects a run with another commit", async () => {
    const response = runBody(
      100,
      ".github/workflows/ci.yml",
      "pull_request",
      successor,
    );
    await expect(
      verifyGitHubReleaseEvidence(
        reportFor(),
        options(fakeGitHub({ "/repos/owner/repo/actions/runs/100": response })),
      ),
    ).rejects.toThrow(/GITHUB_RUN_MISMATCH/);
  });

  it("rejects a failed run", async () => {
    const response = {
      ...runBody(100, ".github/workflows/ci.yml", "pull_request"),
      conclusion: "failure",
    };
    await expect(
      verifyGitHubReleaseEvidence(
        reportFor(),
        options(fakeGitHub({ "/repos/owner/repo/actions/runs/100": response })),
      ),
    ).rejects.toThrow(/GITHUB_RUN_FAILED/);
  });

  it("rejects a run from another workflow", async () => {
    const response = runBody(
      100,
      ".github/workflows/full-browser.yml",
      "pull_request",
    );
    await expect(
      verifyGitHubReleaseEvidence(
        reportFor(),
        options(fakeGitHub({ "/repos/owner/repo/actions/runs/100": response })),
      ),
    ).rejects.toThrow(/GITHUB_WORKFLOW_MISMATCH/);
  });

  it("rejects a full browser run with another trigger", async () => {
    const response = runBody(104, ".github/workflows/full-browser.yml", "push");
    await expect(
      verifyGitHubReleaseEvidence(
        reportFor(),
        options(fakeGitHub({ "/repos/owner/repo/actions/runs/104": response })),
      ),
    ).rejects.toThrow(/GITHUB_RUN_MISMATCH/);
  });

  it("rejects a rerun of the full browser workflow", async () => {
    const response = {
      ...runBody(103, ".github/workflows/full-browser.yml", "push"),
      run_attempt: 2,
    };
    await expect(
      verifyGitHubReleaseEvidence(
        reportFor(),
        options(fakeGitHub({ "/repos/owner/repo/actions/runs/103": response })),
      ),
    ).rejects.toThrow(/GITHUB_RUN_RERUN/);
  });

  it("rejects a forged run URL", async () => {
    const evidence = validEvidence();
    evidence.remote.quality.evidenceUrl =
      "https://evil.test/owner/repo/actions/runs/100";
    await expect(
      verifyGitHubReleaseEvidence(reportFor(evidence), options(fakeGitHub())),
    ).rejects.toThrow(/GITHUB_URL_MISMATCH/);
  });

  it("rejects a pull request whose head moved", async () => {
    const response = {
      head: { sha: successor },
      html_url: githubUrl("/pull/42"),
      state: "open",
      merged: false,
    };
    await expect(
      verifyGitHubReleaseEvidence(
        reportFor(),
        options(fakeGitHub({ "/repos/owner/repo/pulls/42": response })),
      ),
    ).rejects.toThrow(/GITHUB_PR_MISMATCH/);
  });

  it("rejects missing branch protection", async () => {
    await expect(
      verifyGitHubReleaseEvidence(
        reportFor(),
        options(
          fakeGitHub({ "/repos/owner/repo/branches/main/protection": null }),
        ),
      ),
    ).rejects.toThrow(/BRANCH_PROTECTION_FAILED/);
  });

  it("rejects branch protection without every required check", async () => {
    await expect(
      verifyGitHubReleaseEvidence(
        reportFor(),
        options(
          fakeGitHub({
            "/repos/owner/repo/branches/main/protection": branchProtectionBody([
              "CI / quality",
            ]),
          }),
        ),
      ),
    ).rejects.toThrow(/BRANCH_PROTECTION_FAILED/);
  });

  it("rejects a successor commit that changes application files", async () => {
    const evidence = validEvidence();
    evidence.remote.fullBrowser[2]!.commit = successor;
    evidence.remote.fullBrowser[2]!.unchangedApplicationEvidenceUrl = githubUrl(
      `/compare/${revision}...${successor}`,
    );
    await expect(
      verifyGitHubReleaseEvidence(
        reportFor(evidence),
        options(
          fakeGitHub({
            "/repos/owner/repo/actions/runs/105": successorBrowserRun(),
            [`/repos/owner/repo/compare/${revision}...${successor}`]: {
              status: "ahead",
              base_commit: { sha: revision },
              merge_base_commit: { sha: revision },
              head_commit: { sha: successor },
              files: [{ filename: "src/app.ts" }],
            },
          }),
        ),
      ),
    ).rejects.toThrow(/GITHUB_APPLICATION_CHANGED/);
  });

  it("accepts a successor commit limited to documentation", async () => {
    const evidence = validEvidence();
    evidence.remote.fullBrowser[2]!.commit = successor;
    evidence.remote.fullBrowser[2]!.unchangedApplicationEvidenceUrl = githubUrl(
      `/compare/${revision}...${successor}`,
    );
    const result = await verifyGitHubReleaseEvidence(
      reportFor(evidence),
      options(
        fakeGitHub({
          "/repos/owner/repo/actions/runs/105": successorBrowserRun(),
        }),
      ),
    );
    expect(result.successorApplicationUnchanged).toEqual([
      {
        base: revision,
        head: successor,
        files: ["docs/note.md"],
      },
    ]);
  });

  it("rejects a truncated successor comparison", async () => {
    const evidence = validEvidence();
    evidence.remote.fullBrowser[2]!.commit = successor;
    evidence.remote.fullBrowser[2]!.unchangedApplicationEvidenceUrl = githubUrl(
      `/compare/${revision}...${successor}`,
    );
    await expect(
      verifyGitHubReleaseEvidence(
        reportFor(evidence),
        options(
          fakeGitHub({
            "/repos/owner/repo/actions/runs/105": successorBrowserRun(),
            [`/repos/owner/repo/compare/${revision}...${successor}`]: {
              status: "ahead",
              base_commit: { sha: revision },
              merge_base_commit: { sha: revision },
              head_commit: { sha: successor },
              files: Array.from({ length: 300 }, (_, index) => ({
                filename: `docs/${index}.md`,
              })),
            },
          }),
        ),
      ),
    ).rejects.toThrow(/comparison is too large/);
  });

  it("fails closed when GitHub rejects the token", async () => {
    await expect(
      verifyGitHubReleaseEvidence(reportFor(), options(fakeGitHub({}, 401))),
    ).rejects.toThrow(/GITHUB_AUTH_FAILED/);
  });

  it("fails closed when GitHub denies access", async () => {
    await expect(
      verifyGitHubReleaseEvidence(reportFor(), options(fakeGitHub({}, 403))),
    ).rejects.toThrow(/GITHUB_ACCESS_DENIED/);
  });
});
