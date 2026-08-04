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
