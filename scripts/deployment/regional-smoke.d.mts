import type { RegionalDeploymentPlan } from "./artifact-plan.mjs";

export interface RegionalSmokeOptions {
  baseUrl: string;
  region: "global" | "cn";
  revision: string;
  readinessSecret: string;
  forbiddenOrigin?: string;
  plan?: RegionalDeploymentPlan;
}

export interface RegionalSmokeReport {
  schemaVersion: 1;
  ok: true;
  region: "global" | "cn";
  revision: string;
  origin: string;
  evidenceMode: "staging" | "ci-local";
  serverCapabilities: "disabled";
  checkedPaths: string[];
  crossRegionReferenceFound: false;
}

export const regionalSmokeCheckedPaths: readonly string[];

export function verifyRegionalDeployment(
  options: RegionalSmokeOptions,
  fetcher?: typeof fetch,
): Promise<RegionalSmokeReport>;
