import { createBetterAuthAccountAdapter } from "@/lib/auth/adapters";
import { resolveAccountSessions } from "@/lib/auth/account-api";
import { getAuthRuntime } from "@/lib/auth/server";
import { privateJsonResponse } from "@/lib/server/response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const runtime = getAuthRuntime();
  if (!runtime)
    return privateJsonResponse({ ok: false, code: "UNAVAILABLE" }, 503);
  try {
    const response = await resolveAccountSessions({
      auth: createBetterAuthAccountAdapter(runtime.auth),
      headers: request.headers,
    });
    return privateJsonResponse(response, response.ok ? 200 : 401);
  } catch {
    return privateJsonResponse({ ok: false, code: "UNAVAILABLE" }, 503);
  }
}
