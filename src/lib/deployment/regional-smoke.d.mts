export interface RegionalSmokeOptions {
  baseUrl: string;
  region: "global" | "cn";
  revision: string;
  readinessSecret: string;
  forbiddenOrigin?: string;
}

export interface RegionalSmokeReport {
  schemaVersion: 1;
  ok: true;
  region: "global" | "cn";
  revision: string;
  origin: string;
  serverCapabilities: "disabled";
  checkedPaths: string[];
  crossRegionReferenceFound: false;
}

export const regionalSmokeCheckedPaths: readonly string[];

export function verifyRegionalDeployment(
  options: RegionalSmokeOptions,
  fetcher?: typeof fetch,
): Promise<RegionalSmokeReport>;
