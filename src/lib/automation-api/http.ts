import type { AuthServerConfig } from "@/lib/auth/config";

export async function readAutomationApiJsonBody(
  request: Request,
  maximumBytes: number,
) {
  const contentType = request.headers.get("content-type")?.split(";", 1)[0];
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (
    contentType !== "application/json" ||
    !Number.isSafeInteger(contentLength) ||
    contentLength < 0 ||
    contentLength > maximumBytes
  ) {
    return null;
  }
  const body = await request.text();
  if (new TextEncoder().encode(body).byteLength > maximumBytes) return null;
  try {
    return JSON.parse(body) as unknown;
  } catch {
    return null;
  }
}

export function hasTrustedAutomationApiOrigin(
  request: Request,
  config: AuthServerConfig,
) {
  const origin = request.headers.get("origin");
  if (origin !== new URL(config.baseUrl).origin) return false;
  const fetchSite = request.headers.get("sec-fetch-site");
  return !fetchSite || fetchSite === "same-origin";
}

export function readAutomationApiBearerToken(headers: Headers) {
  const authorization = headers.get("authorization") ?? "";
  return authorization.startsWith("Bearer ")
    ? authorization.slice("Bearer ".length)
    : null;
}
