function fail(message) {
  throw new Error(message);
}

function canonicalOrigin(value, label) {
  try {
    const url = new URL(value);
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.pathname !== "/" ||
      url.search ||
      url.hash
    ) {
      fail(`${label} must be a canonical HTTPS origin`);
    }
    return url.origin;
  } catch (error) {
    if (error instanceof Error && error.message.includes("canonical HTTPS")) {
      throw error;
    }
    return fail(`${label} must be a canonical HTTPS origin`);
  }
}

function pinnedImage(value, digestPattern, label) {
  const match = value.match(
    /^([a-z0-9.-]+(?::[0-9]+)?)\/([a-z0-9._/-]+)@(sha256:[0-9a-f]{64})$/,
  );
  if (!match || !new RegExp(digestPattern).test(match[3])) {
    fail(`${label} must use an explicit registry and sha256 digest`);
  }
  return { reference: value, registry: match[1], digest: match[3] };
}

function validateContract(contract) {
  if (
    contract?.schemaVersion !== 1 ||
    contract.runtime?.platform !== "oci-node" ||
    contract.runtime?.nodeMajor !== 24 ||
    contract.runtime?.port !== 3000 ||
    contract.runtime?.healthPath !== "/api/health" ||
    contract.runtime?.readinessPath !== "/api/internal/deployment-readiness" ||
    contract.artifact?.strategy !== "regional-images-from-one-revision" ||
    contract.artifact?.immutableReferenceRequired !== true ||
    contract.artifact?.regionLocalRegistryRequired !== true ||
    !Array.isArray(contract.featureFlags) ||
    contract.featureFlags.length === 0
  ) {
    fail("deployment region contract is invalid");
  }
  const global = contract.regions?.global;
  const cn = contract.regions?.cn;
  if (
    global?.mode !== "services-gated" ||
    global.dataPlane !== "singapore" ||
    global.buildProfile !== "global" ||
    !Array.isArray(global.forcedDisabledFlags) ||
    global.forcedDisabledFlags.length !== 0 ||
    cn?.mode !== "local-only" ||
    cn.dataPlane !== "mainland-china" ||
    cn.buildProfile !== "cn" ||
    !Array.isArray(cn.forcedDisabledFlags) ||
    !contract.featureFlags.every((name) =>
      cn.forcedDisabledFlags.includes(name),
    )
  ) {
    fail("deployment region policy is invalid");
  }
  return contract;
}

function regionPlan({
  region,
  origin,
  image,
  previousImage,
  firstDeploy,
  revision,
  contract,
}) {
  const policy = contract.regions[region];
  if (Boolean(previousImage) === Boolean(firstDeploy)) {
    fail(
      `${region} must provide one rollback image or explicitly declare first deploy`,
    );
  }
  const current = pinnedImage(
    image,
    contract.artifact.digestPattern,
    `${region} image`,
  );
  const previous = previousImage
    ? pinnedImage(
        previousImage,
        contract.artifact.digestPattern,
        `${region} previous image`,
      )
    : null;
  if (previous?.reference === current.reference) {
    fail(`${region} rollback image must differ from the candidate image`);
  }
  const featureFlags = Object.fromEntries(
    contract.featureFlags.map((name) => [name, false]),
  );
  return {
    region,
    origin: canonicalOrigin(origin, `${region} origin`),
    image: current.reference,
    previousImage: previous?.reference ?? null,
    firstDeploy: Boolean(firstDeploy),
    buildProfile: policy.buildProfile,
    dataPlane: policy.dataPlane,
    runtime: {
      platform: contract.runtime.platform,
      nodeMajor: contract.runtime.nodeMajor,
      port: contract.runtime.port,
    },
    environment: {
      IT_TOOLS_DEPLOYMENT_REGION: region,
      IT_TOOLS_PUBLIC_ORIGIN: canonicalOrigin(origin, `${region} origin`),
      IT_TOOLS_APP_REVISION: revision,
      featureFlags,
    },
    probes: {
      liveness: {
        path: contract.runtime.healthPath,
        authorization: "none",
        expectedStatus: 200,
      },
      readiness: {
        path: contract.runtime.readinessPath,
        authorization: "regional-bearer",
        expectedStatus: 200,
      },
    },
    rolloutGates: [
      "image-digest-pinned",
      "runtime-health-matches-region-and-revision",
      "protected-readiness-has-no-error-capability",
      "regional-manual-approval",
    ],
    rollback: {
      available: previous !== null,
      image: previous?.reference ?? null,
      triggers: [
        "runtime-health-failed",
        "protected-readiness-failed",
        "regional-smoke-test-failed",
      ],
    },
  };
}

export function createRegionalDeploymentPlan(input, rawContract) {
  const contract = validateContract(rawContract);
  if (!new RegExp(contract.artifact.revisionPattern).test(input.revision)) {
    fail("revision must be a full lowercase 40-character commit SHA");
  }
  const global = regionPlan({
    region: "global",
    origin: input.global.origin,
    image: input.global.image,
    previousImage: input.global.previousImage,
    firstDeploy: input.global.firstDeploy,
    revision: input.revision,
    contract,
  });
  const cn = regionPlan({
    region: "cn",
    origin: input.cn.origin,
    image: input.cn.image,
    previousImage: input.cn.previousImage,
    firstDeploy: input.cn.firstDeploy,
    revision: input.revision,
    contract,
  });
  if (new URL(global.origin).hostname === new URL(cn.origin).hostname) {
    fail("global and cn origins must use different hostnames");
  }
  const globalImage = pinnedImage(
    global.image,
    contract.artifact.digestPattern,
    "global image",
  );
  const cnImage = pinnedImage(
    cn.image,
    contract.artifact.digestPattern,
    "cn image",
  );
  if (globalImage.registry === cnImage.registry) {
    fail("global and cn images must use different region-local registries");
  }
  return {
    schemaVersion: 1,
    revision: input.revision,
    artifactStrategy: contract.artifact.strategy,
    crossRegionFallback: false,
    crossRegionDataSync: false,
    regions: { global, cn },
  };
}
