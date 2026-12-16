import { deploymentRuntimeRegions } from "../../src/lib/deployment/runtime-contract.mjs";

const fullShaPattern = /^[0-9a-f]{40}$/u;
const repositoryPattern = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/u;
const comparePattern = /^([0-9a-f]{40})\.\.\.([0-9a-f]{40})$/u;

const requiredChecks = [
  "quality",
  ...deploymentRuntimeRegions.map((region) => `image (${region})`),
];
const requiredBranches = ["main"];
const workflowPaths = {
  quality: ".github/workflows/ci.yml",
  regionalContainers: ".github/workflows/regional-container.yml",
  fullBrowser: ".github/workflows/full-browser.yml",
};
const pullRequestEvents = ["pull_request", "workflow_dispatch"];
const allowedSuccessorPaths = [".opencode/", "docs/"];
const allowedSuccessorFiles = ["AGENTS.md", "README.md"];
const maximumResponseBytes = 512 * 1_024;
const maximumCompareFiles = 300;

function fail(code, message) {
  throw new Error(`${code}: ${message}`);
}

function trimmedString(value, label) {
  if (typeof value !== "string" || value.trim() !== value || !value) {
    fail(
      "INVALID_GITHUB_CONFIG",
      `${label} must be a non-empty trimmed string`,
    );
  }
  return value;
}

function secureBaseUrl(value, label, { allowPath = false } = {}) {
  let url;
  try {
    url = new URL(trimmedString(value, label));
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.startsWith("INVALID_GITHUB_CONFIG")
    ) {
      throw error;
    }
    fail("INVALID_GITHUB_CONFIG", `${label} must be an HTTPS URL`);
  }
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    (!allowPath && url.pathname !== "/")
  ) {
    fail("INVALID_GITHUB_CONFIG", `${label} must be an HTTPS URL`);
  }
  if (allowPath && !url.pathname.endsWith("/")) {
    url.pathname = `${url.pathname}/`;
  }
  return url;
}

function decodedSegments(pathname) {
  return pathname
    .split("/")
    .filter(Boolean)
    .map((segment) => {
      try {
        return decodeURIComponent(segment);
      } catch {
        return segment;
      }
    });
}

function repositoryUrl(value, label, context) {
  let url;
  try {
    url = new URL(String(value));
  } catch {
    fail("INVALID_EVIDENCE", `${label} must be a valid URL`);
  }
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  ) {
    fail("INVALID_EVIDENCE", `${label} must be a credential-free HTTPS URL`);
  }
  if (url.origin !== context.serverUrl.origin) {
    fail(
      "GITHUB_URL_MISMATCH",
      `${label} must use the configured GitHub server`,
    );
  }
  const [owner, repository] = context.repository.split("/");
  const segments = decodedSegments(url.pathname);
  if (
    segments.length < 2 ||
    segments[0].toLowerCase() !== owner.toLowerCase() ||
    segments[1].toLowerCase() !== repository.toLowerCase()
  ) {
    fail(
      "GITHUB_URL_MISMATCH",
      `${label} must reference ${context.repository}`,
    );
  }
  return { url, segments };
}

async function requestJson(context, path) {
  let response;
  try {
    response = await context.fetcher(
      new URL(path.replace(/^\/+/u, ""), context.apiBaseUrl),
      {
        headers: {
          Accept: "application/vnd.github+json",
          Authorization: `Bearer ${context.token}`,
          "User-Agent": "it-tools-release-verifier",
          "X-GitHub-Api-Version": "2022-11-28",
        },
        signal: AbortSignal.timeout(15_000),
      },
    );
  } catch {
    fail("GITHUB_API_UNAVAILABLE", "GitHub API request failed");
  }
  if (response.status === 401) {
    fail("GITHUB_AUTH_FAILED", "GitHub API rejected the token");
  }
  if (response.status === 403) {
    fail(
      "GITHUB_ACCESS_DENIED",
      "GitHub API denied access; check token permissions and rate limits",
    );
  }
  if (response.status === 404) return null;
  if (!response.ok) {
    fail("GITHUB_API_FAILED", `GitHub API returned HTTP ${response.status}`);
  }
  const source = await response.text();
  if (new TextEncoder().encode(source).length > maximumResponseBytes) {
    fail("GITHUB_API_FAILED", "GitHub API response is too large");
  }
  try {
    return JSON.parse(source);
  } catch {
    fail("GITHUB_API_FAILED", "GitHub API response is not valid JSON");
  }
}

