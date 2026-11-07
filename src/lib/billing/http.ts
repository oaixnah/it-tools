import { providerSessionToSnapshot } from "@/lib/auth/account-api";
import type { AuthServerConfig } from "@/lib/auth/config";
import { isActiveAccountSession } from "@/lib/pro/account-session";
import { billingRequestMaximumBytes } from "./service";

export async function readBillingJsonBody(request: Request) {
  const contentType = request.headers.get("content-type")?.split(";", 1)[0];
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (
    contentType !== "application/json" ||
    !Number.isSafeInteger(contentLength) ||
    contentLength < 0 ||
    contentLength > billingRequestMaximumBytes
  ) {
    return null;
  }
  const body = await request.text();
  if (new TextEncoder().encode(body).byteLength > billingRequestMaximumBytes) {
    return null;
  }
  try {
    return JSON.parse(body) as unknown;
  } catch {
    return null;
  }
}

export function hasTrustedBillingOrigin(
  request: Request,
  config: AuthServerConfig,
) {
  const origin = request.headers.get("origin");
  if (!origin || origin !== new URL(config.baseUrl).origin) return false;
  const fetchSite = request.headers.get("sec-fetch-site");
  return !fetchSite || fetchSite === "same-origin";
}

export async function readBillingAccountId(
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
  return session && isActiveAccountSession(session, now)
    ? session.accountId
    : null;
}
