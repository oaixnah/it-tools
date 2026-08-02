"use client";

import {
  Copy,
  Link2,
  LoaderCircle,
  Plus,
  ShieldCheck,
  Trash2,
  Users,
} from "lucide-react";
import * as React from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { Locale } from "@/lib/i18n/config";
import {
  createTeamInviteToken,
  deleteTeamConfirmation,
  teamInviteRoles,
  teamNameMaximumCharacters,
  type TeamInviteRole,
  type TeamSpaceSnapshot,
} from "@/lib/team-spaces/contracts";

type Fetcher = typeof fetch;
type TeamListResponse =
  | {
      ok: true;
      canCreate: boolean;
      limits: {
        maximumOwnedSpaces: number;
        maximumMembers: number;
        maximumPendingInvites: number;
      };
      teams: TeamSpaceSnapshot[];
    }
  | { ok: false; error: string };

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    title: zh ? "团队空间" : "Team spaces",
    description: zh
      ? "管理同一区域内的成员、角色和一次性邀请。此版本不共享工具输入、文件或工作流内容。"
      : "Manage members, roles, and one-time invites in one region. This version does not share tool input, files, or workflow content.",
    team: "Team",
    regional: zh ? "区域内" : "Regional",
    loading: zh ? "正在读取团队空间…" : "Loading Team spaces…",
    unavailable: zh
      ? "团队空间尚未在当前部署开放。"
      : "Team spaces are not enabled in this deployment yet.",
    loadFailed: zh ? "无法读取团队空间。" : "Could not load Team spaces.",
    teamRequired: zh
      ? "创建团队空间需要有效的 Team 权益；受邀的免费账号仍可加入。"
      : "Creating a space requires active Team access. Invited Free accounts can still join.",
    createTitle: zh ? "创建团队空间" : "Create a Team space",
    name: zh ? "团队名称" : "Team name",
    create: zh ? "创建空间" : "Create space",
    reauth: zh
      ? "创建、加入或变更权限需要最近十分钟内完成登录验证。"
      : "Creating, joining, or changing access requires sign-in verification within the last ten minutes.",
    joinTitle: zh ? "使用邀请加入" : "Join with an invite",
    inviteToken: zh ? "一次性邀请令牌" : "One-time invite token",
    join: zh ? "加入团队" : "Join team",
    fragmentLoaded: zh
      ? "邀请已从链接载入，地址栏中的令牌已清除。确认后才会提交。"
      : "The invite was loaded and removed from the address bar. It is submitted only after you confirm.",
    empty: zh
      ? "尚未加入任何团队空间。"
      : "You have not joined a Team space yet.",
    members: zh ? "成员" : "Members",
    pending: zh ? "待使用邀请" : "Pending invites",
    audit: zh ? "近期权限事件" : "Recent access events",
    noAudit: zh ? "暂无权限事件。" : "No access events yet.",
    current: zh ? "当前账号" : "Current account",
    access: zh ? "空间访问" : "Space access",
    readOnly: zh ? "只读宽限" : "Read-only grace",
    active: zh ? "可管理" : "Manageable",
    ended: zh ? "权益已结束" : "Access ended",
    inviteRole: zh ? "邀请角色" : "Invite role",
    createInvite: zh ? "创建一次性邀请" : "Create one-time invite",
    inviteOnce: zh ? "仅在本页显示一次" : "Shown once on this page",
    inviteOnceBody: zh
      ? "服务器仅保存 HMAC。立即复制链接；刷新后无法找回，令牌不会写入本地存储。"
      : "The server stores only an HMAC. Copy the link now; it cannot be recovered after refresh and is never written to local storage.",
    copy: zh ? "复制邀请链接" : "Copy invite link",
    dismiss: zh ? "我已保存" : "I saved it",
    expires: zh ? "到期" : "Expires",
    revoke: zh ? "撤销" : "Revoke",
    remove: zh ? "移除" : "Remove",
    leave: zh ? "离开团队" : "Leave team",
    delete: zh ? "删除团队" : "Delete team",
    deletePhrase: zh
      ? `完整输入 ${deleteTeamConfirmation}`
      : `Type exactly ${deleteTeamConfirmation}`,
    failed: zh
      ? "操作未完成，请重试。"
      : "The operation did not complete. Try again.",
    success: zh ? "团队空间已更新。" : "Team space updated.",
    role: {
      owner: zh ? "所有者" : "Owner",
      admin: zh ? "管理员" : "Admin",
      member: zh ? "成员" : "Member",
      viewer: zh ? "查看者" : "Viewer",
    },
    event: {
      "team-created": zh ? "创建团队" : "Team created",
      "invite-created": zh ? "创建邀请" : "Invite created",
      "invite-revoked": zh ? "撤销邀请" : "Invite revoked",
      "member-joined": zh ? "成员加入" : "Member joined",
      "member-role-changed": zh ? "成员角色变更" : "Member role changed",
      "member-removed": zh ? "成员移除" : "Member removed",
    },
  };
}

