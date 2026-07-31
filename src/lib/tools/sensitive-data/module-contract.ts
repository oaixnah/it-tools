import type { SensitiveDataKind } from "./types";

export const sensitiveDataToolSlugs = [
  "secret-scanner",
  "personal-data-scanner",
  "text-redactor",
] as const;

export const secretSensitiveDataKinds = [
  "private-key",
  "bearer-token",
  "sensitive-assignment",
  "credential-uri",
  "jwt",
] as const satisfies readonly SensitiveDataKind[];

export const personalSensitiveDataKinds = [
  "email",
  "payment-card",
  "international-phone",
  "ipv4",
] as const satisfies readonly SensitiveDataKind[];

export const sensitiveDataRedactionPlaceholders = {
  "private-key": "[REDACTED_PRIVATE_KEY]",
  "bearer-token": "[REDACTED_BEARER_TOKEN]",
  "sensitive-assignment": "[REDACTED_SECRET]",
  "credential-uri": "[REDACTED_URI_PASSWORD]",
  jwt: "[REDACTED_JWT]",
  email: "[REDACTED_EMAIL]",
  "payment-card": "[REDACTED_PAYMENT_CARD]",
  "international-phone": "[REDACTED_PHONE]",
  ipv4: "[REDACTED_IPV4]",
} as const satisfies Record<SensitiveDataKind, string>;
