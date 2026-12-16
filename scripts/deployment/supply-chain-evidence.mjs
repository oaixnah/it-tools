import { deploymentRuntimeRegions } from "../../src/lib/deployment/runtime-contract.mjs";

const fullShaPattern = /^[0-9a-f]{40}$/u;
const digestPattern = /^sha256:[0-9a-f]{64}$/u;
const sha256Pattern = /^[0-9a-f]{64}$/u;
const repositoryPattern =
  /^[a-z0-9]+(?:[.-][a-z0-9]+)*(?::[0-9]+)?(?:\/[a-z0-9]+(?:[._-][a-z0-9]+)*)+$/u;
const timestampPattern =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?(?:Z|[+-]\d{2}:\d{2})$/u;
const githubWorkflowIdentityPattern =
  /^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/\.github\/workflows\/[A-Za-z0-9_.-]+@refs\/(?:heads|tags)\/.+$/u;
const severities = ["CRITICAL", "HIGH", "MEDIUM", "LOW", "UNKNOWN"];
const signatureFields = [
  "type",
  "issuer",
  "identity",
  "keyFingerprint",
  "verified",
  "verifiedAt",
  "url",
];

function fail(code, message) {
  throw new Error(`${code}: ${message}`);
}

function record(value, label, keys) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    fail("INVALID_EVIDENCE", `${label} must be an object`);
  }
  const actual = Object.keys(value).sort();
  const expected = [...keys].sort();
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    fail("INVALID_EVIDENCE", `${label} has unexpected or missing fields`);
  }
  return value;
}

function fullSha(value, label) {
  if (typeof value !== "string" || !fullShaPattern.test(value)) {
    fail("REVISION_MISMATCH", `${label} must be a full lowercase commit SHA`);
  }
  return value;
}

function digest(value, label) {
  if (typeof value !== "string" || !digestPattern.test(value)) {
    fail("IMAGE_NOT_PINNED", `${label} must be an immutable sha256 digest`);
  }
  return value;
}

function sha256(value, label) {
  if (typeof value !== "string" || !sha256Pattern.test(value)) {
    fail("INVALID_EVIDENCE", `${label} must be a lowercase SHA-256 hex digest`);
  }
  return value;
}

function integer(value, label, minimum = 0) {
  if (!Number.isInteger(value) || value < minimum) {
    fail("INVALID_EVIDENCE", `${label} must be an integer >= ${minimum}`);
  }
  return value;
}

function timestamp(value, label) {
  if (
    typeof value !== "string" ||
    !timestampPattern.test(value) ||
    !Number.isFinite(Date.parse(value))
  ) {
    fail("INVALID_EVIDENCE", `${label} must be an ISO timestamp with timezone`);
  }
  return value;
}

function evidenceUrl(value, label) {
  try {
    const parsed = new URL(value);
    if (
      parsed.protocol !== "https:" ||
      parsed.username ||
      parsed.password ||
      parsed.search ||
      parsed.hash
    ) {
      throw new Error("invalid evidence URL");
    }
    return parsed.toString();
  } catch {
    fail(
      "INVALID_EVIDENCE",
      `${label} must be a credential-free HTTPS URL without query or fragment`,
    );
  }
}

function httpsOrigin(value, label) {
  try {
    const parsed = new URL(value);
    if (
      parsed.protocol !== "https:" ||
      parsed.username ||
      parsed.password ||
      parsed.pathname !== "/" ||
      parsed.search ||
      parsed.hash
    ) {
      throw new Error("invalid origin");
    }
    return parsed.origin;
  } catch {
    fail("INVALID_EVIDENCE", `${label} must be a canonical HTTPS origin`);
  }
}

function repository(value, label) {
  if (typeof value !== "string" || !repositoryPattern.test(value)) {
    fail(
      "INVALID_EVIDENCE",
      `${label} must be a lowercase registry/repository reference`,
    );
  }
  return value;
}

function regionName(value) {
  if (!deploymentRuntimeRegions.includes(value)) {
    fail("INVALID_EVIDENCE", "region must be global or cn");
  }
  return value;
}

