BEGIN;

CREATE TABLE "account_deletion_job" (
  "request_id" uuid PRIMARY KEY,
  "account_id" uuid NOT NULL,
  "account_hash" text NOT NULL UNIQUE CHECK (
    "account_hash" ~ '^[a-f0-9]{64}$'
  ),
  "deployment_region" text NOT NULL CHECK (
    "deployment_region" IN ('global', 'cn')
  ),
  "billing_customer_id" text,
  "status" text NOT NULL DEFAULT 'pending' CHECK (
    "status" IN ('pending', 'leased')
  ),
  "attempts" integer NOT NULL DEFAULT 0 CHECK (
    "attempts" >= 0
  ),
  "available_at" timestamptz NOT NULL,
  "lease_id" uuid,
  "lease_expires_at" timestamptz,
  "requested_at" timestamptz NOT NULL,
  "completed_at" timestamptz NOT NULL,
  "replay_until" timestamptz NOT NULL,
  "last_error_code" text CHECK (
    "last_error_code" IS NULL OR "last_error_code" IN (
      'LEDGER_DELIVERY_FAILED',
      'BILLING_CLEANUP_FAILED'
    )
  ),
  CHECK ("completed_at" >= "requested_at"),
  CHECK ("replay_until" > "completed_at"),
  CHECK (
    ("status" = 'pending' AND "lease_id" IS NULL AND "lease_expires_at" IS NULL)
    OR
    ("status" = 'leased' AND "lease_id" IS NOT NULL AND "lease_expires_at" IS NOT NULL)
  )
);

CREATE INDEX "account_deletion_job_claim_idx"
  ON "account_deletion_job" ("available_at", "requested_at")
  WHERE "status" = 'pending';

CREATE INDEX "account_deletion_job_lease_idx"
  ON "account_deletion_job" ("lease_expires_at")
  WHERE "status" = 'leased';

COMMIT;
