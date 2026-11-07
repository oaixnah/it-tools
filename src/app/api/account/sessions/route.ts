import { NextResponse } from "next/server";

import { createBetterAuthAccountAdapter } from "@/lib/auth/adapters";
import type { AccountSessionsApiResponse } from "@/lib/auth/account-api";
import { resolveAccountSessions } from "@/lib/auth/account-api";
import { getAuthRuntime } from "@/lib/auth/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function respond(body: AccountSessionsApiResponse, status: number) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store, max-age=0" },
  });
}

export async function GET(request: Request) {
  const runtime = getAuthRuntime();
  if (!runtime) return respond({ ok: false, code: "UNAVAILABLE" }, 503);
  try {
    const response = await resolveAccountSessions({
      auth: createBetterAuthAccountAdapter(runtime.auth),
      headers: request.headers,
    });
    return respond(response, response.ok ? 200 : 401);
  } catch {
    return respond({ ok: false, code: "UNAVAILABLE" }, 503);
  }
}
