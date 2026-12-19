import type { Locale } from "../config";
import {
  formatLocalizedCopy,
  localizedCopy,
  type LocalizedCopy,
} from "../copy";

export type AccountAuthenticationMethod =
  "email-magic-link" | "github-oauth" | "passkey";

export type AccountBillingState =
  "none" | "trialing" | "active" | "past_due" | "canceled";

interface AccountWorkbenchCopyBase {
  title: string;
  description: string;
  loading: string;
  unavailable: string;
  unavailableBody: string;
  offline: string;
  signInTitle: string;
  signInBody: string;
  email: string;
  emailPlaceholder: string;
  sendLink: string;
  sent: string;
  sendFailed: string;
  or: string;
  github: string;
  signedIn: string;
  accountId: string;
  dataRegion: string;
  globalRegion: string;
  chinaRegion: string;
  plan: string;
  free: string;
  pro: string;
  teamPlan: string;
  sync: string;
  syncUnavailable: string;
  billing: string;
  comparePlans: string;
  billingState: string;
  billingStates: Record<AccountBillingState, string>;
  proOffer: string;
  monthly: string;
  yearly: string;
  manageBilling: string;
  billingClosed: string;
  billingPrivacy: string;
  billingFailed: string;
  devices: string;
  current: string;
  expires: string;
  noDevices: string;
  signOut: string;
  revokeAll: string;
  revokeConfirm: string;
  actionFailed: string;
  refresh: string;
  privacy: string;
  lifecycleTitle: string;
  lifecycleBody: string;
  resetTitle: string;
  resetBody: string;
  deleteTitle: string;
  deleteBody: string;
  resetAction: string;
  deleteAction: string;
  reauth: string;
  resetDone: string;
  deleteDone: string;
  lifecycleFailed: string;
  externalFailed: string;
  localCleanupFailed: string;
  authenticationMethods: Record<AccountAuthenticationMethod, string>;
  sessionBadge: string;
}

export interface AccountWorkbenchCopy extends AccountWorkbenchCopyBase {
  typePhrase(phrase: string): string;
}

interface AccountWorkbenchCopySource extends AccountWorkbenchCopyBase {
  typePhrase: string;
}

type AccountWorkbenchCopyBundle = {
  ui: AccountWorkbenchCopySource;
};

