export interface ExternalReleaseGateReport {
  schemaVersion: 1;
  ok: true;
  decision: "eligible-for-final-manual-go-no-go";
  candidate: { commit: string; branch: string; prUrl: string };
  remote: {
    quality: string;
    regionalContainers: { global: string; cn: string };
    fullBrowserRuns: Array<{
      runUrl: string;
      commit: string;
      applicationCommit: string;
      trigger: "push" | "schedule" | "workflow_dispatch";
      unchangedApplicationEvidenceUrl: string | null;
    }>;
    fullBrowserSequence: string;
    branchProtection: { main: string; "codex/dev": string };
  };
  regionalPromotion: "eligible-for-regional-manual-approval";
  manualEvidence: { keyboard: string; voiceOver: string; privacy: string };
  usability: {
    participants: { total: number; zh: number; en: number; excluded: number };
    attempts: number;
    independent: number;
    independentCompletionRate: number;
    evidenceUrl: string;
  };
  manualApprovalRequired: true;
}

export function createExternalReleaseGateReport(
  rawEvidence: unknown,
  regionalPromotion: unknown,
  expectedCommit: string,
): ExternalReleaseGateReport;

export function createExternalEvidenceTemplate(
  candidateReport: unknown,
  expectedCommit: string,
): unknown;

export interface ExternalEvidenceStatusReport {
  schemaVersion: 1;
  ok: boolean;
  decision: "not-ready" | "ready-for-strict-verification";
  candidateCommit: string;
  gates: Record<
    "candidate" | "remote" | "regionalPromotion" | "manual" | "usability",
    {
      status: "ready" | "not-ready" | "blocked";
      issue: { code: string; message: string } | null;
    }
  >;
  strictVerificationRequired: true;
  manualApprovalRequired: true;
}

export function createExternalEvidenceStatusReport(
  rawEvidence: unknown,
  regionalPromotion: unknown,
  expectedCommit: string,
): ExternalEvidenceStatusReport;
