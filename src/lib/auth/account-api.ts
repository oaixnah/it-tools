import {
  isActiveAccountSession,
  resolveAccountAccess,
  type AccountSessionSnapshot,
} from "@/lib/pro/account-session";
import { isUuid, type ProEntitlementSnapshot } from "@/lib/pro/contracts";
import type { BillingPublicAvailability } from "@/lib/billing/config";
import type { AccountLifecyclePublicAvailability } from "@/lib/account-lifecycle/config";
import type { AuthDeploymentRegion, AuthPublicAvailability } from "./config";

export interface AccountDeviceSnapshot {
  sessionId: string;
  authenticationMethod: AccountSessionSnapshot["authenticationMethod"];
  current: boolean;
  createdAt: number;
  expiresAt: number;
  deviceLabel: string;
}

type AccountLifecycleAccess = AccountLifecyclePublicAvailability & {
  syncKeyVersion: number | null;
};

export type AccountAccessApiResponse =
  | {
      ok: true;
      authenticated: false;
      deploymentRegion: AuthDeploymentRegion;
      methods: AuthPublicAvailability["methods"];
      billing: BillingPublicAvailability;
      accountLifecycle: AccountLifecycleAccess;
      workflowSync: { read: false; write: false };
    }
  | {
      ok: true;
      authenticated: true;
      deploymentRegion: AuthDeploymentRegion;
      methods: AuthPublicAvailability["methods"];
      billing: BillingPublicAvailability;
      accountLifecycle: AccountLifecycleAccess;
      session: AccountSessionSnapshot;
      entitlement: ProEntitlementSnapshot;
      workflowSync: { read: boolean; write: boolean };
    }
  | {
      ok: false;
      code: "UNAVAILABLE" | "INVALID_SESSION" | "INVALID_ENTITLEMENT";
    };

export type AccountSessionsApiResponse =
  | { ok: true; sessions: AccountDeviceSnapshot[] }
  | { ok: false; code: "UNAVAILABLE" | "UNAUTHENTICATED" };

export interface AccountAuthAdapter {
  readSession(headers: Headers): Promise<unknown>;
  listSessions(headers: Headers): Promise<unknown>;
}

export interface AccountEntitlementAdapter {
  readEntitlement(accountId: string, now: number): Promise<unknown>;
}

export interface AccountLifecycleAdapter {
  readSyncKeyVersion(accountId: string): Promise<number>;
}