const zh: AccountWorkbenchCopyBundle = {
  ui: {
    title: "账号与设备",
    description:
      "登录仅用于 Pro/Team 权益、主动开启的加密同步、Automation API 和团队权限；本地工具继续无需账号。",
    loading: "正在读取账号状态…",
    unavailable: "账号服务暂不可用",
    unavailableBody:
      "本地工具不受影响。部署方完成账号环境配置后，此处会自动启用。",
    offline: "离线时不能登录或管理会话。",
    signInTitle: "登录或创建账号",
    signInBody:
      "Magic Link 五分钟内有效且只能使用一次。邮箱只用于登录和你明确授权的联系。",
    email: "邮箱",
    emailPlaceholder: "name@example.com",
    sendLink: "发送 Magic Link",
    sent: "登录链接已发送，请检查邮箱。",
    sendFailed: "发送失败，请稍后重试。",
    or: "或者",
    github: "使用 GitHub 继续",
    signedIn: "已登录",
    accountId: "账号 ID",
    dataRegion: "数据区域",
    globalRegion: "非中国大陆 · 新加坡",
    chinaRegion: "中国大陆",
    plan: "当前方案",
    free: "免费",
    pro: "Pro",
    teamPlan: "Team",
    sync: "加密工作流同步",
    syncUnavailable: "尚未开放",
    billing: "Pro 与账单",
    comparePlans: "比较 Free、Pro 与 Team",
    billingState: "账单状态",
    billingStates: {
      none: "无订阅",
      trialing: "试用中",
      active: "有效",
      past_due: "付款逾期 · 只读",
      canceled: "已取消",
    },
    proOffer:
      "Pro 提供 50 条已保存工作流的端到端加密同步，以及受控 JSON Automation API。首次符合条件的账号含 14 天无卡试用；本地工具始终免费。",
    monthly: "月付 USD 5",
    yearly: "年付 USD 48",
    manageBilling: "管理账单",
    billingClosed: "Pro 尚未开放销售，因此当前不会产生收费。",
    billingPrivacy:
      "结账与账单管理会跳转到 Stripe；Stripe 会处理付款与法定账务数据，但不会收到工具内容或工作流明文。",
    billingFailed: "暂时无法打开安全账单页面，请重试。",
    devices: "登录设备",
    current: "当前设备",
    expires: "到期",
    noDevices: "没有可显示的活动会话。",
    signOut: "退出当前设备",
    revokeAll: "撤销全部会话",
    revokeConfirm: "这会立即退出所有设备。确定继续吗？",
    actionFailed: "操作失败，请重试。",
    refresh: "重新加载",
    privacy: "设备列表不会显示会话令牌或 IP 地址。账号 API 永不进入 PWA 缓存。",
    lifecycleTitle: "数据与账号生命周期",
    lifecycleBody:
      "这些操作不可撤销，要求最近十分钟内完成登录验证和完整输入确认短语。",
    resetTitle: "重置加密同步密钥",
    resetBody:
      "永久删除此账号的云端工作流密文和墓碑，撤销全部设备会话，并移除此设备的同步密钥。本地工作流不会删除；重新登录后可创建新密钥。",
    deleteTitle: "删除账号",
    deleteBody:
      "立即撤销全部会话并删除在线账号、身份关联、权益投影、工作流密文、Automation API Key、团队成员关系及其用量指纹；由此账号拥有的团队空间也会删除。区域清理作业会在 24 小时目标内归档匿名删除标记并清理支付客户资料；依法保留的账务记录不受此操作控制。本设备的本地工作流不会删除。",
    typePhrase: "完整输入：{phrase}",
    resetAction: "永久重置同步",
    deleteAction: "永久删除账号",
    reauth: "当前会话已超过最近验证窗口。请退出并重新登录后再执行。",
    resetDone:
      "云端同步资料、本设备同步密钥和全部会话已删除；本地工作流保持不变。",
    deleteDone:
      "账号和全部会话已删除；区域匿名账本归档与支付资料清理已进入队列，本设备的本地工作流保持不变。",
    lifecycleFailed: "操作未完成，服务器数据和本地密钥保持不变。",
    externalFailed: "支付侧清理未完成，因此账号没有删除。请稍后重试。",
    localCleanupFailed:
      "服务器操作已完成且旧密钥已失效，但此浏览器未能移除本地同步密钥；本地工作流保持不变。",
    authenticationMethods: {
      "email-magic-link": "邮箱 Magic Link",
      "github-oauth": "GitHub OAuth",
      passkey: "Passkey",
    },
    sessionBadge: "同源安全会话",
  },
};