function apiPath(context, suffix) {
  return `repos/${context.repository}/${suffix}`;
}

async function verifyPullRequest(report, context) {
  const { url, segments } = repositoryUrl(
    report.candidate.prUrl,
    "candidate.prUrl",
    context,
  );
  if (
    segments.length !== 4 ||
    segments[2] !== "pull" ||
    !/^\d+$/u.test(segments[3])
  ) {
    fail("INVALID_EVIDENCE", "candidate.prUrl must be a GitHub pull request");
  }
  const number = Number(segments[3]);
  const pull = await requestJson(context, apiPath(context, `pulls/${number}`));
  if (!pull) {
    fail("GITHUB_PR_NOT_FOUND", "candidate pull request does not exist");
  }
  if (pull.head?.sha !== report.candidate.commit) {
    fail(
      "GITHUB_PR_MISMATCH",
      "candidate pull request head does not match the candidate commit",
    );
  }
  if (pull.html_url !== url.toString()) {
    fail(
      "GITHUB_URL_MISMATCH",
      "candidate.prUrl does not match the pull request",
    );
  }
  return {
    number,
    headSha: pull.head.sha,
    state: typeof pull.state === "string" ? pull.state : "unknown",
    merged: pull.merged === true,
  };
}

function runUrl(value, label, context) {
  const { url, segments } = repositoryUrl(value, label, context);
  if (
    segments.length !== 5 ||
    segments[2] !== "actions" ||
    segments[3] !== "runs" ||
    !/^\d+$/u.test(segments[4])
  ) {
    fail("INVALID_EVIDENCE", `${label} must be a GitHub Actions run URL`);
  }
  return { url, id: Number(segments[4]) };
}

async function verifyRun(value, label, expected, context) {
  const { url, id } = runUrl(value, label, context);
  const run = await requestJson(
    context,
    apiPath(context, `actions/runs/${id}`),
  );
  if (!run) {
    fail("GITHUB_RUN_NOT_FOUND", `${label} run ${id} does not exist`);
  }
  if (run.id !== id) {
    fail("GITHUB_RUN_MISMATCH", `${label} returned another run ID`);
  }
  if (
    typeof run.repository?.full_name !== "string" ||
    run.repository.full_name.toLowerCase() !== context.repository.toLowerCase()
  ) {
    fail("GITHUB_RUN_MISMATCH", `${label} belongs to another repository`);
  }
  if (run.head_sha !== expected.commit) {
    fail("GITHUB_RUN_MISMATCH", `${label} run commit does not match evidence`);
  }
  if (run.status !== "completed" || run.conclusion !== "success") {
    fail("GITHUB_RUN_FAILED", `${label} run did not succeed`);
  }
  if (run.path !== expected.workflowPath) {
    fail("GITHUB_WORKFLOW_MISMATCH", `${label} ran an unexpected workflow`);
  }
  if (expected.events) {
    if (!expected.events.includes(run.event)) {
      fail("GITHUB_RUN_MISMATCH", `${label} event is not allowed`);
    }
  } else if (run.event !== expected.event) {
    fail("GITHUB_RUN_MISMATCH", `${label} event does not match evidence`);
  }
  if (run.html_url !== url.toString()) {
    fail("GITHUB_URL_MISMATCH", `${label} URL does not match the run`);
  }
  if (expected.firstAttempt && run.run_attempt !== 1) {
    fail("GITHUB_RUN_RERUN", `${label} must come from a first attempt run`);
  }
  return {
    id,
    headSha: run.head_sha,
    event: run.event,
    conclusion: run.conclusion,
    workflowPath: run.path,
    runAttempt: Number.isInteger(run.run_attempt) ? run.run_attempt : null,
    htmlUrl: run.html_url,
  };
}

