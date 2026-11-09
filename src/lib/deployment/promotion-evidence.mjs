import { createRegionalDeploymentPlan } from "./artifact-plan.mjs";
import { regionalSmokeCheckedPaths } from "./regional-smoke.mjs";

function fail(message) {
  throw new Error(message);
}

function stable(value) {
  if (Array.isArray(value)) return value.map(stable);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((key) => [key, stable(value[key])]),
    );
  }
  return value;
}

function same(left, right) {
  return JSON.stringify(stable(left)) === JSON.stringify(stable(right));
}

function canonicalPlan(plan, contract) {
  if (
    plan?.schemaVersion !== 1 ||
    plan.crossRegionFallback !== false ||
    plan.crossRegionDataSync !== false ||
    !plan.regions?.global ||
    !plan.regions?.cn
  ) {
    fail("regional deployment plan is invalid");
  }
  const input = {
    revision: plan.revision,
    global: {
      origin: plan.regions.global.origin,
      image: plan.regions.global.image,
      previousImage: plan.regions.global.previousImage,
      firstDeploy: plan.regions.global.firstDeploy,
    },
    cn: {
      origin: plan.regions.cn.origin,
      image: plan.regions.cn.image,
      previousImage: plan.regions.cn.previousImage,
      firstDeploy: plan.regions.cn.firstDeploy,
    },
  };
  const canonical = createRegionalDeploymentPlan(input, contract);
  if (!same(plan, canonical)) fail("regional deployment plan was modified");
  return canonical;
}

function verifiedSmoke(report, region, plan) {
  if (
    report?.schemaVersion !== 1 ||
    report.ok !== true ||
    report.region !== region ||
    report.revision !== plan.revision ||
    report.origin !== plan.regions[region].origin ||
    report.evidenceMode !== "staging" ||
    report.serverCapabilities !== "disabled" ||
    report.crossRegionReferenceFound !== false ||
    !same(report.checkedPaths, regionalSmokeCheckedPaths)
  ) {
    fail(`${region} smoke report does not match the promotion plan`);
  }
  return {
    origin: report.origin,
    evidenceMode: "staging",
    checkedPaths: [...regionalSmokeCheckedPaths],
    serverCapabilities: "disabled",
    crossRegionReferenceFound: false,
  };
}

export function createRegionalPromotionEvidence(
  { plan: rawPlan, globalSmoke, cnSmoke },
  contract,
) {
  const plan = canonicalPlan(rawPlan, contract);
  const smoke = {
    global: verifiedSmoke(globalSmoke, "global", plan),
    cn: verifiedSmoke(cnSmoke, "cn", plan),
  };
  return {
    schemaVersion: 1,
    ok: true,
    decision: "eligible-for-regional-manual-approval",
    revision: plan.revision,
    evidenceMode: "staging",
    artifactStrategy: plan.artifactStrategy,
    crossRegionFallback: false,
    crossRegionDataSync: false,
    manualApprovalRequired: true,
    regions: {
      global: {
        image: plan.regions.global.image,
        previousImage: plan.regions.global.previousImage,
        firstDeploy: plan.regions.global.firstDeploy,
        smoke: smoke.global,
      },
      cn: {
        image: plan.regions.cn.image,
        previousImage: plan.regions.cn.previousImage,
        firstDeploy: plan.regions.cn.firstDeploy,
        smoke: smoke.cn,
      },
    },
  };
}
