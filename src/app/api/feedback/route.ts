import {
  createFeedbackRuntime,
  getNetworkAddress,
  hmacNetworkIdentifier,
  readFeedbackConfig,
} from "@/lib/feedback/server";
import type { FeedbackApiResponse } from "@/lib/feedback/types";
import { validateFeedbackSubmission } from "@/lib/feedback/validation";
import { readClientIpPolicy } from "@/lib/security/client-ip";
import {
  declaredContentLength,
  hasJsonContentType,
  readBoundedBytes,
} from "@/lib/server/request";
import { jsonResponse } from "@/lib/server/response";

export const runtime = "nodejs";
const maxBodyBytes = 8 * 1024;

function errorResponse(
  code: Exclude<FeedbackApiResponse, { ok: true }>["code"],
  status: number,
  headers?: HeadersInit,
) {
  return jsonResponse<FeedbackApiResponse>(
    { ok: false, code },
    status,
    headers,
  );
}

export async function POST(request: Request) {
  if (!hasJsonContentType(request.headers, "prefix")) {
    return errorResponse("INVALID_REQUEST", 400);
  }
  if (declaredContentLength(request.headers) > maxBodyBytes) {
    return errorResponse("INVALID_REQUEST", 413);
  }

  const rawBody = await readBoundedBytes(request, maxBodyBytes);
  if (!rawBody.ok) {
    return errorResponse(
      "INVALID_REQUEST",
      rawBody.reason === "too-large" ? 413 : 400,
    );
  }

  let submission;
  try {
    submission = validateFeedbackSubmission(
      JSON.parse(new TextDecoder().decode(rawBody.bytes)),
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

  return jsonResponse<FeedbackApiResponse>(
    { ok: true, reference: submission.requestId },
    202,
  );
}
