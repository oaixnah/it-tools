import {
  isActiveAccountSession,
  type AccountSessionSnapshot,
} from "@/lib/pro/account-session";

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

export interface AccountSessionProvider {
  api: {
    getSession(input: { headers: Headers }): Promise<unknown>;
  };
}

export async function readActiveAccountSession(
  auth: AccountSessionProvider,
  headers: Headers,
  now = Date.now(),
): Promise<AccountSessionSnapshot | null> {
  const session = providerSessionToSnapshot(
    await auth.api.getSession({ headers }),
  );
  return session && isActiveAccountSession(session, now) ? session : null;
}

export async function readActiveAccountId(
  auth: AccountSessionProvider,
  headers: Headers,
  now = Date.now(),
) {
  const session = await readActiveAccountSession(auth, headers, now);
  return session ? session.accountId : null;
}