const en: AccountWorkbenchCopyBundle = {
  ui: {
    title: "Account & devices",
    description:
      "Sign-in is only for Pro/Team access, opt-in encrypted sync, the Automation API, and Team governance. Local tools remain account-free.",
    loading: "Loading account status…",
    unavailable: "Account service unavailable",
    unavailableBody:
      "Local tools are unaffected. This area will activate when the deployment configures account services.",
    offline: "Sign-in and session management require a connection.",
    signInTitle: "Sign in or create an account",
    signInBody:
      "Magic Links expire after five minutes and are single-use. Your email is used only for sign-in and contact you explicitly authorize.",
    email: "Email",
    emailPlaceholder: "name@example.com",
    sendLink: "Send Magic Link",
    sent: "Sign-in link sent. Check your email.",
    sendFailed: "Could not send the link. Try again later.",
    or: "or",
    github: "Continue with GitHub",
    signedIn: "Signed in",
    accountId: "Account ID",
    dataRegion: "Data region",
    globalRegion: "Outside mainland China · Singapore",
    chinaRegion: "Mainland China",
    plan: "Current plan",
    free: "Free",
    pro: "Pro",
    teamPlan: "Team",
    sync: "Encrypted workflow sync",
    syncUnavailable: "Not enabled",
    billing: "Pro & billing",
    comparePlans: "Compare Free, Pro, and Team",
    billingState: "Billing status",
    billingStates: {
      none: "No subscription",
      trialing: "Trial",
      active: "Active",
      past_due: "Past due · read only",
      canceled: "Canceled",
    },
    proOffer:
      "Pro adds end-to-end encrypted sync for 50 saved workflows plus the controlled JSON Automation API. Eligible accounts get one 14-day trial without a card; local tools always stay free.",
    monthly: "USD 5 monthly",
    yearly: "USD 48 yearly",
    manageBilling: "Manage billing",
    billingClosed: "Pro sales are not open yet, so no charge can be created.",
    billingPrivacy:
      "Checkout and billing management open on Stripe. Stripe handles payment and required billing data, but never receives tool content or workflow plaintext.",
    billingFailed: "The secure billing page could not be opened. Try again.",
    devices: "Signed-in devices",
    current: "Current device",
    expires: "Expires",
    noDevices: "No active sessions to display.",
    signOut: "Sign out this device",
    revokeAll: "Revoke all sessions",
    revokeConfirm: "This signs out every device immediately. Continue?",
    actionFailed: "The action failed. Try again.",
    refresh: "Reload",
    privacy:
      "The device list never exposes session tokens or IP addresses. Account APIs are never stored in the PWA cache.",
    lifecycleTitle: "Data & account lifecycle",
    lifecycleBody:
      "These actions are irreversible and require sign-in verification within the last ten minutes plus the full confirmation phrase.",
    resetTitle: "Reset encrypted sync key",
    resetBody:
      "Permanently deletes this account's cloud workflow ciphertext and tombstones, revokes every device session, and removes this device's sync key. Local workflows remain; sign in again to create a new key.",
    deleteTitle: "Delete account",
    deleteBody:
      "Immediately revokes every session and deletes the online account, identity links, entitlement projection, workflow ciphertext, Automation API keys, Team memberships, and usage fingerprints; Team spaces owned by this account are also deleted. A regional cleanup job targets 24 hours to archive the anonymous deletion marker and remove payment customer data; legally retained billing records remain outside this operation. Local workflows on this device are not deleted.",
    typePhrase: "Type exactly: {phrase}",
    resetAction: "Permanently reset sync",
    deleteAction: "Permanently delete account",
    reauth:
      "This session is outside the recent-verification window. Sign out and sign in again before continuing.",
    resetDone:
      "Cloud sync data, this device's sync key, and every session were deleted. Local workflows remain unchanged.",
    deleteDone:
      "The account and all sessions were deleted. Regional anonymous-ledger delivery and payment cleanup are queued; local workflows on this device remain unchanged.",
    lifecycleFailed:
      "The operation did not complete. Server data and the local key remain unchanged.",
    externalFailed:
      "Payment-side cleanup did not complete, so the account was not deleted. Try again later.",
    localCleanupFailed:
      "The server operation completed and the old key is invalid, but this browser could not remove its local sync key. Local workflows remain unchanged.",
    authenticationMethods: {
      "email-magic-link": "Email Magic Link",
      "github-oauth": "GitHub OAuth",
      passkey: "Passkey",
    },
    sessionBadge: "Same-origin secure session",
  },
};

export const accountWorkbenchCopyBundle: LocalizedCopy<AccountWorkbenchCopyBundle> =
  {
    zh,
    en,
  };

export function accountWorkbenchCopyFor(locale: Locale): AccountWorkbenchCopy {
  const copy = localizedCopy(locale, accountWorkbenchCopyBundle).ui;
  return {
    ...copy,
    typePhrase: (phrase) => formatLocalizedCopy(copy.typePhrase, { phrase }),
  };
}
