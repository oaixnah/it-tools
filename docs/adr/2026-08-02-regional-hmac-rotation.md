# ADR-0004: Regional HMAC zero-downtime rotation

> Status: Accepted | Decision date: 2026-08-02 | Last updated: 2026-08-02 | Decision owner: Maintainer
>
> Implementation: V1 dual-key verification and opportunistic upgrade are implemented; no production rotation drill has been executed (as of 2026-11-09).
>
> Related: [ADR index](README.md) · [ADR-0003 regional deployment](2026-08-02-regional-deployment-readiness.md) · [Release and evidence index](../release-index.md)

Automation API keys and Team invitations use independent HMAC keyrings in each deployment region. A keyring contains one required current secret and one optional previous secret. New fingerprints always use the current secret; verification accepts both. No raw API key, invitation token, request body, or email is persisted or logged by this mechanism.

## Environment variables

| Capability       | Current                     | Previous during rotation             |
| ---------------- | --------------------------- | ------------------------------------ |
| Automation API   | `AUTOMATION_API_KEY_SECRET` | `AUTOMATION_API_KEY_SECRET_PREVIOUS` |
| Team invitations | `TEAM_INVITE_SECRET`        | `TEAM_INVITE_SECRET_PREVIOUS`        |

Each value must be at least 32 characters, and current and previous must differ. Invalid or incomplete keyring configuration disables that regional runtime. Global and mainland China deployments must generate, store, rotate, monitor, and revoke separate secrets; never copy a keyring across regions.

## Rotation sequence

1. Generate a new random secret in the target region's secret manager. Do not expose it in source control, build logs, tickets, or shell history.
2. Deploy with `CURRENT=new` and `PREVIOUS=old` for the capability being rotated. Do not change both capabilities in one operational step unless each can be independently rolled back.
3. Verify configuration health, create a new API key or invitation, and confirm a pre-rotation credential still works. Confirm the same pre-rotation `requestId` replays without an additional quota charge.
4. Monitor authentication failures, replay conflicts, database errors, and latency without recording credentials, request bodies, or responses.
5. Retain the previous Automation secret for at least 91 days: the 90-day API key lifetime plus the 24-hour idempotency window. Successful old-key calls opportunistically rewrite only the stored HMAC to the current secret, but dormant keys cannot be identified without their plaintext token.
6. Retain the previous Team secret for at least eight days: the seven-day invitation lifetime plus the 24-hour idempotency window. New invitations already use the current secret; old pending invitations remain redeemable during the overlap.
7. After the full overlap and a clean verification window, remove only `PREVIOUS` and redeploy. Re-test current credentials and keep the feature flag unchanged during the removal.

## Rollback and compromise

For an ordinary rollback, keep both secrets available and restore the last known-good current/previous ordering. Never deploy a version that knows only the old secret after new fingerprints have been written. If a secret may be compromised, zero downtime is secondary: disable the affected feature, revoke or expire credentials where possible, install a new regional current secret, and require reissue rather than extending the compromised verification window.

This mechanism does not rotate the browser-held E2EE workflow key, the account-deletion HMAC, feedback rate-limit HMAC, session secrets, or provider credentials. Those have separate lifecycles and must not reuse these values.