export function validateSupplyChainPolicy(rawPolicy) {
  const policy = record(rawPolicy, "supplyChain", [
    "sbomFormats",
    "scanTool",
    "blockingSeverities",
    "signatures",
  ]);
  if (
    !Array.isArray(policy.sbomFormats) ||
    policy.sbomFormats.length === 0 ||
    new Set(policy.sbomFormats).size !== policy.sbomFormats.length ||
    !policy.sbomFormats.every((format) => format === "spdx-json")
  ) {
    fail(
      "INVALID_POLICY",
      "supplyChain.sbomFormats must contain only spdx-json",
    );
  }
  if (policy.scanTool !== "trivy") {
    fail("INVALID_POLICY", "supplyChain.scanTool must be trivy");
  }
  if (
    !Array.isArray(policy.blockingSeverities) ||
    !policy.blockingSeverities.includes("CRITICAL") ||
    !policy.blockingSeverities.includes("HIGH") ||
    new Set(policy.blockingSeverities).size !==
      policy.blockingSeverities.length ||
    !policy.blockingSeverities.every((severity) =>
      severities.includes(severity),
    )
  ) {
    fail(
      "INVALID_POLICY",
      "supplyChain.blockingSeverities must include CRITICAL and HIGH",
    );
  }
  const signatures = record(
    policy.signatures,
    "supplyChain.signatures",
    deploymentRuntimeRegions,
  );
  const global = record(signatures.global, "supplyChain.signatures.global", [
    "type",
    "issuer",
  ]);
  if (global.type !== "cosign-keyless") {
    fail(
      "INVALID_POLICY",
      "global supply-chain signatures must use cosign-keyless",
    );
  }
  const globalIssuer = httpsOrigin(
    global.issuer,
    "supplyChain.signatures.global.issuer",
  );
  const cn = record(signatures.cn, "supplyChain.signatures.cn", ["type"]);
  if (cn.type !== "cosign-key") {
    fail(
      "INVALID_POLICY",
      "cn supply-chain signatures must use a region-local cosign key",
    );
  }
  return {
    sbomFormats: [...policy.sbomFormats],
    scanTool: policy.scanTool,
    blockingSeverities: [...policy.blockingSeverities],
    signatures: {
      global: { type: "cosign-keyless", issuer: globalIssuer },
      cn: { type: "cosign-key" },
    },
  };
}

export function summarizeTrivyScan(rawScan) {
  if (!rawScan || typeof rawScan !== "object" || Array.isArray(rawScan)) {
    fail("INVALID_EVIDENCE", "Trivy report must be an object");
  }
  const scannedAt = timestamp(rawScan.CreatedAt, "Trivy report CreatedAt");
  if (!Array.isArray(rawScan.Results)) {
    fail("INVALID_EVIDENCE", "Trivy report Results must be an array");
  }
  const counts = Object.fromEntries(
    severities.map((severity) => [severity.toLowerCase(), 0]),
  );
  for (const result of rawScan.Results) {
    if (!result || typeof result !== "object" || Array.isArray(result)) {
      fail("INVALID_EVIDENCE", "Trivy result entries must be objects");
    }
    if (result.Vulnerabilities === undefined) continue;
    if (!Array.isArray(result.Vulnerabilities)) {
      fail("INVALID_EVIDENCE", "Trivy Vulnerabilities must be an array");
    }
    for (const vulnerability of result.Vulnerabilities) {
      if (
        !vulnerability ||
        typeof vulnerability !== "object" ||
        Array.isArray(vulnerability)
      ) {
        fail("INVALID_EVIDENCE", "Trivy vulnerability entries must be objects");
      }
      const severity = vulnerability.Severity;
      if (!severities.includes(severity)) {
        fail(
          "INVALID_EVIDENCE",
          "Trivy vulnerability Severity is missing or unsupported",
        );
      }
      counts[severity.toLowerCase()] += 1;
    }
  }
  return { scannedAt, ...counts };
}

export function summarizeCosignVerification(rawVerification, expectedDigest) {
  const expected = digest(expectedDigest, "expected digest");
  if (!Array.isArray(rawVerification) || rawVerification.length === 0) {
    fail(
      "SIGNATURE_FAILED",
      "cosign verification must return at least one signature",
    );
  }
  for (const item of rawVerification) {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      fail("SIGNATURE_FAILED", "cosign verification entries must be objects");
    }
    const verifiedDigest = item.critical?.image?.["docker-manifest-digest"];
    if (verifiedDigest !== expected) {
      fail(
        "SIGNATURE_FAILED",
        "cosign verification does not match the image digest",
      );
    }
  }
  return { signatureCount: rawVerification.length };
}

