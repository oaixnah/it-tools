import type { ExternalReleaseGateReport } from "./external-release-evidence.mjs";

export interface GitHubVerificationOptions {
  repository: string;
  token: string;
  apiBaseUrl?: string;
  serverUrl?: string;
  fetcher?: typeof fetch;
}

export interface GitHubRunVerification {
  id: number;
  headSha: string;
  event: string;
  conclusion: "success";
  workflowPath: string;
  runAttempt: number | null;
  htmlUrl: string;
}

export interface GitHubSuccessorVerification {
  base: string;
  head: string;
  files: string[];
}

export interface GitHubReleaseVerification {
  schemaVersion: 1;
  repository: string;
  apiBaseUrl: string;
  serverUrl: string;
  candidateCommit: string;
  pullRequest: {
    number: number;
    headSha: string;
    state: string;
    merged: boolean;
  };
  runs: {
    quality: GitHubRunVerification;
    regionalContainers: {
      global: GitHubRunVerification;
      cn: GitHubRunVerification;
    };
    fullBrowser: GitHubRunVerification[];
  };
  workflow: { id: number; path: string; htmlUrl: string };
  branchProtection: Record<"main" | "codex/dev", { contexts: string[] }>;
  successorApplicationUnchanged: GitHubSuccessorVerification[];
  verifiedAt: string;
}

export function verifyGitHubReleaseEvidence(
  report: ExternalReleaseGateReport,
  options: GitHubVerificationOptions,
): Promise<GitHubReleaseVerification>;
