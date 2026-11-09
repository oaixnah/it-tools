import { describe, expect, it } from "vitest";

import contract from "../../../config/deployment-regions.json";
import { createRegionalDeploymentPlan } from "./artifact-plan.mjs";
import { createRegionalPromotionEvidence } from "./promotion-evidence.mjs";
import { regionalSmokeCheckedPaths } from "./regional-smoke.mjs";

const revision = "a".repeat(40);

function plan() {
  return createRegionalDeploymentPlan(
    {
      revision,
      global: {
        origin: "https://tools.example.com",
        image: `registry.global.example/it-tools/app@sha256:${"1".repeat(64)}`,
        previousImage: `registry.global.example/it-tools/app@sha256:${"2".repeat(64)}`,
      },
      cn: {
        origin: "https://tools.example.cn",
        image: `registry.cn.example/it-tools/app@sha256:${"3".repeat(64)}`,
        previousImage: `registry.cn.example/it-tools/app@sha256:${"4".repeat(64)}`,
      },
    },
    contract,
  );
}

function smoke(region: "global" | "cn") {
  return {
    schemaVersion: 1 as const,
    ok: true as const,
    region,
    revision,
    origin:
      region === "global"
        ? "https://tools.example.com"
        : "https://tools.example.cn",
    evidenceMode: "staging" as const,
    serverCapabilities: "disabled" as const,
    checkedPaths: [...regionalSmokeCheckedPaths],
    crossRegionReferenceFound: false as const,
  };
}

describe("regional promotion evidence", () => {
  it("binds one canonical plan to both regional smoke reports", () => {
    const evidence = createRegionalPromotionEvidence(
      {
        plan: plan(),
        globalSmoke: smoke("global"),
        cnSmoke: smoke("cn"),
      },
      contract,
    );
    expect(evidence).toMatchObject({
      ok: true,
      decision: "eligible-for-regional-manual-approval",
      revision,
      evidenceMode: "staging",
      crossRegionFallback: false,
      crossRegionDataSync: false,
      manualApprovalRequired: true,
      regions: {
        global: {
          smoke: { origin: "https://tools.example.com" },
        },
        cn: { smoke: { origin: "https://tools.example.cn" } },
      },
    });
    expect(JSON.stringify(evidence)).not.toContain("readinessSecret");
  });

  it("rejects a smoke report from another origin or revision", () => {
    const wrongOrigin = smoke("global");
    wrongOrigin.origin = "https://global.ci.invalid";
    expect(() =>
      createRegionalPromotionEvidence(
        {
          plan: plan(),
          globalSmoke: wrongOrigin,
          cnSmoke: smoke("cn"),
        },
        contract,
      ),
    ).toThrow(/global smoke report does not match/);

    const wrongRevision = smoke("cn");
    wrongRevision.revision = "b".repeat(40);
    expect(() =>
      createRegionalPromotionEvidence(
        {
          plan: plan(),
          globalSmoke: smoke("global"),
          cnSmoke: wrongRevision,
        },
        contract,
      ),
    ).toThrow(/cn smoke report does not match/);
  });

  it("rejects ci-local smoke evidence", () => {
    const local = { ...smoke("global"), evidenceMode: "ci-local" as const };
    expect(() =>
      createRegionalPromotionEvidence(
        {
          plan: plan(),
          globalSmoke: local,
          cnSmoke: smoke("cn"),
        },
        contract,
      ),
    ).toThrow(/global smoke report does not match/);
  });

  it("rejects incomplete smoke coverage", () => {
    const incomplete = smoke("cn");
    incomplete.checkedPaths = incomplete.checkedPaths.slice(0, -1);
    expect(() =>
      createRegionalPromotionEvidence(
        {
          plan: plan(),
          globalSmoke: smoke("global"),
          cnSmoke: incomplete,
        },
        contract,
      ),
    ).toThrow(/cn smoke report does not match/);
  });

  it("rejects a modified or cross-region deployment plan", () => {
    const modified = structuredClone(plan());
    modified.crossRegionFallback = true as false;
    expect(() =>
      createRegionalPromotionEvidence(
        {
          plan: modified,
          globalSmoke: smoke("global"),
          cnSmoke: smoke("cn"),
        },
        contract,
      ),
    ).toThrow(/deployment plan is invalid/);

    const extraGate = structuredClone(plan());
    extraGate.regions.global.rolloutGates.push("unreviewed-gate");
    expect(() =>
      createRegionalPromotionEvidence(
        {
          plan: extraGate,
          globalSmoke: smoke("global"),
          cnSmoke: smoke("cn"),
        },
        contract,
      ),
    ).toThrow(/deployment plan was modified/);
  });
});