function compareUrl(value, label, context) {
  const { url, segments } = repositoryUrl(value, label, context);
  if (segments.length !== 4 || segments[2] !== "compare") {
    fail("INVALID_EVIDENCE", `${label} must be a GitHub compare URL`);
  }
  const match = comparePattern.exec(segments[3]);
  if (!match) {
    fail("INVALID_EVIDENCE", `${label} must compare two full commit SHAs`);
  }
  return { url, base: match[1], head: match[2] };
}

function allowedSuccessorPath(path) {
  return (
    allowedSuccessorFiles.includes(path) ||
    allowedSuccessorPaths.some((prefix) => path.startsWith(prefix))
  );
}

async function verifySuccessorDifference(value, label, run, context) {
  const compare = compareUrl(value, label, context);
  if (compare.base !== run.applicationCommit || compare.head !== run.commit) {
    fail(
      "GITHUB_DIFF_MISMATCH",
      `${label} does not compare the expected commits`,
    );
  }
  const result = await requestJson(
    context,
    apiPath(context, `compare/${compare.base}...${compare.head}`),
  );
  if (!result) {
    fail("GITHUB_DIFF_NOT_FOUND", `${label} comparison does not exist`);
  }
  if (result.status !== "ahead" && result.status !== "identical") {
    fail("GITHUB_DIFF_MISMATCH", `${label} comparison is not ahead`);
  }
  if (
    result.base_commit?.sha !== compare.base ||
    result.merge_base_commit?.sha !== compare.base ||
    result.head_commit?.sha !== compare.head
  ) {
    fail("GITHUB_DIFF_MISMATCH", `${label} comparison commits do not match`);
  }
  if (!Array.isArray(result.files)) {
    fail("GITHUB_DIFF_MISMATCH", `${label} comparison is missing file data`);
  }
  if (result.files.length >= maximumCompareFiles) {
    fail("GITHUB_DIFF_MISMATCH", `${label} comparison is too large to verify`);
  }
  const files = result.files.map((file) => file.filename);
  if (files.some((file) => typeof file !== "string")) {
    fail("GITHUB_DIFF_MISMATCH", `${label} comparison has invalid file data`);
  }
  const applicationChanges = files.filter(
    (file) => !allowedSuccessorPath(file),
  );
  if (applicationChanges.length > 0) {
    fail(
      "GITHUB_APPLICATION_CHANGED",
      `${label} changes application files outside docs and agent skills`,
    );
  }
  return { base: compare.base, head: compare.head, files };
}

async function verifyWorkflow(report, context) {
  const { url, segments } = repositoryUrl(
    report.remote.fullBrowserSequence,
    "remote.fullBrowserSequence",
    context,
  );
  if (
    segments.length !== 5 ||
    segments[2] !== "actions" ||
    segments[3] !== "workflows" ||
    segments[4] !== "full-browser.yml"
  ) {
    fail(
      "INVALID_EVIDENCE",
      "remote.fullBrowserSequence must be the full-browser workflow",
    );
  }
  const workflow = await requestJson(
    context,
    apiPath(context, "actions/workflows/full-browser.yml"),
  );
  if (!workflow) {
    fail("GITHUB_WORKFLOW_NOT_FOUND", "full-browser workflow does not exist");
  }
  if (workflow.path !== workflowPaths.fullBrowser) {
    fail("GITHUB_WORKFLOW_MISMATCH", "full-browser workflow path is invalid");
  }
  if (workflow.html_url !== url.toString()) {
    fail(
      "GITHUB_URL_MISMATCH",
      "remote.fullBrowserSequence does not match the workflow",
    );
  }
  return { id: workflow.id, path: workflow.path, htmlUrl: workflow.html_url };
}