function normalizedSignature(
  rawSignature,
  region,
  policy,
  imageDigest,
  includeVerification = false,
) {
  const signature = record(rawSignature, `signature.${region}`, [
    ...signatureFields,
    ...(includeVerification ? ["verification"] : []),
  ]);
  const expected = policy.signatures[region];
  if (signature.type !== expected.type) {
    fail(
      "SIGNATURE_FAILED",
      `${region} signature type does not match the supply-chain policy`,
    );
  }
  if (signature.verified !== true) {
    fail("SIGNATURE_FAILED", `${region} image signature was not verified`);
  }
  const verifiedAt = timestamp(
    signature.verifiedAt,
    `signature.${region}.verifiedAt`,
  );
  const url = evidenceUrl(signature.url, `signature.${region}.url`);
  if (includeVerification) {
    summarizeCosignVerification(signature.verification, imageDigest);
  }

  if (expected.type === "cosign-keyless") {
    const issuer = httpsOrigin(signature.issuer, `signature.${region}.issuer`);
    if (issuer !== expected.issuer) {
      fail(
        "SIGNATURE_FAILED",
        `${region} keyless issuer does not match the supply-chain policy`,
      );
    }
    if (
      typeof signature.identity !== "string" ||
      !githubWorkflowIdentityPattern.test(signature.identity)
    ) {
      fail(
        "SIGNATURE_FAILED",
        `${region} keyless identity must be a GitHub workflow identity`,
      );
    }
    if (signature.keyFingerprint !== null) {
      fail(
        "INVALID_EVIDENCE",
        `${region} keyless evidence must not declare a key fingerprint`,
      );
    }
    return {
      type: "cosign-keyless",
      issuer,
      identity: signature.identity,
      keyFingerprint: null,
      verified: true,
      verifiedAt,
      url,
    };
  }

  if (signature.issuer !== null || signature.identity !== null) {
    fail(
      "INVALID_EVIDENCE",
      `${region} key-based evidence must not declare an OIDC issuer or identity`,
    );
  }
  const keyFingerprint = sha256(
    signature.keyFingerprint,
    `signature.${region}.keyFingerprint`,
  );
  return {
    type: "cosign-key",
    issuer: null,
    identity: null,
    keyFingerprint,
    verified: true,
    verifiedAt,
    url,
  };
}