function toTimestamp(value: unknown) {
  if (value instanceof Date) return value.getTime();
  if (typeof value !== "string" && typeof value !== "number") return null;
  const timestamp = new Date(value).getTime();
  return Number.isSafeInteger(timestamp) && timestamp >= 0 ? timestamp : null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function providerSessionToSnapshot(value: unknown) {
  if (!isRecord(value) || !isRecord(value.session) || !isRecord(value.user)) {
    return null;
  }
  const createdAt = toTimestamp(value.session.createdAt);
  const expiresAt = toTimestamp(value.session.expiresAt);
  const snapshot: AccountSessionSnapshot = {
    schemaVersion: 1,
    sessionId: String(value.session.id ?? ""),
    accountId: String(value.user.id ?? ""),
    authenticationMethod: String(
      value.session.authenticationMethod ?? "",
    ) as AccountSessionSnapshot["authenticationMethod"],
    createdAt: createdAt ?? -1,
    lastVerifiedAt: createdAt ?? -1,
    expiresAt: expiresAt ?? -1,
  };
  return isActiveAccountSession(snapshot, snapshot.createdAt) ? snapshot : null;
}

function deviceLabel(userAgent: unknown) {
  if (typeof userAgent !== "string" || userAgent.length === 0) {
    return "Unknown device";
  }
  const browser = /Edg\//u.test(userAgent)
    ? "Edge"
    : /Firefox\//u.test(userAgent)
      ? "Firefox"
      : /Chrome\//u.test(userAgent)
        ? "Chrome"
        : /Safari\//u.test(userAgent)
          ? "Safari"
          : "Browser";
  const platform = /Android|Mobile|iPhone|iPad/u.test(userAgent)
    ? "Mobile"
    : /Windows/u.test(userAgent)
      ? "Windows"
      : /Macintosh|Mac OS/u.test(userAgent)
        ? "macOS"
        : /Linux/u.test(userAgent)
          ? "Linux"
          : "Device";
  return `${browser} · ${platform}`;
}

export function sanitizeAccountDevices(
  values: unknown,
  currentSessionId: string,
  now = Date.now(),
): AccountDeviceSnapshot[] {
  if (!Array.isArray(values) || !isUuid(currentSessionId)) return [];
  return values
    .flatMap((value) => {
      if (!isRecord(value)) return [];
      const createdAt = toTimestamp(value.createdAt);
      const expiresAt = toTimestamp(value.expiresAt);
      const sessionId = String(value.id ?? "");
      const authenticationMethod = String(value.authenticationMethod ?? "");
      if (
        !isUuid(sessionId) ||
        createdAt === null ||
        expiresAt === null ||
        createdAt > now ||
        expiresAt <= now ||
        !["email-magic-link", "github-oauth", "passkey"].includes(
          authenticationMethod,
        )
      ) {
        return [];
      }
      return [
        {
          sessionId,
          authenticationMethod:
            authenticationMethod as AccountDeviceSnapshot["authenticationMethod"],
          current: sessionId === currentSessionId,
          createdAt,
          expiresAt,
          deviceLabel: deviceLabel(value.userAgent),
        },
      ];
    })
    .sort(
      (left, right) =>
        Number(right.current) - Number(left.current) ||
        right.createdAt - left.createdAt,
    );
}

export async function resolveAccountApiAccess({
  auth,
  entitlements,
  availability,
  billing,
  accountLifecycle,
  lifecycle,
  headers,
  now = Date.now(),
}: {
  auth: AccountAuthAdapter;
  entitlements: AccountEntitlementAdapter;
  availability: AuthPublicAvailability;
  billing?: BillingPublicAvailability;
  accountLifecycle?: AccountLifecyclePublicAvailability;
  lifecycle?: AccountLifecycleAdapter;
  headers: Headers;
  now?: number;
}): Promise<AccountAccessApiResponse> {
  const providerSession = await auth.readSession(headers);
  if (providerSession === null) {
    return {
      ok: true,
      authenticated: false,
      deploymentRegion: availability.deploymentRegion,
      methods: availability.methods,
      billing: billing ?? { checkout: false, portal: false },
      accountLifecycle: {
        ...(accountLifecycle ?? {
          resetSyncKey: false,
          deleteAccount: false,
        }),
        syncKeyVersion: null,
      },
      workflowSync: { read: false, write: false },
    };
  }
  const session = providerSessionToSnapshot(providerSession);
  if (!session || !isActiveAccountSession(session, now)) {
    return { ok: false, code: "INVALID_SESSION" };
  }
  const entitlement = await entitlements.readEntitlement(
    session.accountId,
    now,
  );
  const access = resolveAccountAccess(session, entitlement, now);
  if (!access.ok) {
    return {
      ok: false,
      code:
        access.error === "INVALID_SESSION"
          ? "INVALID_SESSION"
          : "INVALID_ENTITLEMENT",
    };
  }
  if (!access.authenticated) return { ok: false, code: "INVALID_SESSION" };
  const lifecycleAvailability = accountLifecycle ?? {
    resetSyncKey: false,
    deleteAccount: false,
  };
  const syncKeyVersion =
    lifecycleAvailability.resetSyncKey && lifecycle
      ? await lifecycle.readSyncKeyVersion(session.accountId)
      : null;
  if (
    syncKeyVersion !== null &&
    (!Number.isSafeInteger(syncKeyVersion) ||
      syncKeyVersion < 1 ||
      syncKeyVersion > 255)
  ) {
    return { ok: false, code: "INVALID_SESSION" };
  }
  return {
    ok: true,
    authenticated: true,
    deploymentRegion: availability.deploymentRegion,
    methods: availability.methods,
    billing: billing ?? { checkout: false, portal: false },
    accountLifecycle: { ...lifecycleAvailability, syncKeyVersion },
    session: access.session,
    entitlement: access.entitlement,
    workflowSync: access.workflowSync,
  };
}

export async function resolveAccountSessions({
  auth,
  headers,
  now = Date.now(),
}: {
  auth: AccountAuthAdapter;
  headers: Headers;
  now?: number;
}): Promise<AccountSessionsApiResponse> {
  const providerSession = await auth.readSession(headers);
  const session = providerSessionToSnapshot(providerSession);
  if (!session || !isActiveAccountSession(session, now)) {
    return { ok: false, code: "UNAUTHENTICATED" };
  }
  const values = await auth.listSessions(headers);
  return {
    ok: true,
    sessions: sanitizeAccountDevices(values, session.sessionId, now),
  };
}
