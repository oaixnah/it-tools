import { describe, expect, it } from "vitest";

import contract from "../../../config/deployment-regions.json";
import {
  createSupplyChainEvidence,
  createSupplyChainGateReport,
  summarizeCosignVerification,
  summarizeTrivyScan,
  validateSupplyChainPolicy,
} from "./supply-chain-evidence.mjs";
import type { SupplyChainRegionEvidence } from "./supply-chain-evidence.mjs";

const revision = "a".repeat(40);
const policy = contract.artifact.supplyChain;
const globalDigest = `sha256:${"1".repeat(64)}`;
const cnDigest = `sha256:${"2".repeat(64)}`;
const globalRepository = "registry.global.example/it-tools/app";
const cnRepository = "registry.cn.example/it-tools/app";
const workflowRunUrl = "https://github.com/example/it-tools/actions/runs/100";
const identity =
  "https://github.com/example/it-tools/.github/workflows/regional-supply-chain.yml@refs/heads/main";
const sbom = {
  format: "spdx-json",
  sha256: "b".repeat(64),
  sizeBytes: 2048,
  url: workflowRunUrl,
};

function regionEvidence(region: "global" | "cn"): SupplyChainRegionEvidence {
  const isGlobal = region === "global";
  return {
    schemaVersion: 1,
    revision,
    region,
    repository: isGlobal ? globalRepository : cnRepository,
    digest: isGlobal ? globalDigest : cnDigest,
    image: `${isGlobal ? globalRepository : cnRepository}@${isGlobal ? globalDigest : cnDigest}`,
    pushedAt: "2026-11-09T10:00:00Z",
    workflowRunUrl,
    sbom: { ...sbom },
    scan: {
      tool: "trivy",
      scannedAt: "2026-11-09T10:05:00Z",
      critical: 0,
      high: 0,
      medium: 2,
      low: 3,
      unknown: 0,
      url: workflowRunUrl,
    },
    signature: isGlobal
      ? {
          type: "cosign-keyless",
          issuer: "https://token.actions.githubusercontent.com",
          identity,
          keyFingerprint: null,
          verified: true,
          verifiedAt: "2026-11-09T10:10:00Z",
          url: workflowRunUrl,
        }
      : {
          type: "cosign-key",
          issuer: null,
          identity: null,
          keyFingerprint: "c".repeat(64),
          verified: true,
          verifiedAt: "2026-11-09T10:10:00Z",
          url: workflowRunUrl,
        },
  };
}

function validEvidence() {
  return { global: regionEvidence("global"), cn: regionEvidence("cn") };
}

function trivyReport() {
  return {
    SchemaVersion: 2,
    CreatedAt: "2026-11-09T10:05:00Z",
    Results: [
      {
        Vulnerabilities: [
          { Severity: "LOW" },
          { Severity: "MEDIUM" },
          { Severity: "LOW" },
        ],
      },
      { Vulnerabilities: [] },
    ],
  };
}

function cosignReport(digest: string) {
  return [{ critical: { image: { "docker-manifest-digest": digest } } }];
}

describe("supply-chain policy", () => {
  it("accepts the regional contract policy", () => {
    expect(validateSupplyChainPolicy(policy)).toMatchObject({
      sbomFormats: ["spdx-json"],
      scanTool: "trivy",
      blockingSeverities: ["CRITICAL", "HIGH"],
      signatures: {
        global: {
          type: "cosign-keyless",
          issuer: "https://token.actions.githubusercontent.com",
        },
        cn: { type: "cosign-key" },
      },
    });
  });

  it("rejects weak or cross-region signature policies", () => {
    expect(() =>
      validateSupplyChainPolicy({
        ...policy,
        blockingSeverities: ["HIGH"],
      }),
    ).toThrow(/CRITICAL and HIGH/);
    expect(() =>
      validateSupplyChainPolicy({
        ...policy,
        signatures: { ...policy.signatures, cn: { type: "cosign-keyless" } },
      }),
    ).toThrow(/region-local cosign key/);
    expect(() =>
      validateSupplyChainPolicy({
        ...policy,
        signatures: {
          ...policy.signatures,
          global: { type: "cosign-keyless", issuer: "http://insecure.example" },
        },
      }),
    ).toThrow(/HTTPS origin/);
  });
});

