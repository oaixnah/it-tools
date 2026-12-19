import type { Locale } from "../config";
import {
  formatLocalizedCopy,
  localizedCopy,
  type LocalizedCopy,
} from "../copy";

export type TeamSpaceRoleCopy = "owner" | "admin" | "member" | "viewer";

export type TeamSpaceEventCopy =
  | "team-created"
  | "invite-created"
  | "invite-revoked"
  | "member-joined"
  | "member-role-changed"
  | "member-removed";

export interface TeamSpacesCopy {
  title: string;
  description: string;
  team: string;
  regional: string;
  loading: string;
  unavailable: string;
  loadFailed: string;
  teamRequired: string;
  createTitle: string;
  name: string;
  create: string;
  reauth: string;
  joinTitle: string;
  inviteToken: string;
  join: string;
  fragmentLoaded: string;
  empty: string;
  members: string;
  pending: string;
  audit: string;
  noAudit: string;
  current: string;
  access: string;
  readOnly: string;
  active: string;
  ended: string;
  inviteRole: string;
  createInvite: string;
  inviteOnce: string;
  inviteOnceBody: string;
  copy: string;
  dismiss: string;
  expires: string;
  revoke: string;
  remove: string;
  leave: string;
  delete: string;
  deletePhrase: string;
  failed: string;
  success: string;
  role: Record<TeamSpaceRoleCopy, string>;
  event: Record<TeamSpaceEventCopy, string>;
}

type TeamSpacesCopyBundle = {
  ui: TeamSpacesCopy;
};

const zh: TeamSpacesCopyBundle = {
  ui: {
    title: "团队空间",
    description:
      "管理同一区域内的成员、角色和一次性邀请。此版本不共享工具输入、文件或工作流内容。",
    team: "Team",
    regional: "区域内",
    loading: "正在读取团队空间…",
    unavailable: "团队空间尚未在当前部署开放。",
    loadFailed: "无法读取团队空间。",
    teamRequired: "创建团队空间需要有效的 Team 权益；受邀的免费账号仍可加入。",
    createTitle: "创建团队空间",
    name: "团队名称",
    create: "创建空间",
    reauth: "创建、加入或变更权限需要最近十分钟内完成登录验证。",
    joinTitle: "使用邀请加入",
    inviteToken: "一次性邀请令牌",
    join: "加入团队",
    fragmentLoaded: "邀请已从链接载入，地址栏中的令牌已清除。确认后才会提交。",
    empty: "尚未加入任何团队空间。",
    members: "成员",
    pending: "待使用邀请",
    audit: "近期权限事件",
    noAudit: "暂无权限事件。",
    current: "当前账号",
    access: "空间访问",
    readOnly: "只读宽限",
    active: "可管理",
    ended: "权益已结束",
    inviteRole: "邀请角色",
    createInvite: "创建一次性邀请",
    inviteOnce: "仅在本页显示一次",
    inviteOnceBody:
      "服务器仅保存 HMAC。立即复制链接；刷新后无法找回，令牌不会写入本地存储。",
    copy: "复制邀请链接",
    dismiss: "我已保存",
    expires: "到期",
    revoke: "撤销",
    remove: "移除",
    leave: "离开团队",
    delete: "删除团队",
    deletePhrase: "完整输入 {confirmation}",
    failed: "操作未完成，请重试。",
    success: "团队空间已更新。",
    role: {
      owner: "所有者",
      admin: "管理员",
      member: "成员",
      viewer: "查看者",
    },
    event: {
      "team-created": "创建团队",
      "invite-created": "创建邀请",
      "invite-revoked": "撤销邀请",
      "member-joined": "成员加入",
      "member-role-changed": "成员角色变更",
      "member-removed": "成员移除",
    },
  },
};

const en: TeamSpacesCopyBundle = {
  ui: {
    title: "Team spaces",
    description:
      "Manage members, roles, and one-time invites in one region. This version does not share tool input, files, or workflow content.",
    team: "Team",
    regional: "Regional",
    loading: "Loading Team spaces…",
    unavailable: "Team spaces are not enabled in this deployment yet.",
    loadFailed: "Could not load Team spaces.",
    teamRequired:
      "Creating a space requires active Team access. Invited Free accounts can still join.",
    createTitle: "Create a Team space",
    name: "Team name",
    create: "Create space",
    reauth:
      "Creating, joining, or changing access requires sign-in verification within the last ten minutes.",
    joinTitle: "Join with an invite",
    inviteToken: "One-time invite token",
    join: "Join team",
    fragmentLoaded:
      "The invite was loaded and removed from the address bar. It is submitted only after you confirm.",
    empty: "You have not joined a Team space yet.",
    members: "Members",
    pending: "Pending invites",
    audit: "Recent access events",
    noAudit: "No access events yet.",
    current: "Current account",
    access: "Space access",
    readOnly: "Read-only grace",
    active: "Manageable",
    ended: "Access ended",
    inviteRole: "Invite role",
    createInvite: "Create one-time invite",
    inviteOnce: "Shown once on this page",
    inviteOnceBody:
      "The server stores only an HMAC. Copy the link now; it cannot be recovered after refresh and is never written to local storage.",
    copy: "Copy invite link",
    dismiss: "I saved it",
    expires: "Expires",
    revoke: "Revoke",
    remove: "Remove",
    leave: "Leave team",
    delete: "Delete team",
    deletePhrase: "Type exactly {confirmation}",
    failed: "The operation did not complete. Try again.",
    success: "Team space updated.",
    role: {
      owner: "Owner",
      admin: "Admin",
      member: "Member",
      viewer: "Viewer",
    },
    event: {
      "team-created": "Team created",
      "invite-created": "Invite created",
      "invite-revoked": "Invite revoked",
      "member-joined": "Member joined",
      "member-role-changed": "Member role changed",
      "member-removed": "Member removed",
    },
  },
};

export const teamSpacesCopyBundle: LocalizedCopy<TeamSpacesCopyBundle> = {
  zh,
  en,
};

export function teamSpacesCopyFor(
  locale: Locale,
  confirmation: string,
): TeamSpacesCopy {
  const copy = localizedCopy(locale, teamSpacesCopyBundle).ui;
  return {
    ...copy,
    deletePhrase: formatLocalizedCopy(copy.deletePhrase, { confirmation }),
  };
}
