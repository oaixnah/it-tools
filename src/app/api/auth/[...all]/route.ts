import { toNextJsHandler } from "better-auth/next-js";

import {
  isPublicAuthRoute,
  withPrivateNoStore,
} from "@/lib/auth/public-routes";
import { getAuthRuntime } from "@/lib/auth/server";
import { jsonResponse } from "@/lib/server/response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function handle(request: Request) {
  const runtime = getAuthRuntime();
  if (!runtime) {
    return jsonResponse(
      { code: "AUTH_UNAVAILABLE", message: "Account service unavailable." },
      503,
      { "Cache-Control": "no-store" },
    );
  }
  if (!isPublicAuthRoute(request.method, new URL(request.url).pathname)) {
    return jsonResponse({ code: "AUTH_ROUTE_NOT_FOUND" }, 404, {
      "Cache-Control": "no-store",
    });
  }
  const handlers = toNextJsHandler(runtime.auth);
  const method = request.method === "GET" ? handlers.GET : handlers.POST;
  const response = await method(request);
  return withPrivateNoStore(response);
}

export const GET = handle;
export const POST = handle;
