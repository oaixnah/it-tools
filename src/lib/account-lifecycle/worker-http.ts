import { createHash, timingSafeEqual } from "node:crypto";

import { readBearerToken } from "@/lib/server/request";

function digest(value: string) {
  return createHash("sha256").update(value, "utf8").digest();
}

export function hasAccountDeletionWorkerAuthorization(
  headers: Headers,
  secret: string,
) {
  const token = readBearerToken(headers);
  return Boolean(token && timingSafeEqual(digest(token), digest(secret)));
}
