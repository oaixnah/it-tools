BEGIN;

CREATE SEQUENCE "workflow_sync_sequence";

CREATE TABLE "workflow_sync_record" (
  "account_id" uuid NOT NULL REFERENCES "auth_user" ("id") ON DELETE CASCADE,
  "resource_id" uuid NOT NULL,
  "kind" text NOT NULL CHECK (
    "kind" IN ('encrypted-workflow', 'workflow-tombstone')
  ),
  "key_version" smallint,
  "content_version" smallint,
  "algorithm" text,
  "iv" text,
  "ciphertext" text,
  "ciphertext_bytes" integer NOT NULL DEFAULT 0 CHECK (
    "ciphertext_bytes" >= 0 AND "ciphertext_bytes" <= 24576
  ),
  "client_updated_at" bigint,
  "client_deleted_at" bigint,
  "device_id" uuid NOT NULL,
  "revision" integer NOT NULL CHECK ("revision" >= 1),
  "sequence" bigint NOT NULL UNIQUE DEFAULT nextval('workflow_sync_sequence'),
  "server_deleted_at" timestamptz,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "server_updated_at" timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY ("account_id", "resource_id"),
  CHECK (
    (
      "kind" = 'encrypted-workflow'
      AND "key_version" IS NOT NULL
      AND "key_version" BETWEEN 1 AND 255
      AND "content_version" IS NOT NULL
      AND "content_version" = 1
      AND "algorithm" IS NOT NULL
      AND "algorithm" = 'A256GCM'
      AND "iv" IS NOT NULL
      AND "iv" ~ '^[A-Za-z0-9_-]{16}$'
      AND "ciphertext" IS NOT NULL
      AND "ciphertext" ~ '^[A-Za-z0-9_-]+$'
      AND "ciphertext_bytes" BETWEEN 16 AND 24576
      AND "client_updated_at" IS NOT NULL
      AND "client_updated_at" >= 0
      AND "client_deleted_at" IS NULL
      AND "server_deleted_at" IS NULL
    ) OR (
      "kind" = 'workflow-tombstone'
      AND "key_version" IS NULL
      AND "content_version" IS NULL
      AND "algorithm" IS NULL
      AND "iv" IS NULL
      AND "ciphertext" IS NULL
      AND "ciphertext_bytes" = 0
      AND "client_updated_at" IS NULL
      AND "client_deleted_at" IS NOT NULL
      AND "client_deleted_at" >= 0
      AND "server_deleted_at" IS NOT NULL
    )
  )
);

CREATE INDEX "workflow_sync_record_account_sequence_idx"
  ON "workflow_sync_record" ("account_id", "sequence");

CREATE INDEX "workflow_sync_tombstone_retention_idx"
  ON "workflow_sync_record" ("server_deleted_at")
  WHERE "kind" = 'workflow-tombstone';

CREATE TABLE "workflow_sync_operation" (
  "request_id" uuid NOT NULL,
  "account_id" uuid NOT NULL REFERENCES "auth_user" ("id") ON DELETE CASCADE,
  "resource_id" uuid NOT NULL,
  "operation" text NOT NULL CHECK ("operation" IN ('put', 'delete')),
  "request_hash" text NOT NULL CHECK ("request_hash" ~ '^[a-f0-9]{64}$'),
  "response_status" smallint NOT NULL CHECK (
    "response_status" IN (201, 204)
  ),
  "response_etag" text NOT NULL CHECK (
    "response_etag" ~ '^"revision:[1-9][0-9]*"$'
  ),
  "created_at" timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY ("account_id", "request_id")
);

CREATE INDEX "workflow_sync_operation_retention_idx"
  ON "workflow_sync_operation" ("created_at");

CREATE TABLE "workflow_sync_write_event" (
  "id" bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  "account_id" uuid NOT NULL REFERENCES "auth_user" ("id") ON DELETE CASCADE,
  "created_at" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX "workflow_sync_write_event_account_created_idx"
  ON "workflow_sync_write_event" ("account_id", "created_at");

COMMIT;
