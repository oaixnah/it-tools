export const maximumGitWorkflowInputBytes = 64 * 1024;
export const maximumGitWorkflowLines = 1_000;
export const maximumGitWorkflowLineBytes = 512;
export const maximumGitWorkflowOutputBytes = 128 * 1024;
export const maximumGitWorkflowFooters = 100;
export const maximumGitWorkflowPathspecs = 100;

export const conventionalCommitTypes = [
  "feat",
  "fix",
  "docs",
  "style",
  "refactor",
  "perf",
  "test",
  "build",
  "ci",
  "chore",
  "revert",
] as const;

export type ConventionalCommitType = (typeof conventionalCommitTypes)[number];
export type GitWorkflowArtifactKind =
  "validation-report" | "commit-message" | "command-sequence";
export type GitWorkflowDiagnosticSeverity = "error" | "warning";

export interface GitWorkflowDiagnostic {
  code: string;
  severity: GitWorkflowDiagnosticSeverity;
  message: string;
  path: string;
  line: number;
  column: number;
}

export interface ConventionalCommitFooter {
  token: string;
  value: string;
  line: number;
}

export interface ParsedConventionalCommit {
  type: string;
  scope: string | null;
  breaking: boolean;
  description: string;
  body: string | null;
  footers: ConventionalCommitFooter[];
}

export interface GitWorkflowArtifact {
  schemaVersion: 1;
  kind: GitWorkflowArtifactKind;
  content: string;
  fileName: string;
  inputBytes: number;
  outputBytes: number;
}

export interface ConventionalCommitValidation {
  schemaVersion: 1;
  valid: boolean;
  parsed: ParsedConventionalCommit | null;
  diagnostics: GitWorkflowDiagnostic[];
  summary: { errors: number; warnings: number };
  artifact: GitWorkflowArtifact;
}

export interface CommitMessageFooterInput {
  token: string;
  value: string;
}

export interface CommitMessageBuilderRequest {
  schemaVersion: 1;
  type: ConventionalCommitType;
  scope: string;
  breaking: boolean;
  description: string;
  body: string;
  breakingDescription: string;
  footers: CommitMessageFooterInput[];
}

export interface GeneratedCommitMessage {
  schemaVersion: 1;
  message: string;
  validation: ConventionalCommitValidation;
  artifact: GitWorkflowArtifact;
}

export const gitCommandWorkflows = [
  "create-branch",
  "stage-and-commit",
  "update-from-remote",
  "publish-branch",
] as const;

export type GitCommandWorkflow = (typeof gitCommandWorkflows)[number];

export interface GitCommandBuilderRequest {
  schemaVersion: 1;
  workflow: GitCommandWorkflow;
  branch: string;
  startPoint: string;
  remote: string;
  baseBranch: string;
  message: string;
  pathspecs: string[];
}

export interface GeneratedGitCommands {
  schemaVersion: 1;
  workflow: GitCommandWorkflow;
  commands: string[];
  artifact: GitWorkflowArtifact;
}