describe("supply-chain scan summaries", () => {
  it("counts Trivy severities and keeps the scan timestamp", () => {
    expect(summarizeTrivyScan(trivyReport())).toEqual({
      scannedAt: "2026-11-09T10:05:00Z",
      critical: 0,
      high: 0,
      medium: 1,
      low: 2,
      unknown: 0,
    });
  });

  it("rejects malformed Trivy reports and unknown severities", () => {
    expect(() => summarizeTrivyScan({ Results: [] })).toThrow(/CreatedAt/);
    expect(() =>
      summarizeTrivyScan({
        CreatedAt: "2026-11-09T10:05:00Z",
        Results: [{ Vulnerabilities: [{ Severity: "SEVERE" }] }],
      }),
    ).toThrow(/missing or unsupported/);
    expect(() =>
      summarizeTrivyScan({
        CreatedAt: "2026-11-09T10:05:00Z",
        Results: [{ Vulnerabilities: "bad" }],
      }),
    ).toThrow(/Vulnerabilities/);
  });

  it("requires cosign verification for the same digest", () => {
    expect(
      summarizeCosignVerification(cosignReport(globalDigest), globalDigest),
    ).toEqual({ signatureCount: 1 });
    expect(() =>
      summarizeCosignVerification(cosignReport(cnDigest), globalDigest),
    ).toThrow(/does not match the image digest/);
    expect(() => summarizeCosignVerification([], globalDigest)).toThrow(
      /at least one signature/,
    );
  });
});

