import { NextResponse } from "next/server";

import {
  createFeedbackRuntime,
  getNetworkAddress,
  hmacNetworkIdentifier,
  readFeedbackConfig,
} from "@/lib/feedback/server";
import type { FeedbackApiResponse } from "@/lib/feedback/types";
import { validateFeedbackSubmission } from "@/lib/feedback/validation";
import { readClientIpPolicy } from "@/lib/security/client-ip";

export const runtime = "nodejs";
const maxBodyBytes = 8 * 1024;

function errorResponse(
  code: Exclude<FeedbackApiResponse, { ok: true }>["code"],
  status: number,
  headers?: HeadersInit,
) {
  return NextResponse.json<FeedbackApiResponse>(
    { ok: false, code },
    { status, headers },
  );
}

export async function POST(request: Request) {
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return errorResponse("INVALID_REQUEST", 400);
  }
  const declaredLength = Number(request.headers.get("content-length") ?? 0);
  if (declaredLength > maxBodyBytes) {
    return errorResponse("INVALID_REQUEST", 413);
  }

  let rawBody: Uint8Array;
  try {
    rawBody = new Uint8Array(await request.arrayBuffer());
  } catch {
    return errorResponse("INVALID_REQUEST", 400);
  }
  if (rawBody.byteLength > maxBodyBytes) {
    return errorResponse("INVALID_REQUEST", 413);
  }

  let submission;
  try {
    submission = validateFeedbackSubmission(
      JSON.parse(new TextDecoder().decode(rawBody)),
    );
  } catch {
    submission = null;
  }
  if (!submission) return errorResponse("INVALID_REQUEST", 400);

  const config = readFeedbackConfig();
  if (!config) return errorResponse("UNAVAILABLE", 503);
  const clientIpPolicy = readClientIpPolicy();
  if (!clientIpPolicy) return errorResponse("UNAVAILABLE", 503);
  const networkAddress = getNetworkAddress(request.headers, clientIpPolicy);
  if (!networkAddress) return errorResponse("UNAVAILABLE", 503);
  const runtime = createFeedbackRuntime(config);
  const networkId = hmacNetworkIdentifier(
    networkAddress,
    runtime.rateLimitSecret,
  );

  let rateLimit;
  try {
    rateLimit = await runtime.provider.rateLimit(networkId);
  } catch {
    return errorResponse("UNAVAILABLE", 503);
  }
  if (!rateLimit.allowed) {
    return errorResponse("RATE_LIMITED", 429, {
      "Retry-After": String(rateLimit.retryAfter),
    });
  }

  const verification = await runtime.provider.verify(
    submission,
    networkAddress,
  );
  if (verification === "unavailable") {
    return errorResponse("UNAVAILABLE", 503);
  }
  if (verification === "failed") {
    return errorResponse("VERIFICATION_FAILED", 400);
  }
  if (!(await runtime.provider.deliver(submission))) {
    return errorResponse("DELIVERY_FAILED", 502);
  }

  return NextResponse.json<FeedbackApiResponse>(
    { ok: true, reference: submission.requestId },
    { status: 202 },
  );
}