async function verifyBranchProtection(report, context) {
  const protection = {};
  for (const branch of requiredBranches) {
    const value = report.remote.branchProtection[branch];
    const { segments } = repositoryUrl(
      value,
      `remote.branchProtection.${branch}`,
      context,
    );
    if (
      segments.length < 3 ||
      (segments[2] !== "settings" && segments[2] !== "branches")
    ) {
      fail(
        "INVALID_EVIDENCE",
        `remote.branchProtection.${branch} must be a repository settings URL`,
      );
    }
    const result = await requestJson(
      context,
      apiPath(context, `branches/${encodeURIComponent(branch)}/protection`),
    );
    if (!result) {
      fail(
        "BRANCH_PROTECTION_FAILED",
        `${branch} is not protected or cannot be read`,
      );
    }
    const statusChecks = result.required_status_checks;
    const contexts = [
      ...(Array.isArray(statusChecks?.contexts) ? statusChecks.contexts : []),
      ...(Array.isArray(statusChecks?.checks)
        ? statusChecks.checks.map((check) => check.context)
        : []),
    ];
    const unique = new Set(contexts);
    if (!statusChecks || !requiredChecks.every((check) => unique.has(check))) {
      fail("BRANCH_PROTECTION_FAILED", `${branch} is missing required checks`);
    }
    protection[branch] = { contexts: [...unique].sort() };
  }
  return protection;
}

function contextFromOptions(options) {
  const repository = trimmedString(options.repository, "repository");
  if (!repositoryPattern.test(repository)) {
    fail("INVALID_GITHUB_CONFIG", "repository must use the owner/repo format");
  }
  const token = trimmedString(options.token, "token");
  const apiBaseUrl = secureBaseUrl(
    options.apiBaseUrl ?? "https://api.github.com",
    "apiBaseUrl",
    { allowPath: true },
  );
  const serverUrl = secureBaseUrl(
    options.serverUrl ?? "https://github.com",
    "serverUrl",
  );
  return {
    repository,
    token,
    apiBaseUrl,
    serverUrl,
    fetcher: options.fetcher ?? fetch,
  };
}

export async function verifyGitHubReleaseEvidence(report, options) {
  if (!report || typeof report !== "object" || Array.isArray(report)) {
    fail("INVALID_EVIDENCE", "release report must be an object");
  }
  if (!fullShaPattern.test(report.candidate?.commit ?? "")) {
    fail("REVISION_MISMATCH", "release report candidate commit is invalid");
  }
  const context = contextFromOptions(options);
  const pullRequest = await verifyPullRequest(report, context);
  const quality = await verifyRun(
    report.remote.quality,
    "remote.quality",
    {
      commit: report.candidate.commit,
      workflowPath: workflowPaths.quality,
      events: pullRequestEvents,
    },
    context,
  );
  const regionalContainers = {};
  for (const region of deploymentRuntimeRegions) {
    regionalContainers[region] = await verifyRun(
      report.remote.regionalContainers[region],
      `remote.regionalContainers.${region}`,
      {
        commit: report.candidate.commit,
        workflowPath: workflowPaths.regionalContainers,
        events: pullRequestEvents,
      },
      context,
    );
  }
  const workflow = await verifyWorkflow(report, context);
  const fullBrowser = [];
  const successorApplicationUnchanged = [];
  for (const [index, run] of report.remote.fullBrowserRuns.entries()) {
    const label = `remote.fullBrowserRuns[${index}]`;
    fullBrowser.push(
      await verifyRun(
        run.runUrl,
        label,
        {
          commit: run.commit,
          workflowPath: workflowPaths.fullBrowser,
          event: run.trigger,
          firstAttempt: true,
        },
        context,
      ),
    );
    if (run.commit !== run.applicationCommit) {
      successorApplicationUnchanged.push(
        await verifySuccessorDifference(
          run.unchangedApplicationEvidenceUrl,
          `${label}.unchangedApplicationEvidenceUrl`,
          run,
          context,
        ),
      );
    }
  }
  const branchProtection = await verifyBranchProtection(report, context);
  return {
    schemaVersion: 1,
    repository: context.repository,
    apiBaseUrl: context.apiBaseUrl.toString(),
    serverUrl: context.serverUrl.toString(),
    candidateCommit: report.candidate.commit,
    pullRequest,
    runs: { quality, regionalContainers, fullBrowser },
    workflow,
    branchProtection,
    successorApplicationUnchanged,
    verifiedAt: new Date().toISOString(),
  };
}
