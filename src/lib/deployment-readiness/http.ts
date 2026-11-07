import { createHash, timingSafeEqual } from "node:crypto";

import {
  hmacKeyringValues,
  type RegionalHmacKeyring,
} from "@/lib/security/regional-hmac";

function digest(value: string) {
  return createHash("sha256").update(value, "utf8").digest();
}

export function hasDeploymentReadinessAuthorization(
  headers: Headers,
  keyring: RegionalHmacKeyring,
) {
  const authorization = headers.get("authorization") ?? "";
  const token = authorization.startsWith("Bearer ")
    ? authorization.slice("Bearer ".length)
    : "";
  if (token.length === 0) return false;
  const tokenDigest = digest(token);
  let matched = 0;
  for (const secret of hmacKeyringValues(keyring)) {
    matched |= Number(timingSafeEqual(tokenDigest, digest(secret)));
  }
  return matched === 1;
}
