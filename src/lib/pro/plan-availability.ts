import {
  getAuthPublicAvailability,
  readAuthServerConfig,
} from "@/lib/auth/config";
import { getBillingPublicAvailability } from "@/lib/billing/config";

export type ProSalesStatus = "available" | "preview" | "region-unavailable";

export interface ProPlanAvailability {
  status: ProSalesStatus;
  deploymentRegion: "global" | "cn";
  accountAvailable: boolean;
  checkoutAvailable: boolean;
}

export function getProPlanAvailability(
  environment: NodeJS.ProcessEnv = process.env,
): ProPlanAvailability {
  const auth = getAuthPublicAvailability(environment);
  const billing = getBillingPublicAvailability(
    readAuthServerConfig(environment),
    environment,
  );
  const checkoutAvailable = auth.available && billing.checkout;

  return {
    status:
      auth.deploymentRegion === "cn"
        ? "region-unavailable"
        : checkoutAvailable
          ? "available"
          : "preview",
    deploymentRegion: auth.deploymentRegion,
    accountAvailable: auth.available,
    checkoutAvailable,
  };
}
