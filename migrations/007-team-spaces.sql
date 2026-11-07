BEGIN;

CREATE TABLE "team_space" (
  "id" uuid PRIMARY KEY,
  "owner_account_id" uuid NOT NULL REFERENCES "auth_user" ("id") ON DELETE CASCADE,
  "name" text NOT NULL CHECK (
    char_length("name") BETWEEN 1 AND 60
    AND "name" !~ '[[:cntrl:]]'
  ),
  "created_at" timestamptz NOT NULL,
  "updated_at" timestamptz NOT NULL,
  CHECK ("updated_at" >= "created_at")
);

CREATE INDEX "team_space_owner_idx"
  ON "team_space" ("owner_account_id", "created_at");

CREATE TABLE "team_member" (
  "team_id" uuid NOT NULL REFERENCES "team_space" ("id") ON DELETE CASCADE,
  "account_id" uuid NOT NULL REFERENCES "auth_user" ("id") ON DELETE CASCADE,
  "role" text NOT NULL CHECK ("role" IN ('owner', 'admin', 'member', 'viewer')),
  "joined_at" timestamptz NOT NULL,
  PRIMARY KEY ("team_id", "account_id")
);

CREATE INDEX "team_member_account_idx"
  ON "team_member" ("account_id", "joined_at");

CREATE UNIQUE INDEX "team_member_single_owner_idx"
  ON "team_member" ("team_id") WHERE "role" = 'owner';

CREATE TABLE "team_invite" (
  "id" uuid PRIMARY KEY,
  "team_id" uuid NOT NULL REFERENCES "team_space" ("id") ON DELETE CASCADE,
  "token_hash" text NOT NULL UNIQUE CHECK ("token_hash" ~ '^[a-f0-9]{64}$'),
  "role" text NOT NULL CHECK ("role" IN ('admin', 'member', 'viewer')),
  "created_by_account_id" uuid REFERENCES "auth_user" ("id") ON DELETE SET NULL,
  "created_at" timestamptz NOT NULL,
  "expires_at" timestamptz NOT NULL,
  "revoked_at" timestamptz,
  "redeemed_at" timestamptz,
  "redeemed_by_account_id" uuid REFERENCES "auth_user" ("id") ON DELETE SET NULL,
  CHECK ("expires_at" > "created_at"),
  CHECK ("expires_at" <= "created_at" + interval '7 days'),
  CHECK ("revoked_at" IS NULL OR "revoked_at" >= "created_at"),
  CHECK ("redeemed_at" IS NULL OR "redeemed_at" >= "created_at")
);

CREATE INDEX "team_invite_team_idx"
  ON "team_invite" ("team_id", "created_at")
  WHERE "revoked_at" IS NULL AND "redeemed_at" IS NULL;

CREATE TABLE "team_operation" (
  "request_id" uuid PRIMARY KEY,
  "actor_account_id" uuid NOT NULL REFERENCES "auth_user" ("id") ON DELETE CASCADE,
  "team_id" uuid NOT NULL,
  "kind" text NOT NULL CHECK (
    "kind" IN (
      'create-team', 'create-invite', 'redeem-invite', 'revoke-invite',
      'change-role', 'remove-member', 'delete-team'
    )
  ),
  "request_hash" text NOT NULL CHECK ("request_hash" ~ '^[a-f0-9]{64}$'),
  "created_at" timestamptz NOT NULL
);

CREATE INDEX "team_operation_retention_idx"
  ON "team_operation" ("created_at");

CREATE TABLE "team_audit_event" (
  "id" bigserial PRIMARY KEY,
  "team_id" uuid NOT NULL REFERENCES "team_space" ("id") ON DELETE CASCADE,
  "kind" text NOT NULL CHECK (
    "kind" IN (
      'team-created', 'invite-created', 'invite-revoked', 'member-joined',
      'member-role-changed', 'member-removed'
    )
  ),
  "actor_account_id" uuid REFERENCES "auth_user" ("id") ON DELETE SET NULL,
  "target_account_id" uuid REFERENCES "auth_user" ("id") ON DELETE SET NULL,
  "role" text CHECK ("role" IS NULL OR "role" IN ('owner', 'admin', 'member', 'viewer')),
  "occurred_at" timestamptz NOT NULL
);

CREATE INDEX "team_audit_event_team_idx"
  ON "team_audit_event" ("team_id", "occurred_at" DESC);

COMMIT;
