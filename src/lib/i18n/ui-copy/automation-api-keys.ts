import type { Locale } from "../config";
import {
  formatLocalizedCopy,
  localizedCopy,
  type LocalizedCopy,
} from "../copy";

interface AutomationApiKeysCopyBase {
  title: string;
  description: string;
  pro: string;
  loading: string;
  unavailable: string;
  upgrade: string;
  learnPro: string;
  entitlementUnavailable: string;
  name: string;
  namePlaceholder: string;
  create: string;
  reauth: string;
  createFailed: string;
  loadFailed: string;
  oneTime: string;
  oneTimeBody: string;
  tokenLabel: string;
  copy: string;
  download: string;
  dismiss: string;
  active: string;
  empty: string;
  never: string;
  lastUsed: string;
  expires: string;
  revoke: string;
  revokeConfirm: string;
  endpoint: string;
  operations: string;
}

export interface AutomationApiKeysCopy extends AutomationApiKeysCopyBase {
  limits(keys: number, runs: number): string;
}

interface AutomationApiKeysCopySource extends AutomationApiKeysCopyBase {
  limits: string;
}

type AutomationApiKeysCopyBundle = {
  ui: AutomationApiKeysCopySource;
};

const zh: AutomationApiKeysCopyBundle = {
  ui: {
    title: "Automation API",
    description:
      "用区域 API Key 调用受控 JSON 格式化操作。JSON 明文会进入当前区域服务器内存，但不会写入数据库、日志、历史或同步。",
    pro: "Pro",
    loading: "正在读取 API Key…",
    unavailable: "当前区域尚未开放 Automation API。",
    upgrade:
      "Automation API 是 Pro 能力；免费本地 JSON Formatter 保持完整可用。",
    learnPro: "了解 Pro 方案",
    entitlementUnavailable:
      "当前权益状态不允许 Automation API 写入；请查看上方 Pro 与账单状态。本地 JSON Formatter 仍完整可用。",
    limits:
      "最多 {keys} 个有效 Key；每 Key 每小时 {runs} 次，账号总量为其两倍。",
    name: "Key 名称",
    namePlaceholder: "例如：CI 格式化",
    create: "创建 API Key",
    reauth: "创建或撤销 Key 需要最近十分钟内重新登录验证。",
    createFailed: "无法创建 API Key，请重试。",
    loadFailed: "无法读取 API Key。",
    oneTime: "仅显示一次",
    oneTimeBody:
      "立即复制或下载。服务器只保存 HMAC，关闭或刷新页面后无法找回此 Key。",
    tokenLabel: "新 API Key",
    copy: "复制",
    download: "下载",
    dismiss: "我已保存",
    active: "有效 Key",
    empty: "尚未创建 API Key。",
    never: "从未使用",
    lastUsed: "上次使用",
    expires: "到期",
    revoke: "撤销",
    revokeConfirm: "撤销后立即失效且无法恢复。确定继续吗？",
    endpoint: "JSON Formatter 端点",
    operations:
      "支持 format、minify、validate、sort、repair；单次输入 64 KiB。",
  },
};

const en: AutomationApiKeysCopyBundle = {
  ui: {
    title: "Automation API",
    description:
      "Use a regional API key for controlled JSON formatting operations. JSON plaintext enters server memory in this region but is never written to the database, logs, history, or sync.",
    pro: "Pro",
    loading: "Loading API keys…",
    unavailable: "Automation API is not enabled in this region yet.",
    upgrade:
      "Automation API is a Pro capability. The local JSON Formatter remains fully available for free.",
    learnPro: "Learn about Pro",
    entitlementUnavailable:
      "The current entitlement does not allow Automation API writes. Review Pro & billing above. The local JSON Formatter remains fully available.",
    limits:
      "Up to {keys} active keys; {runs} runs per key each hour and twice that per account.",
    name: "Key name",
    namePlaceholder: "For example: CI formatter",
    create: "Create API key",
    reauth:
      "Creating or revoking a key requires sign-in verification within the last ten minutes.",
    createFailed: "Could not create the API key. Try again.",
    loadFailed: "Could not load API keys.",
    oneTime: "Shown once",
    oneTimeBody:
      "Copy or download it now. The server stores only an HMAC, so this key cannot be recovered after refresh or navigation.",
    tokenLabel: "New API key",
    copy: "Copy",
    download: "Download",
    dismiss: "I saved it",
    active: "Active keys",
    empty: "No API keys yet.",
    never: "Never used",
    lastUsed: "Last used",
    expires: "Expires",
    revoke: "Revoke",
    revokeConfirm: "Revocation is immediate and cannot be undone. Continue?",
    endpoint: "JSON Formatter endpoint",
    operations:
      "Supports format, minify, validate, sort, and repair with a 64 KiB input limit.",
  },
};

export const automationApiKeysCopyBundle: LocalizedCopy<AutomationApiKeysCopyBundle> =
  {
    zh,
    en,
  };

export function automationApiKeysCopyFor(
  locale: Locale,
): AutomationApiKeysCopy {
  const copy = localizedCopy(locale, automationApiKeysCopyBundle).ui;
  return {
    ...copy,
    limits: (keys, runs) => formatLocalizedCopy(copy.limits, { keys, runs }),
  };
}
