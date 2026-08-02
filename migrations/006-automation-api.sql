BEGIN;

CREATE TABLE "automation_api_key" (
  "id" uuid PRIMARY KEY,
  "account_id" uuid NOT NULL REFERENCES "auth_user" ("id") ON DELETE CASCADE,
  "name" text NOT NULL CHECK (
    char_length("name") BETWEEN 1 AND 60
    AND "name" !~ '[[:cntrl:]]'
  ),
  "key_hash" text NOT NULL UNIQUE CHECK ("key_hash" ~ '^[a-f0-9]{64}$'),
  "display_prefix" text NOT NULL CHECK (
    "display_prefix" ~ '^itt_v1_[0-9a-f]{8}…$'
  ),
  "created_at" timestamptz NOT NULL,
  "expires_at" timestamptz NOT NULL,
  "last_used_at" timestamptz,
  "revoked_at" timestamptz,
  CHECK ("expires_at" > "created_at"),
  CHECK ("expires_at" <= "created_at" + interval '90 days'),
  CHECK ("last_used_at" IS NULL OR "last_used_at" >= "created_at"),
  CHECK ("revoked_at" IS NULL OR "revoked_at" >= "created_at")
);

CREATE INDEX "automation_api_key_account_idx"
  ON "automation_api_key" ("account_id", "created_at")
  WHERE "revoked_at" IS NULL;

CREATE TABLE "automation_key_operation" (
  "request_id" uuid PRIMARY KEY,
  "account_id" uuid NOT NULL REFERENCES "auth_user" ("id") ON DELETE CASCADE,
  "key_id" uuid NOT NULL REFERENCES "automation_api_key" ("id") ON DELETE CASCADE,
  "kind" text NOT NULL CHECK ("kind" IN ('create', 'revoke')),
  "request_hash" text NOT NULL CHECK ("request_hash" ~ '^[a-f0-9]{64}$'),
  "created_at" timestamptz NOT NULL
);

CREATE INDEX "automation_key_operation_retention_idx"
  ON "automation_key_operation" ("created_at");

CREATE TABLE "automation_run_operation" (
  "request_id" uuid PRIMARY KEY,
  "api_key_id" uuid NOT NULL REFERENCES "automation_api_key" ("id") ON DELETE CASCADE,
  "request_hash" text NOT NULL CHECK ("request_hash" ~ '^[a-f0-9]{64}$'),
  "created_at" timestamptz NOT NULL
);

CREATE INDEX "automation_run_operation_retention_idx"
  ON "automation_run_operation" ("created_at");

CREATE TABLE "automation_run_event" (
  "id" bigserial PRIMARY KEY,
  "api_key_id" uuid NOT NULL REFERENCES "automation_api_key" ("id") ON DELETE CASCADE,
  "account_id" uuid NOT NULL REFERENCES "auth_user" ("id") ON DELETE CASCADE,
  "occurred_at" timestamptz NOT NULL
);

CREATE INDEX "automation_run_event_key_idx"
  ON "automation_run_event" ("api_key_id", "occurred_at");

CREATE INDEX "automation_run_event_account_idx"
  ON "automation_run_event" ("account_id", "occurred_at");

COMMIT;
