import { describe, expect, it } from "vitest";

import contract from "../../../config/deployment-regions.json";
import { createRegionalDeploymentPlan } from "./artifact-plan.mjs";

const revision = "a".repeat(40);
const globalDigest = `sha256:${"1".repeat(64)}`;
const cnDigest = `sha256:${"2".repeat(64)}`;
const previousGlobalDigest = `sha256:${"3".repeat(64)}`;
const previousCnDigest = `sha256:${"4".repeat(64)}`;

function input() {
  return {
    revision,
    global: {
      origin: "https://tools.example.com",
      image: `registry.global.example/it-tools/app@${globalDigest}`,
      previousImage: `registry.global.example/it-tools/app@${previousGlobalDigest}`,
    },
    cn: {
      origin: "https://tools.example.cn",
      image: `registry.cn.example/it-tools/app@${cnDigest}`,
      previousImage: `registry.cn.example/it-tools/app@${previousCnDigest}`,
    },
  };
}

describe("regional deployment artifact plan", () => {
  it("binds one revision to two isolated immutable regional images", () => {
    const plan = createRegionalDeploymentPlan(input(), contract);
    expect(plan).toMatchObject({
      schemaVersion: 1,
      revision,
      artifactStrategy: "regional-images-from-one-revision",
      crossRegionFallback: false,
      crossRegionDataSync: false,
      regions: {
        global: {
          origin: "https://tools.example.com",
          image: `registry.global.example/it-tools/app@${globalDigest}`,
          dataPlane: "singapore",
          environment: { IT_TOOLS_APP_REVISION: revision },
          rollback: { available: true },
        },
        cn: {
          origin: "https://tools.example.cn",
          image: `registry.cn.example/it-tools/app@${cnDigest}`,
          dataPlane: "mainland-china",
          environment: { IT_TOOLS_APP_REVISION: revision },
          rollback: { available: true },
        },
      },
    });
    const serialized = JSON.stringify(plan);
    expect(serialized).not.toContain("SECRET");
    expect(serialized).not.toContain("TOKEN");
  });

  it("requires an explicit first-deploy declaration without rollback images", () => {
    const first = input();
    delete first.global.previousImage;
    first.global.firstDeploy = true;
    delete first.cn.previousImage;
    first.cn.firstDeploy = true;
    const plan = createRegionalDeploymentPlan(first, contract);
    expect(plan.regions).toMatchObject({
      global: { firstDeploy: true, rollback: { available: false } },
      cn: { firstDeploy: true, rollback: { available: false } },
    });

    const invalid = input();
    delete invalid.cn.previousImage;
    expect(() => createRegionalDeploymentPlan(invalid, contract)).toThrow(
      /cn must provide one rollback image/,
    );
  });

  it("rejects mutable images and shared region infrastructure", () => {
    const mutable = input();
    mutable.global.image = "registry.global.example/it-tools/app:latest";
    expect(() => createRegionalDeploymentPlan(mutable, contract)).toThrow(
      /sha256 digest/,
    );

    const sharedRegistry = input();
    sharedRegistry.cn.image = `registry.global.example/it-tools/cn@${cnDigest}`;
    expect(() =>
      createRegionalDeploymentPlan(sharedRegistry, contract),
    ).toThrow(/different region-local registries/);

    const sharedOrigin = input();
    sharedOrigin.cn.origin = "https://tools.example.com";
    expect(() => createRegionalDeploymentPlan(sharedOrigin, contract)).toThrow(
      /different hostnames/,
    );
  });

  it("rejects mismatched revisions and no-op rollback targets", () => {
    const badRevision = input();
    badRevision.revision = "short";
    expect(() => createRegionalDeploymentPlan(badRevision, contract)).toThrow(
      /full lowercase/,
    );

    const noOp = input();
    noOp.global.previousImage = noOp.global.image;
    expect(() => createRegionalDeploymentPlan(noOp, contract)).toThrow(
      /rollback image must differ/,
    );
  });
});
