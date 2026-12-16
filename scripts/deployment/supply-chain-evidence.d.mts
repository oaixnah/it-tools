export interface SupplyChainPolicy {
  sbomFormats: string[];
  scanTool: "trivy";
  blockingSeverities: string[];
  signatures: {
    global: { type: "cosign-keyless"; issuer: string };
    cn: { type: "cosign-key" };
  };
}

export interface SupplyChainRegionEvidence {
  schemaVersion: 1;
  revision: string;
  region: "global" | "cn";
  repository: string;
  digest: string;
  image: string;
  pushedAt: string;
  workflowRunUrl: string;
  sbom: {
    format: string;
    sha256: string;
    sizeBytes: number;
    url: string;
  };
  scan: {
    tool: "trivy";
    scannedAt: string;
    critical: number;
    high: number;
    medium: number;
    low: number;
    unknown: number;
    url: string;
  };
  signature: {
    type: "cosign-keyless" | "cosign-key";
    issuer: string | null;
    identity: string | null;
    keyFingerprint: string | null;
    verified: true;
    verifiedAt: string;
    url: string;
  };
}

export interface SupplyChainEvidenceInput {
  revision: string;
  region: "global" | "cn";
  repository: string;
  digest: string;
  pushedAt: string;
  workflowRunUrl: string;
  sbom: SupplyChainRegionEvidence["sbom"];
  scan: { report: unknown; url: string };
  signature: {
    type: "cosign-keyless" | "cosign-key";
    issuer: string | null;
    identity: string | null;
    keyFingerprint: string | null;
    verified: true;
    verifiedAt: string;
    url: string;
    verification: unknown;
  };
}

export interface SupplyChainGateReport {
  schemaVersion: 1;
  ok: true;
  decision: "eligible-for-registry-manual-approval";
  revision: string;
  manualApprovalRequired: true;
  crossRegionFallback: false;
  policy: SupplyChainPolicy;
  regions: {
    global: Omit<SupplyChainRegionEvidence, "schemaVersion">;
    cn: Omit<SupplyChainRegionEvidence, "schemaVersion">;
  };
}

export function validateSupplyChainPolicy(
  rawPolicy: unknown,
): SupplyChainPolicy;

export function summarizeTrivyScan(rawScan: unknown): {
  scannedAt: string;
  critical: number;
  high: number;
  medium: number;
  low: number;
  unknown: number;
};

export function summarizeCosignVerification(
  rawVerification: unknown,
  expectedDigest: string,
): { signatureCount: number };

export function createSupplyChainEvidence(
  input: SupplyChainEvidenceInput,
  policy: unknown,
): SupplyChainRegionEvidence;

export function createSupplyChainGateReport(
  evidence: { global: unknown; cn: unknown },
  policy: unknown,
  expectedCommit: string,
): SupplyChainGateReport;
