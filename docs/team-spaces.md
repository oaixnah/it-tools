# Team spaces access governance V1

## Status and scope

Team spaces V1 is an implemented, configuration-disabled access-governance foundation for the global deployment. It manages regional spaces, members, roles, one-time invitations, and metadata-only access events. It does **not** share tool input, output, files, saved workflows, drafts, presets, history, API keys, or Automation API JSON.

The feature requires the complete global account and Stripe billing runtime, migration `007-team-spaces.sql`, `IT_TOOLS_TEAM_SPACES_ENABLED=true`, and a distinct regional `TEAM_INVITE_SECRET` of at least 32 characters. During rotation, `TEAM_INVITE_SECRET_PREVIOUS` holds the former current secret; the values must differ. It is intentionally unavailable in the mainland China deployment until its independent identity, payment entitlement, database, keys, and operations plane exist. Accounts, keyrings, and teams do not cross regions.

## Roles and entitlement

- `Owner` creates and deletes a space, invites Admin/Member/Viewer, and manages every non-owner member. Ownership transfer is not available in V1.
- `Admin` may invite, change, or remove only Member and Viewer accounts. An Admin cannot create or manage another Admin.
- `Member` and `Viewer` have membership metadata only in V1. Their future content permissions are reserved; no content resource exists yet.
- A space follows its owner's valid Team entitlement. Active/trial Team access permits governance writes; the existing sync read-grace window permits read-only membership visibility. New invites and role changes stop when write access ends, while invite revocation, member removal/leave, and owner deletion remain available as security exits.
- An invited Free account may join a Team space. It does not gain a personal Team entitlement or the right to create its own space.

Limits are three owned spaces per account, 25 members including the owner, and 25 pending invitations per space. Create, redeem, and privilege-changing actions require authentication verified within the last ten minutes. Destructive exits also require recent verification and Team deletion requires the exact phrase `DELETE TEAM`.

## One-time invitation boundary

The browser creates a UUID plus 256-bit Base64URL secret and displays a link once in current-page memory. The link carries `itv_v1_<invite UUID>_<secret>` in a URL fragment. On load, the account page copies it into the current form and immediately removes the fragment from the address bar; redemption occurs only after explicit confirmation.

The server validates the token and stores only a SHA-256 HMAC under the regional invite secret. New invitations use the current secret while redemption accepts the current and previous HMAC during rotation. The same dual verification preserves 24-hour idempotent retries, including a retry of a successfully redeemed invitation by the same account. It never returns the token or secret. Invitations expire after seven days, are single-use, can be revoked, and are not written to Web Storage, IndexedDB, workflow sync, history, logs, or email by this implementation. See [Regional HMAC zero-downtime rotation](adr/2026-08-02-regional-hmac-rotation.md) for the deployment sequence.

## Regional data and lifecycle

PostgreSQL stores internal account UUIDs, space names, roles, invitation HMACs and lifecycle timestamps, 24-hour idempotency fingerprints, and the latest 20 access events shown by the UI. Access events retain at most 90 days and contain only event kind, timestamps, role, and internal actor/target UUIDs—never email, IP, user agent, tool content, ciphertext, or invite secrets.

Deleting a non-owner account removes its memberships and anonymizes its UUID in retained access events. Deleting an owner account cascades its spaces, members, invitations, and events. Deleting a space removes its members, invitations, and events while preserving only the bounded idempotency record needed to replay the deletion safely.

All routes are same-origin, exact-shape JSON APIs with bounded bodies and `private, no-store` responses. PostgreSQL team-row locks serialize quotas and permission changes. Production enablement requires real migration verification, concurrency/load tests, proxy and APM metadata review, backup/deletion replay, an invite-HMAC rotation drill, and a separately approved Team product and price.