function generateSecret() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  bytes.fill(0);
  return btoa(binary)
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/u, "");
}

function shortId(value: string | null) {
  return value ? `${value.slice(0, 8)}…` : "—";
}

export function TeamSpaces({
  locale,
  recentlyVerified,
  online,
  fetcher = fetch,
}: {
  locale: Locale;
  recentlyVerified: boolean;
  online: boolean;
  fetcher?: Fetcher;
}) {
  const text = copyFor(locale);
  const [response, setResponse] = React.useState<TeamListResponse | null>(null);
  const [unavailable, setUnavailable] = React.useState(false);
  const [name, setName] = React.useState("");
  const [inviteToken, setInviteToken] = React.useState("");
  const [fragmentLoaded, setFragmentLoaded] = React.useState(false);
  const [inviteRoles, setInviteRoles] = React.useState<
    Record<string, TeamInviteRole>
  >({});
  const [memberRoles, setMemberRoles] = React.useState<
    Record<string, TeamInviteRole>
  >({});
  const [deleteValues, setDeleteValues] = React.useState<
    Record<string, string>
  >({});
  const [generatedLink, setGeneratedLink] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [notice, setNotice] = React.useState<"success" | "error" | null>(null);

  const load = React.useCallback(async () => {
    try {
      const result = await fetcher("/api/account/teams", {
        cache: "no-store",
        headers: { Accept: "application/json" },
      });
      const value = (await result.json()) as TeamListResponse;
      if (
        !value ||
        typeof value !== "object" ||
        typeof value.ok !== "boolean" ||
        (value.ok && !Array.isArray(value.teams))
      ) {
        throw new Error("Invalid Team spaces response");
      }
      setUnavailable(result.status === 503);
      setResponse(value);
    } catch {
      setUnavailable(true);
      setResponse({ ok: false, error: "UNAVAILABLE" });
    }
  }, [fetcher]);

  React.useEffect(() => {
    const loadFragment = () => {
      const params = new URLSearchParams(window.location.hash.slice(1));
      const token = params.get("team-invite");
      if (!token) return;
      setInviteToken(token);
      setFragmentLoaded(true);
      window.history.replaceState(
        null,
        "",
        `${window.location.pathname}${window.location.search}`,
      );
    };
    loadFragment();
    window.addEventListener("hashchange", loadFragment);
    void load();
    return () => window.removeEventListener("hashchange", loadFragment);
  }, [load]);

  async function mutate(path: string, method: string, body: object) {
    if (!online) return false;
    setBusy(true);
    setNotice(null);
    try {
      const result = await fetcher(path, {
        method,
        cache: "no-store",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });
      const value = (await result.json()) as { ok?: boolean };
      if (!result.ok || !value.ok) throw new Error();
      setNotice("success");
      await load();
      return true;
    } catch {
      setNotice("error");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function createSpace(event: React.FormEvent) {
    event.preventDefault();
    const normalized = name.trim().replace(/\s+/gu, " ");
    if (!normalized || !recentlyVerified) return;
    const ok = await mutate("/api/account/teams", "POST", {
      schemaVersion: 1,
      requestId: crypto.randomUUID(),
      teamId: crypto.randomUUID(),
      name: normalized,
    });
    if (ok) setName("");
  }

  async function joinSpace(event: React.FormEvent) {
    event.preventDefault();
    if (!inviteToken || !recentlyVerified) return;
    const ok = await mutate("/api/account/team-invites/redeem", "POST", {
      schemaVersion: 1,
      requestId: crypto.randomUUID(),
      token: inviteToken.trim(),
    });
    if (ok) {
      setInviteToken("");
      setFragmentLoaded(false);
    }
  }

  async function createInvite(team: TeamSpaceSnapshot) {
    if (!recentlyVerified || team.access !== "write") return;
    const inviteId = crypto.randomUUID();
    const secret = generateSecret();
    const token = createTeamInviteToken(inviteId, secret);
    if (!token) return;
    const role = inviteRoles[team.id] ?? "member";
    const ok = await mutate(`/api/account/teams/${team.id}/invites`, "POST", {
      schemaVersion: 1,
      requestId: crypto.randomUUID(),
      inviteId,
      role,
      secret,
    });
    if (ok) {
      const root = `${window.location.origin}/${locale}/account`;
      setGeneratedLink(`${root}#team-invite=${encodeURIComponent(token)}`);
    }
  }

  const canMutate = online && recentlyVerified && !busy;

  return (
    <Card className="lg:col-span-2">
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2 text-base">
          <Users className="size-4" /> {text.title}
          <Badge variant="secondary">{text.team}</Badge>
          <Badge variant="outline" className="gap-1">
            <ShieldCheck className="size-3" /> {text.regional}
          </Badge>
        </CardTitle>
        <CardDescription>{text.description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <form className="space-y-2 rounded-md border p-4" onSubmit={joinSpace}>
          <h2 className="text-sm font-semibold">{text.joinTitle}</h2>
          <label className="text-xs font-medium" htmlFor="team-invite-token">
            {text.inviteToken}
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              id="team-invite-token"
              value={inviteToken}
              onChange={(event) => setInviteToken(event.target.value)}
              autoComplete="off"
              spellCheck={false}
            />
            <Button type="submit" disabled={!canMutate || !inviteToken.trim()}>
              <Link2 /> {text.join}
            </Button>
          </div>
          {fragmentLoaded ? (
            <p className="text-muted-foreground text-xs" role="status">
              {text.fragmentLoaded}
            </p>
          ) : null}
        </form>

        {response === null ? (
          <p className="text-muted-foreground flex items-center gap-2 text-xs">
            <LoaderCircle className="size-3.5 animate-spin" /> {text.loading}
          </p>
        ) : unavailable ? (
          <p className="text-muted-foreground text-xs">{text.unavailable}</p>
        ) : !response.ok ? (
          <p className="text-destructive text-xs">{text.loadFailed}</p>
        ) : (
          <>
            {response.canCreate ? (
              <form
                className="space-y-2 rounded-md border p-4"
                onSubmit={createSpace}
              >
                <h2 className="text-sm font-semibold">{text.createTitle}</h2>
                <label className="text-xs font-medium" htmlFor="team-name">
                  {text.name}
                </label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input
                    id="team-name"
                    maxLength={teamNameMaximumCharacters}
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                  />
                  <Button type="submit" disabled={!canMutate || !name.trim()}>
                    <Plus /> {text.create}
                  </Button>
                </div>
              </form>
            ) : (
              <p className="text-muted-foreground text-xs">
                {text.teamRequired}
              </p>
            )}

            {!recentlyVerified ? (
              <p className="text-destructive text-xs">{text.reauth}</p>
            ) : null}

            {generatedLink ? (
              <section className="bg-muted/45 space-y-2 rounded-md border p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <strong className="text-sm">{text.inviteOnce}</strong>
                  <Badge variant="secondary">{text.inviteOnce}</Badge>
                </div>
                <p className="text-muted-foreground text-xs">
                  {text.inviteOnceBody}
                </p>
                <Input
                  aria-label={text.inviteOnce}
                  readOnly
                  value={generatedLink}
                  spellCheck={false}
                />
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    onClick={() =>
                      void navigator.clipboard.writeText(generatedLink)
                    }
                  >
                    <Copy /> {text.copy}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setGeneratedLink(null)}
                  >
                    {text.dismiss}
                  </Button>
                </div>
              </section>
            ) : null}

            {response.teams.length === 0 ? (
              <p className="text-muted-foreground text-xs">{text.empty}</p>
            ) : (
              <div className="space-y-4">
                {response.teams.map((team) => {
                  const inviteOptions =
                    team.role === "owner"
                      ? teamInviteRoles
                      : teamInviteRoles.filter((role) => role !== "admin");
                  const mayManage =
                    team.role === "owner" || team.role === "admin";
                  return (
                    <section
                      key={team.id}
                      className="space-y-4 rounded-md border p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h2 className="font-semibold">{team.name}</h2>
                          <p className="text-muted-foreground text-xs">
                            {shortId(team.id)}
                          </p>
                        </div>
                        <div className="flex gap-2">
                          <Badge variant="outline">
                            {text.role[team.role]}
                          </Badge>
                          <Badge
                            variant={
                              team.access === "write" ? "secondary" : "outline"
                            }
                          >
                            {team.access === "write"
                              ? text.active
                              : team.access === "read"
                                ? text.readOnly
                                : text.ended}
                          </Badge>
                        </div>
                      </div>

                      {mayManage ? (
                        <div className="bg-muted/35 space-y-2 rounded-md p-3">
                          <label
                            className="text-xs font-medium"
                            htmlFor={`invite-role-${team.id}`}
                          >
                            {text.inviteRole}
                          </label>
                          <div className="flex flex-col gap-2 sm:flex-row">
                            <select
                              id={`invite-role-${team.id}`}
                              className="border-input bg-background h-9 rounded-md border px-3 text-sm"
                              value={inviteRoles[team.id] ?? "member"}
                              onChange={(event) =>
                                setInviteRoles((value) => ({
                                  ...value,
                                  [team.id]: event.target
                                    .value as TeamInviteRole,
                                }))
                              }
                            >
                              {inviteOptions.map((role) => (
                                <option key={role} value={role}>
                                  {text.role[role]}
                                </option>
                              ))}
                            </select>
                            <Button
                              type="button"
                              size="sm"
                              disabled={!canMutate || team.access !== "write"}
                              onClick={() => void createInvite(team)}
                            >
                              <Link2 /> {text.createInvite}
                            </Button>
                          </div>
                        </div>
                      ) : null}

                      <div>
                        <h3 className="mb-2 text-xs font-semibold tracking-wide uppercase">
                          {text.members} · {team.members.length}
                        </h3>
                        <ul className="space-y-2">
                          {team.members.map((member) => {
                            const self = member.current;
                            const manageable =
                              !self &&
                              member.role !== "owner" &&
                              (team.role === "owner" ||
                                (team.role === "admin" &&
                                  (member.role === "member" ||
                                    member.role === "viewer")));
                            const mayLeave = self && member.role !== "owner";
                            const roleOptions =
                              team.role === "owner"
                                ? teamInviteRoles
                                : teamInviteRoles.filter(
                                    (role) => role !== "admin",
                                  );
                            return (
                              <li
                                key={member.accountId}
                                className="flex flex-wrap items-center gap-2 rounded-md border p-2 text-xs"
                              >
                                <code className="mr-auto">
                                  {shortId(member.accountId)}
                                </code>
                                {self ? (
                                  <Badge variant="secondary">
                                    {text.current}
                                  </Badge>
                                ) : null}
                                {manageable && team.access === "write" ? (
                                  <>
                                    <select
                                      aria-label={`${text.members} ${shortId(member.accountId)}`}
                                      className="border-input bg-background h-8 rounded-md border px-2"
                                      value={
                                        memberRoles[member.accountId] ??
                                        member.role
                                      }
                                      onChange={(event) =>
                                        setMemberRoles((value) => ({
                                          ...value,
                                          [member.accountId]: event.target
                                            .value as TeamInviteRole,
                                        }))
                                      }
                                    >
                                      {roleOptions.map((role) => (
                                        <option key={role} value={role}>
                                          {text.role[role]}
                                        </option>
                                      ))}
                                    </select>
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="outline"
                                      disabled={!canMutate}
                                      onClick={() =>
                                        void mutate(
                                          `/api/account/teams/${team.id}/members/${member.accountId}`,
                                          "PATCH",
                                          {
                                            schemaVersion: 1,
                                            requestId: crypto.randomUUID(),
                                            role:
                                              memberRoles[member.accountId] ??
                                              member.role,
                                          },
                                        )
                                      }
                                    >
                                      {text.access}
                                    </Button>
                                  </>
                                ) : (
                                  <Badge variant="outline">
                                    {text.role[member.role]}
                                  </Badge>
                                )}
                                {manageable || mayLeave ? (
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    disabled={!canMutate}
                                    onClick={() =>
                                      void mutate(
                                        `/api/account/teams/${team.id}/members/${member.accountId}`,
                                        "DELETE",
                                        {
                                          schemaVersion: 1,
                                          requestId: crypto.randomUUID(),
                                        },
                                      )
                                    }
                                  >
                                    {mayLeave ? text.leave : text.remove}
                                  </Button>
                                ) : null}
                              </li>
                            );
                          })}
                        </ul>
                      </div>

                      {mayManage && team.invites.length > 0 ? (
                        <div>
                          <h3 className="mb-2 text-xs font-semibold tracking-wide uppercase">
                            {text.pending}
                          </h3>
                          <ul className="space-y-2">
                            {team.invites.map((invite) => (
                              <li
                                key={invite.id}
                                className="flex flex-wrap items-center gap-2 rounded-md border p-2 text-xs"
                              >
                                <code className="mr-auto">
                                  {shortId(invite.id)}
                                </code>
                                <Badge variant="outline">
                                  {text.role[invite.role]}
                                </Badge>
                                <span className="text-muted-foreground">
                                  {text.expires}:{" "}
                                  {new Intl.DateTimeFormat(locale, {
                                    dateStyle: "medium",
                                  }).format(invite.expiresAt)}
                                </span>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  disabled={!canMutate}
                                  onClick={() =>
                                    void mutate(
                                      `/api/account/teams/${team.id}/invites/${invite.id}`,
                                      "DELETE",
                                      {
                                        schemaVersion: 1,
                                        requestId: crypto.randomUUID(),
                                      },
                                    )
                                  }
                                >
                                  {text.revoke}
                                </Button>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : null}

                      <details>
                        <summary className="cursor-pointer text-xs font-semibold">
                          {text.audit}
                        </summary>
                        {team.audit.length === 0 ? (
                          <p className="text-muted-foreground mt-2 text-xs">
                            {text.noAudit}
                          </p>
                        ) : (
                          <ul className="mt-2 space-y-1 text-xs">
                            {team.audit.map((event) => (
                              <li key={event.id}>
                                {text.event[event.kind]} ·{" "}
                                {shortId(event.actorAccountId)} ·{" "}
                                {new Intl.DateTimeFormat(locale, {
                                  dateStyle: "medium",
                                }).format(event.occurredAt)}
                              </li>
                            ))}
                          </ul>
                        )}
                      </details>

                      {team.role === "owner" ? (
                        <div className="space-y-2 border-t pt-4">
                          <label
                            className="text-xs font-medium"
                            htmlFor={`delete-team-${team.id}`}
                          >
                            {text.deletePhrase}
                          </label>
                          <div className="flex flex-col gap-2 sm:flex-row">
                            <Input
                              id={`delete-team-${team.id}`}
                              value={deleteValues[team.id] ?? ""}
                              onChange={(event) =>
                                setDeleteValues((value) => ({
                                  ...value,
                                  [team.id]: event.target.value,
                                }))
                              }
                            />
                            <Button
                              type="button"
                              variant="destructive"
                              disabled={
                                !canMutate ||
                                deleteValues[team.id] !== deleteTeamConfirmation
                              }
                              onClick={() =>
                                void mutate(
                                  `/api/account/teams/${team.id}`,
                                  "DELETE",
                                  {
                                    schemaVersion: 1,
                                    requestId: crypto.randomUUID(),
                                    confirmation: deleteTeamConfirmation,
                                  },
                                )
                              }
                            >
                              <Trash2 /> {text.delete}
                            </Button>
                          </div>
                        </div>
                      ) : null}
                    </section>
                  );
                })}
              </div>
            )}
          </>
        )}
        {notice ? (
          <p
            className={
              notice === "error" ? "text-destructive text-xs" : "text-xs"
            }
            role="status"
          >
            {notice === "error" ? text.failed : text.success}
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
