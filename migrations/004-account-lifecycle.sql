BEGIN;

CREATE TABLE "account_sync_key_state" (
  "account_id" uuid PRIMARY KEY REFERENCES "auth_user" ("id") ON DELETE CASCADE,
  "key_version" smallint NOT NULL CHECK (
    "key_version" BETWEEN 1 AND 255
  ),
  "reset_at" timestamptz
);

CREATE TABLE "account_lifecycle_operation" (
  "request_id" uuid PRIMARY KEY,
  "account_id" uuid NOT NULL REFERENCES "auth_user" ("id") ON DELETE CASCADE,
  "kind" text NOT NULL CHECK ("kind" = 'reset-sync-key'),
  "created_at" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX "account_lifecycle_operation_retention_idx"
  ON "account_lifecycle_operation" ("created_at");

CREATE TABLE "account_deletion_marker" (
  "request_id" uuid NOT NULL UNIQUE,
  "account_hash" text PRIMARY KEY CHECK (
    "account_hash" ~ '^[a-f0-9]{64}$'
  ),
  "deployment_region" text NOT NULL CHECK (
    "deployment_region" IN ('global', 'cn')
  ),
  "requested_at" timestamptz NOT NULL,
  "completed_at" timestamptz NOT NULL,
  "replay_until" timestamptz NOT NULL,
  CHECK ("completed_at" >= "requested_at"),
  CHECK ("replay_until" > "completed_at")
);

CREATE INDEX "account_deletion_marker_replay_idx"
  ON "account_deletion_marker" ("replay_until");

COMMIT;
