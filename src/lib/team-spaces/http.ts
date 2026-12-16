import type { AuthServerConfig } from "@/lib/auth/config";
import { hasTrustedOrigin } from "@/lib/server/origin";
import { readJsonBody } from "@/lib/server/request";

export function readTeamSpacesJsonBody(request: Request, maximumBytes: number) {
  return readJsonBody(request, maximumBytes);
}

export function hasTrustedTeamSpacesOrigin(
  request: Request,
  config: AuthServerConfig,
) {
  return hasTrustedOrigin(request, new URL(config.baseUrl).origin);
}
