import type {
  DeploymentRegionContract,
  RegionalDeploymentPlan,
} from "./artifact-plan.mjs";
import type { RegionalSmokeReport } from "./regional-smoke.mjs";

export interface RegionalPromotionEvidenceInput {
  plan: RegionalDeploymentPlan;
  globalSmoke: RegionalSmokeReport;
  cnSmoke: RegionalSmokeReport;
}

export interface RegionalPromotionEvidence {
  schemaVersion: 1;
  ok: true;
  decision: "eligible-for-regional-manual-approval";
  revision: string;
  evidenceMode: "staging";
  artifactStrategy: string;
  crossRegionFallback: false;
  crossRegionDataSync: false;
  manualApprovalRequired: true;
  regions: Record<string, unknown>;
}

export function createRegionalPromotionEvidence(
  input: RegionalPromotionEvidenceInput,
  contract: DeploymentRegionContract,
): RegionalPromotionEvidence;
