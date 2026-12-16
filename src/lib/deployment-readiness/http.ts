import { createHash, timingSafeEqual } from "node:crypto";

import { readBearerToken } from "@/lib/server/request";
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
  const token = readBearerToken(headers);
  if (!token) return false;
  const tokenDigest = digest(token);
  let matched = 0;
  for (const secret of hmacKeyringValues(keyring)) {
    matched |= Number(timingSafeEqual(tokenDigest, digest(secret)));
  }
  return matched === 1;
}
