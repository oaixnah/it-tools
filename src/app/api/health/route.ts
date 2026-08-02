import { NextResponse } from "next/server";

import { evaluateDeploymentRuntime } from "@/lib/deployment/runtime-contract.mjs";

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
    return NextResponse.json(
      {
        schemaVersion: 1,
        ok: false,
        service: "it-tools",
        error: "DEPLOYMENT_IDENTITY_INVALID",
      },
      { status: 503, headers: headers() },
    );
  }
  return NextResponse.json(
    {
      schemaVersion: 1,
      ok: true,
      service: "it-tools",
      region: report.region,
      revision: report.revision,
    },
    { status: 200, headers: headers() },
  );
}

export async function HEAD() {
  const report = evaluateDeploymentRuntime();
  return new Response(null, {
    status: report.ok && report.region && report.revision ? 200 : 503,
    headers: headers(),
  });
}
