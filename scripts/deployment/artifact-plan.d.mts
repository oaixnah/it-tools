export interface DeploymentPlanRegionInput {
  origin: string;
  image: string;
  previousImage?: string | null;
  firstDeploy?: boolean;
}

export interface RegionalDeploymentPlanInput {
  revision: string;
  global: DeploymentPlanRegionInput;
  cn: DeploymentPlanRegionInput;
}

export interface DeploymentRegionContract {
  schemaVersion: 1;
  runtime: {
    platform: "oci-node";
    nodeMajor: 24;
    port: 3000;
    healthPath: string;
    readinessPath: string;
  };
  artifact: {
    strategy: "regional-images-from-one-revision";
    immutableReferenceRequired: true;
    regionLocalRegistryRequired: true;
    revisionPattern: string;
    digestPattern: string;
  };
  featureFlags: string[];
  regions: Record<
    "global" | "cn",
    {
      mode: string;
      dataPlane: string;
      buildProfile: string;
      forcedDisabledFlags: string[];
    }
  >;
}

export interface RegionalDeploymentPlan {
  schemaVersion: 1;
  revision: string;
  artifactStrategy: string;
  crossRegionFallback: false;
  crossRegionDataSync: false;
  regions: Record<string, unknown>;
}

export function createRegionalDeploymentPlan(
  input: RegionalDeploymentPlanInput,
  contract: DeploymentRegionContract,
): RegionalDeploymentPlan;