function normalizedRegionEvidence(rawEvidence, region, expectedCommit, policy) {
  const evidence = record(rawEvidence, `regions.${region}`, [
    "schemaVersion",
    "revision",
    "region",
    "repository",
    "digest",
    "image",
    "pushedAt",
    "workflowRunUrl",
    "sbom",
    "scan",
    "signature",
  ]);
  if (evidence.schemaVersion !== 1) {
    fail("INVALID_EVIDENCE", "schemaVersion must be 1");
  }
  const revision = fullSha(evidence.revision, `regions.${region}.revision`);
  if (revision !== expectedCommit) {
    fail(
      "REVISION_MISMATCH",
      `${region} evidence does not match the candidate commit`,
    );
  }
  if (evidence.region !== region) {
    fail("INVALID_EVIDENCE", `${region} evidence declares another region`);
  }
  const imageRepository = repository(
    evidence.repository,
    `regions.${region}.repository`,
  );
  const imageDigest = digest(evidence.digest, `regions.${region}.digest`);
  const image = `${imageRepository}@${imageDigest}`;
  if (evidence.image !== image) {
    fail(
      "IMAGE_NOT_PINNED",
      `${region} image must be the repository pinned by its digest`,
    );
  }
  const pushedAt = timestamp(evidence.pushedAt, `regions.${region}.pushedAt`);
  const workflowRunUrl = evidenceUrl(
    evidence.workflowRunUrl,
    `regions.${region}.workflowRunUrl`,
  );

  const sbom = record(evidence.sbom, `regions.${region}.sbom`, [
    "format",
    "sha256",
    "sizeBytes",
    "url",
  ]);
  if (!policy.sbomFormats.includes(sbom.format)) {
    fail(
      "INVALID_EVIDENCE",
      `${region} SBOM format is not allowed by the supply-chain policy`,
    );
  }
  const sbomHash = sha256(sbom.sha256, `regions.${region}.sbom.sha256`);
  const sbomBytes = integer(
    sbom.sizeBytes,
    `regions.${region}.sbom.sizeBytes`,
    1,
  );
  const sbomUrl = evidenceUrl(sbom.url, `regions.${region}.sbom.url`);

  const scan = record(evidence.scan, `regions.${region}.scan`, [
    "tool",
    "scannedAt",
    "critical",
    "high",
    "medium",
    "low",
    "unknown",
    "url",
  ]);
  if (scan.tool !== policy.scanTool) {
    fail(
      "INVALID_EVIDENCE",
      `${region} scan tool is not allowed by the supply-chain policy`,
    );
  }
  const scannedAt = timestamp(
    scan.scannedAt,
    `regions.${region}.scan.scannedAt`,
  );
  const scanCounts = {
    critical: integer(scan.critical, `regions.${region}.scan.critical`),
    high: integer(scan.high, `regions.${region}.scan.high`),
    medium: integer(scan.medium, `regions.${region}.scan.medium`),
    low: integer(scan.low, `regions.${region}.scan.low`),
    unknown: integer(scan.unknown, `regions.${region}.scan.unknown`),
  };
  for (const severity of policy.blockingSeverities) {
    if (scanCounts[severity.toLowerCase()] !== 0) {
      fail(
        "SCAN_POLICY_FAILED",
        `${region} scan has blocking ${severity} vulnerabilities`,
      );
    }
  }
  const scanUrl = evidenceUrl(scan.url, `regions.${region}.scan.url`);

  const signature = normalizedSignature(
    evidence.signature,
    region,
    policy,
    imageDigest,
  );

  return {
    revision,
    region,
    repository: imageRepository,
    digest: imageDigest,
    image,
    pushedAt,
    workflowRunUrl,
    sbom: {
      format: sbom.format,
      sha256: sbomHash,
      sizeBytes: sbomBytes,
      url: sbomUrl,
    },
    scan: {
      tool: scan.tool,
      scannedAt,
      ...scanCounts,
      url: scanUrl,
    },
    signature,
  };
}

export function createSupplyChainGateReport(
  rawEvidence,
  rawPolicy,
  expectedCommit,
) {
  const policy = validateSupplyChainPolicy(rawPolicy);
  const commit = fullSha(expectedCommit, "expected commit");
  const evidence = record(rawEvidence, "evidence", deploymentRuntimeRegions);
  const globalEvidence = normalizedRegionEvidence(
    evidence.global,
    "global",
    commit,
    policy,
  );
  const cnEvidence = normalizedRegionEvidence(
    evidence.cn,
    "cn",
    commit,
    policy,
  );
  const globalRegistry = globalEvidence.repository.split("/")[0];
  const cnRegistry = cnEvidence.repository.split("/")[0];
  if (globalRegistry === cnRegistry) {
    fail(
      "REGION_ISOLATION_FAILED",
      "global and cn images must use different region-local registries",
    );
  }
  return {
    schemaVersion: 1,
    ok: true,
    decision: "eligible-for-registry-manual-approval",
    revision: commit,
    manualApprovalRequired: true,
    crossRegionFallback: false,
    policy,
    regions: { global: globalEvidence, cn: cnEvidence },
  };
}

export function createSupplyChainEvidence(rawInput, rawPolicy) {
  const policy = validateSupplyChainPolicy(rawPolicy);
  const input = record(rawInput, "input", [
    "revision",
    "region",
    "repository",
    "digest",
    "pushedAt",
    "workflowRunUrl",
    "sbom",
    "scan",
    "signature",
  ]);
  const region = regionName(input.region);
  const revision = fullSha(input.revision, "revision");
  const scan = record(input.scan, "scan", ["report", "url"]);
  const signature = normalizedSignature(
    input.signature,
    region,
    policy,
    input.digest,
    true,
  );
  const evidence = {
    schemaVersion: 1,
    revision,
    region,
    repository: input.repository,
    digest: input.digest,
    image: `${input.repository}@${input.digest}`,
    pushedAt: input.pushedAt,
    workflowRunUrl: input.workflowRunUrl,
    sbom: input.sbom,
    scan: {
      tool: policy.scanTool,
      ...summarizeTrivyScan(scan.report),
      url: scan.url,
    },
    signature,
  };
  normalizedRegionEvidence(evidence, region, revision, policy);
  return evidence;
}