describe("regional supply-chain evidence", () => {
  it("creates a sanitized evidence document from CI reports", () => {
    const evidence = createSupplyChainEvidence(
      {
        revision,
        region: "global",
        repository: globalRepository,
        digest: globalDigest,
        pushedAt: "2026-11-09T10:00:00Z",
        workflowRunUrl,
        sbom: { ...sbom },
        scan: { report: trivyReport(), url: workflowRunUrl },
        signature: {
          ...regionEvidence("global").signature,
          verification: cosignReport(globalDigest),
        },
      },
      policy,
    );
    expect(evidence).toMatchObject({
      schemaVersion: 1,
      revision,
      region: "global",
      image: `${globalRepository}@${globalDigest}`,
      scan: { critical: 0, high: 0, medium: 1, low: 2, unknown: 0 },
      signature: { type: "cosign-keyless", verified: true },
    });
    expect(JSON.stringify(evidence)).not.toContain("verification");
  });

  it("creates key-based evidence for the cn region", () => {
    const cn = regionEvidence("cn");
    const evidence = createSupplyChainEvidence(
      {
        revision,
        region: "cn",
        repository: cnRepository,
        digest: cnDigest,
        pushedAt: "2026-11-09T10:00:00Z",
        workflowRunUrl,
        sbom: { ...sbom },
        scan: { report: trivyReport(), url: workflowRunUrl },
        signature: {
          ...cn.signature,
          verification: cosignReport(cnDigest),
        },
      },
      policy,
    );
    expect(evidence.signature).toMatchObject({
      type: "cosign-key",
      issuer: null,
      identity: null,
      keyFingerprint: "c".repeat(64),
    });
  });

  it("rejects cosign verification for another digest", () => {
    const cn = regionEvidence("cn");
    expect(() =>
      createSupplyChainEvidence(
        {
          revision,
          region: "cn",
          repository: cnRepository,
          digest: cnDigest,
          pushedAt: "2026-11-09T10:00:00Z",
          workflowRunUrl,
          sbom: { ...sbom },
          scan: { report: trivyReport(), url: workflowRunUrl },
          signature: {
            ...cn.signature,
            verification: cosignReport(globalDigest),
          },
        },
        policy,
      ),
    ).toThrow(/does not match the image digest/);
  });

  it("accepts two isolated region-local digests", () => {
    const report = createSupplyChainGateReport(
      validEvidence(),
      policy,
      revision,
    );
    expect(report).toMatchObject({
      schemaVersion: 1,
      ok: true,
      decision: "eligible-for-registry-manual-approval",
      revision,
      manualApprovalRequired: true,
      crossRegionFallback: false,
      regions: {
        global: { digest: globalDigest, repository: globalRepository },
        cn: { digest: cnDigest, repository: cnRepository },
      },
    });
  });

  it("rejects mutable images and revision or region mismatches", () => {
    const mutable = validEvidence();
    mutable.global.image = `${globalRepository}:latest`;
    expect(() =>
      createSupplyChainGateReport(mutable, policy, revision),
    ).toThrow(/IMAGE_NOT_PINNED|immutable sha256 digest/);

    const wrongCommit = validEvidence();
    wrongCommit.cn.revision = "b".repeat(40);
    expect(() =>
      createSupplyChainGateReport(wrongCommit, policy, revision),
    ).toThrow(/does not match the candidate commit/);

    const wrongRegion = validEvidence();
    wrongRegion.global.region = "cn";
    expect(() =>
      createSupplyChainGateReport(wrongRegion, policy, revision),
    ).toThrow(/declares another region/);
  });

  it("rejects shared registries and blocking vulnerabilities", () => {
    const shared = validEvidence();
    shared.cn.repository = globalRepository;
    shared.cn.image = `${globalRepository}@${cnDigest}`;
    expect(() => createSupplyChainGateReport(shared, policy, revision)).toThrow(
      /different region-local registries/,
    );

    const critical = validEvidence();
    critical.global.scan.critical = 1;
    expect(() =>
      createSupplyChainGateReport(critical, policy, revision),
    ).toThrow(/blocking CRITICAL/);

    const high = validEvidence();
    high.cn.scan.high = 2;
    expect(() => createSupplyChainGateReport(high, policy, revision)).toThrow(
      /blocking HIGH/,
    );

    const negative = validEvidence();
    negative.global.scan.low = -1;
    expect(() =>
      createSupplyChainGateReport(negative, policy, revision),
    ).toThrow(/integer >= 0/);
  });

  it("rejects unverified, mismatched or cross-region signatures", () => {
    const unverified = validEvidence();
    Object.assign(unverified.global.signature, { verified: false });
    expect(() =>
      createSupplyChainGateReport(unverified, policy, revision),
    ).toThrow(/not verified/);

    const wrongIssuer = validEvidence();
    wrongIssuer.global.signature.issuer = "https://issuer.example";
    expect(() =>
      createSupplyChainGateReport(wrongIssuer, policy, revision),
    ).toThrow(/keyless issuer/);

    const wrongIdentity = validEvidence();
    wrongIdentity.global.signature.identity = "https://example.com/workflow";
    expect(() =>
      createSupplyChainGateReport(wrongIdentity, policy, revision),
    ).toThrow(/GitHub workflow identity/);

    const keylessCn = validEvidence();
    keylessCn.cn.signature = {
      type: "cosign-keyless",
      issuer: "https://token.actions.githubusercontent.com",
      identity,
      keyFingerprint: null,
      verified: true,
      verifiedAt: "2026-11-09T10:10:00Z",
      url: workflowRunUrl,
    };
    expect(() =>
      createSupplyChainGateReport(keylessCn, policy, revision),
    ).toThrow(/signature type/);

    const missingFingerprint = validEvidence();
    missingFingerprint.cn.signature.keyFingerprint = null;
    expect(() =>
      createSupplyChainGateReport(missingFingerprint, policy, revision),
    ).toThrow(/keyFingerprint/);
  });

  it("rejects malformed SBOM, scan and evidence URLs", () => {
    const badSbom = validEvidence();
    badSbom.global.sbom.format = "cyclonedx-json";
    expect(() =>
      createSupplyChainGateReport(badSbom, policy, revision),
    ).toThrow(/SBOM format/);

    const badHash = validEvidence();
    badHash.cn.sbom.sha256 = "short";
    expect(() =>
      createSupplyChainGateReport(badHash, policy, revision),
    ).toThrow(/SHA-256/);

    const insecureUrl = validEvidence();
    insecureUrl.global.scan.url = "http://insecure.example/scan";
    expect(() =>
      createSupplyChainGateReport(insecureUrl, policy, revision),
    ).toThrow(/HTTPS URL/);

    const wrongTool = validEvidence();
    Object.assign(wrongTool.cn.scan, { tool: "grype" });
    expect(() =>
      createSupplyChainGateReport(wrongTool, policy, revision),
    ).toThrow(/scan tool/);
  });

  it("rejects extra fields and malformed evidence containers", () => {
    const extra = validEvidence();
    Object.assign(extra.global, { token: "secret" });
    expect(() => createSupplyChainGateReport(extra, policy, revision)).toThrow(
      /unexpected or missing fields/,
    );

    expect(() =>
      createSupplyChainGateReport(
        { global: validEvidence().global } as never,
        policy,
        revision,
      ),
    ).toThrow(/unexpected or missing fields/);

    expect(() =>
      createSupplyChainGateReport(
        { global: validEvidence().global, cn: validEvidence().cn },
        policy,
        "short",
      ),
    ).toThrow(/full lowercase commit SHA/);
  });
});
