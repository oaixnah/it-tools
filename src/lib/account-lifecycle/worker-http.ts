import { createHash, timingSafeEqual } from "node:crypto";

function digest(value: string) {
  return createHash("sha256").update(value, "utf8").digest();
}

export function hasAccountDeletionWorkerAuthorization(
  headers: Headers,
  secret: string,
) {
  const authorization = headers.get("authorization") ?? "";
  const token = authorization.startsWith("Bearer ")
    ? authorization.slice("Bearer ".length)
    : "";
  return token.length > 0 && timingSafeEqual(digest(token), digest(secret));
}
