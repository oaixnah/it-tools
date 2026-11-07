import { providerSessionToSnapshot } from "@/lib/auth/account-api";
import type { AuthServerConfig } from "@/lib/auth/config";
import { isActiveAccountSession } from "@/lib/pro/account-session";

export const accountLifecycleRequestMaximumBytes = 2 * 1_024;

export async function readAccountLifecycleJsonBody(request: Request) {
  const contentType = request.headers.get("content-type")?.split(";", 1)[0];
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (
    contentType !== "application/json" ||
    !Number.isSafeInteger(contentLength) ||
    contentLength < 0 ||
    contentLength > accountLifecycleRequestMaximumBytes
  ) {
    return null;
  }
  const body = await request.text();
  if (
    new TextEncoder().encode(body).byteLength >
    accountLifecycleRequestMaximumBytes
  ) {
    return null;
  }
  try {
    return JSON.parse(body) as unknown;
  } catch {
    return null;
  }
}

export function hasTrustedAccountLifecycleOrigin(
  request: Request,
  config: AuthServerConfig,
) {
  const origin = request.headers.get("origin");
  if (!origin || origin !== new URL(config.baseUrl).origin) return false;
  const fetchSite = request.headers.get("sec-fetch-site");
  return !fetchSite || fetchSite === "same-origin";
}

export async function readAccountLifecycleSession(
  auth: {
    api: {
      getSession(input: { headers: Headers }): Promise<unknown>;
    };
  },
  headers: Headers,
  now = Date.now(),
) {
  const session = providerSessionToSnapshot(
    await auth.api.getSession({ headers }),
  );
  return session && isActiveAccountSession(session, now) ? session : null;
}
