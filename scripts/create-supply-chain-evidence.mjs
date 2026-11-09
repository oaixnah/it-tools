import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { createSupplyChainEvidence } from "../src/lib/deployment/supply-chain-evidence.mjs";

/* oxlint-disable no-console -- this command reports sanitized supply-chain evidence */

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const argumentNames = new Set([
  "region",
  "repository",
  "digest",
  "revision",
  "pushed-at",
  "workflow-run-url",
  "sbom",
  "sbom-format",
  "sbom-url",
  "scan",
  "scan-url",
  "cosign",
  "signature-type",
  "signature-issuer",
  "signature-identity",
  "signature-key-fingerprint",
  "signature-verified-at",
  "signature-url",
  "output",
]);
const requiredArguments = [
  "region",
  "repository",
  "digest",
  "revision",
  "pushed-at",
  "workflow-run-url",
  "sbom",
  "scan",
  "cosign",
  "signature-type",
  "signature-verified-at",
];

function parseArguments(argv) {
  const values = new Map();
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === "--") continue;
    if (!argument.startsWith("--")) {
      throw new Error(`Unexpected positional argument: ${argument}`);
    }
    const name = argument.slice(2);
    if (!argumentNames.has(name)) {
      throw new Error(`Unknown argument: --${name}`);
    }
    if (values.has(name)) throw new Error(`Duplicate argument: --${name}`);
    const value = argv[index + 1];
    if (value === undefined || value.startsWith("--")) {
      throw new Error(`Missing value for --${name}`);
    }
    values.set(name, value);
    index += 1;
  }
  for (const required of requiredArguments) {
    if (!values.has(required)) throw new Error(`Missing --${required}`);
  }
  return values;
}

function outputPath(candidate, region) {
  const path = resolve(root, candidate || `.next/supply-chain/${region}.json`);
  const withinNext = relative(join(root, ".next"), path);
  if (
    isAbsolute(withinNext) ||
    withinNext === "" ||
    withinNext.startsWith("..")
  ) {
    throw new Error("--output must be a file beneath .next/");
  }
  return path;
}

async function readJson(path, label, maximumBytes) {
  const source = await readFile(resolve(root, path), "utf8");
  if (Buffer.byteLength(source) > maximumBytes) {
    throw new Error(`${label} exceeds ${maximumBytes / 1_024} KiB`);
  }
  try {
    return JSON.parse(source);
  } catch {
    throw new Error(`${label} is not valid JSON`);
  }
}

async function readSbom(path) {
  const source = await readFile(resolve(root, path));
  if (source.byteLength > 32 * 1_024 * 1_024) {
    throw new Error("SBOM exceeds 32 MiB");
  }
  return {
    sha256: createHash("sha256").update(source).digest("hex"),
    sizeBytes: source.byteLength,
  };
}

async function readPolicy() {
  const contract = JSON.parse(
    await readFile(join(root, "config/deployment-regions.json"), "utf8"),
  );
  return contract.artifact?.supplyChain;
}

async function main() {
  const values = parseArguments(process.argv.slice(2));
  const region = values.get("region");
  const workflowRunUrl = values.get("workflow-run-url");
  const signatureType = values.get("signature-type");
  const [sbomSummary, scan, cosign, policy] = await Promise.all([
    readSbom(values.get("sbom")),
    readJson(values.get("scan"), "Trivy report", 64 * 1_024 * 1_024),
    readJson(
      values.get("cosign"),
      "cosign verification report",
      1 * 1_024 * 1_024,
    ),
    readPolicy(),
  ]);
  const evidence = createSupplyChainEvidence(
    {
      revision: values.get("revision"),
      region,
      repository: values.get("repository"),
      digest: values.get("digest"),
      pushedAt: values.get("pushed-at"),
      workflowRunUrl,
      sbom: {
        format: values.get("sbom-format") || "spdx-json",
        sha256: sbomSummary.sha256,
        sizeBytes: sbomSummary.sizeBytes,
        url: values.get("sbom-url") || workflowRunUrl,
      },
      scan: {
        report: scan,
        url: values.get("scan-url") || workflowRunUrl,
      },
      signature: {
        type: signatureType,
        issuer:
          signatureType === "cosign-keyless"
            ? values.get("signature-issuer")
            : null,
        identity:
          signatureType === "cosign-keyless"
            ? values.get("signature-identity")
            : null,
        keyFingerprint:
          signatureType === "cosign-key"
            ? values.get("signature-key-fingerprint")
            : null,
        verified: true,
        verifiedAt: values.get("signature-verified-at"),
        url: values.get("signature-url") || workflowRunUrl,
        verification: cosign,
      },
    },
    policy,
  );
  const path = outputPath(values.get("output"), region);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, `${JSON.stringify(evidence, null, 2)}\n`, {
    flag: "wx",
  });
  console.log(
    `Supply-chain evidence: region=${evidence.region}; ` +
      `image=${evidence.image}; ` +
      `report=${relative(root, path)}`,
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
