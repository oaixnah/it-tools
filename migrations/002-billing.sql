BEGIN;

CREATE TABLE "billing_customer" (
  "account_id" uuid PRIMARY KEY REFERENCES "auth_user" ("id") ON DELETE CASCADE,
  "stripe_customer_id" text NOT NULL UNIQUE CHECK (
    "stripe_customer_id" ~ '^cus_[A-Za-z0-9_]+$'
  ),
  "trial_used_at" timestamptz,
  "trial_reservation_id" uuid,
  "trial_reservation_expires_at" timestamptz,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now(),
  CHECK (
    ("trial_reservation_id" IS NULL) =
    ("trial_reservation_expires_at" IS NULL)
  )
);

CREATE TABLE "billing_operation" (
  "request_id" uuid PRIMARY KEY,
  "account_id" uuid NOT NULL REFERENCES "auth_user" ("id") ON DELETE CASCADE,
  "kind" text NOT NULL CHECK ("kind" IN ('checkout', 'portal')),
  "trial_eligible" boolean,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  CHECK ("kind" = 'checkout' OR "trial_eligible" IS NULL)
);

CREATE INDEX "billing_operation_account_kind_created_idx"
  ON "billing_operation" ("account_id", "kind", "created_at");

CREATE INDEX "billing_operation_created_idx"
  ON "billing_operation" ("created_at");

CREATE TABLE "billing_webhook_event" (
  "stripe_event_id" text PRIMARY KEY CHECK (
    "stripe_event_id" ~ '^evt_[A-Za-z0-9_]+$'
  ),
  "event_created_at" timestamptz NOT NULL,
  "state" text NOT NULL CHECK (
    "state" IN ('processing', 'processed', 'ignored', 'failed')
  ),
  "received_at" timestamptz NOT NULL DEFAULT now(),
  "processed_at" timestamptz,
  "updated_at" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX "billing_webhook_event_retention_idx"
  ON "billing_webhook_event" ("received_at")
  WHERE "state" IN ('processed', 'ignored');

CREATE TABLE "billing_subscription" (
  "account_id" uuid PRIMARY KEY REFERENCES "billing_customer" ("account_id") ON DELETE CASCADE,
  "stripe_customer_id" text NOT NULL UNIQUE CHECK (
    "stripe_customer_id" ~ '^cus_[A-Za-z0-9_]+$'
  ),
  "stripe_subscription_id" text NOT NULL UNIQUE CHECK (
    "stripe_subscription_id" ~ '^sub_[A-Za-z0-9_]+$'
  ),
  "source_event_id" text NOT NULL CHECK (
    "source_event_id" ~ '^evt_[A-Za-z0-9_]+$'
  ),
  "source_event_created_at" timestamptz NOT NULL,
  "plan" text NOT NULL CHECK ("plan" IN ('pro', 'team')),
  "status" text NOT NULL CHECK (
    "status" IN (
      'trialing', 'active', 'past_due', 'canceled', 'incomplete',
      'incomplete_expired', 'unpaid', 'paused'
    )
  ),
  "status_changed_at" timestamptz NOT NULL,
  "current_period_ends_at" timestamptz,
  "trial_ends_at" timestamptz,
  "cancel_at_period_end" boolean NOT NULL DEFAULT false,
  "revision" integer NOT NULL CHECK ("revision" >= 1),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX "billing_subscription_status_idx"
  ON "billing_subscription" ("status", "updated_at");

COMMIT;
