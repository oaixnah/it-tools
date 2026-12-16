import type { AuthServerConfig } from "@/lib/auth/config";
import { hasTrustedOrigin } from "@/lib/server/origin";
import { readBearerToken, readJsonBody } from "@/lib/server/request";

export function readAutomationApiJsonBody(
  request: Request,
  maximumBytes: number,
) {
  return readJsonBody(request, maximumBytes);
}

export function hasTrustedAutomationApiOrigin(
  request: Request,
  config: AuthServerConfig,
) {
  return hasTrustedOrigin(request, new URL(config.baseUrl).origin);
}

export function readAutomationApiBearerToken(headers: Headers) {
  return readBearerToken(headers);
}
