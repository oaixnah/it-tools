import { evaluateDeploymentRuntime } from "@/lib/deployment/runtime-contract.mjs";
import { emptyResponse, jsonResponse } from "@/lib/server/response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function headers() {
  return {
    "Cache-Control": "no-store, max-age=0",
    "X-Robots-Tag": "noindex, nofollow",
  };
}

export async function GET() {
  const report = evaluateDeploymentRuntime();
  if (!report.ok || !report.region || !report.revision) {
    return jsonResponse(
      {
        schemaVersion: 1,
        ok: false,
        service: "it-tools",
        error: "DEPLOYMENT_IDENTITY_INVALID",
      },
      503,
      headers(),
    );
  }
  return jsonResponse(
    {
      schemaVersion: 1,
      ok: true,
      service: "it-tools",
      region: report.region,
      revision: report.revision,
    },
    200,
    headers(),
  );
}

export async function HEAD() {
  const report = evaluateDeploymentRuntime();
  return emptyResponse(
    report.ok && report.region && report.revision ? 200 : 503,
    headers(),
  );
}
