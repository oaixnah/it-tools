import type { Locale } from "../config";
import {
  formatLocalizedCopy,
  localizedCopy,
  type LocalizedCopy,
} from "../copy";

export interface ProPlanRowCopy {
  feature: string;
  free: string | null;
  pro: string | null;
  team: string | null;
}

export interface ProPageCopy {
  metadataTitle: string;
  metadataDescription: string;
  back: string;
  eyebrow: string;
  title: string;
  description: string;
  price: string;
  annual: string;
  trial: string;
  available: string;
  preview: string;
  regionUnavailable: string;
  availableBody: string;
  previewBody: string;
  regionUnavailableBody: string;
  startTrial: string;
  openAccount: string;
  useFree: string;
  compareTitle: string;
  compareBody: string;
  plan: string;
  free: string;
  pro: string;
  team: string;
  included: string;
  notIncluded: string;
  previewLabel: string;
  rows: ProPlanRowCopy[];
  neverTitle: string;
  neverBody: string;
  syncTitle: string;
  syncBody: string;
  apiTitle: string;
  apiBody: string;
  regionTitle: string;
  regionBody: string;
  exitTitle: string;
  exitBody: string;
  teamNotice: string;
  learnMore: string;
  exploreSavedWorkflows: string;
}

type ProPageCopyBundle = {
  ui: ProPageCopy;
};

const zh: ProPageCopyBundle = {
  ui: {
    metadataTitle: "Pro 方案与价格",
    metadataDescription:
      "比较 IT Tools 免费、Pro 与 Team 能力，了解价格、区域、隐私和降级出口。",
    back: "返回首页",
    eyebrow: "Pro 价值与方案",
    title: "本地工作永久免费，只为连接能力付费",
    description:
      "{count} 个本地工具、文件批处理和已保存工作流不设付费墙。Pro 面向需要跨设备加密同步或用 API 自动处理 JSON 的用户。",
    price: "USD 5 / 月",
    annual: "或 USD 48 / 年，每年省 USD 12",
    trial: "14 天无卡试用，仅限首次符合条件的账号",
    available: "国际区已可订阅",
    preview: "方案预览 · 尚未开放销售",
    regionUnavailable: "中国大陆区尚未开放 Pro",
    availableBody: "登录后可选择月付或年付并开始试用。结账由 Stripe 托管。",
    previewBody:
      "当前不会创建收费。账号、同步与支付完成区域上线验证后，结账入口才会启用。",
    regionUnavailableBody:
      "本地工具仍完整可用。中国大陆区未来使用独立主体、身份、数据库和国内支付，不接入国际区 Stripe。",
    startTrial: "登录并开始试用",
    openAccount: "查看账号状态",
    useFree: "继续使用免费工具",
    compareTitle: "方案对比",
    compareBody:
      "Pro 不会削减免费功能；它只增加需要服务器或跨设备连接的能力。Team 目前仅是治理预览，尚未销售。",
    plan: "能力",
    free: "免费",
    pro: "Pro",
    team: "Team",
    included: "包含",
    notIncluded: "不包含",
    previewLabel: "预览",
    rows: [
      {
        feature: "{count} 个本地工具与离线处理",
        free: "完整",
        pro: "完整",
        team: "完整",
      },
      {
        feature: "本地文件批处理与工作流",
        free: "每设备 50 条",
        pro: "每设备 50 条",
        team: "每设备 50 条",
      },
      {
        feature: "端到端加密工作流同步",
        free: null,
        pro: "50 条 · 2 MiB",
        team: "包含",
      },
      {
        feature: "JSON Automation API",
        free: null,
        pro: "60 次 / Key / 小时",
        team: "600 次 / Key / 小时",
      },
      {
        feature: "团队空间、角色与邀请",
        free: null,
        pro: null,
        team: "仅权限治理预览",
      },
    ],
    neverTitle: "免费版不会失去什么",
    neverBody:
      "工具输入、输出、文件、密钥、草稿、预设、历史、本地批处理和本地工作流不会因为 Pro 上线而被限制。登录也不会读取或上传这些内容。",
    syncTitle: "加密同步",
    syncBody:
      "浏览器加密已保存工作流配置；服务器只保存密文和无内容墓碑，永远拿不到恢复码或工作流明文。",
    apiTitle: "Automation API",
    apiBody:
      "只有你主动发送到 API 的 JSON 会进入所在区域服务器内存；输入和输出不写数据库、日志、历史或同步。",
    regionTitle: "两个独立区域",
    regionBody:
      "非中国大陆使用新加坡数据平面；中国大陆未来使用独立应用和国内供应商。首版不提供跨区账号、同步或团队。",
    exitTitle: "可以退出，不锁住本地工作",
    exitBody:
      "欠费后最多 7 天只读；取消后提供 30 天只读出口期。同步写入和 Automation API 会停止，但设备上的免费工具与本地工作流继续可用。",
    teamNotice:
      "Team 尚未销售。当前 V1 只管理同一区域的空间、角色、邀请和权限事件，不共享工具内容、文件或工作流。",
    learnMore: "查看隐私与功能限制",
    exploreSavedWorkflows: "查看已保存工作流",
  },
};

const en: ProPageCopyBundle = {
  ui: {
    metadataTitle: "Pro plans and pricing",
    metadataDescription:
      "Compare IT Tools Free, Pro, and Team capabilities, including pricing, regions, privacy, and downgrade paths.",
    back: "Back to home",
    eyebrow: "Pro value and plans",
    title: "Local work stays free. Pay only for connected capabilities.",
    description:
      "All {count} local tools, file batching, and saved workflows stay outside the paywall. Pro is for people who need encrypted cross-device sync or API-driven JSON automation.",
    price: "USD 5 / month",
    annual: "Or USD 48 / year — save USD 12 annually",
    trial: "14-day no-card trial for first-time eligible accounts",
    available: "Available in the global region",
    preview: "Plan preview · sales not open",
    regionUnavailable: "Pro is not yet available in mainland China",
    availableBody:
      "Sign in to choose monthly or annual billing and start the trial. Checkout is hosted by Stripe.",
    previewBody:
      "No charge can be created right now. Checkout will activate only after accounts, sync, and billing pass regional launch verification.",
    regionUnavailableBody:
      "Local tools remain fully available. Mainland China will use a separate entity, identity plane, database, and domestic billing instead of global Stripe.",
    startTrial: "Sign in and start trial",
    openAccount: "View account status",
    useFree: "Keep using free tools",
    compareTitle: "Compare plans",
    compareBody:
      "Pro does not remove Free features; it only adds capabilities that need a server or cross-device connection. Team is currently a governance preview and is not for sale.",
    plan: "Capability",
    free: "Free",
    pro: "Pro",
    team: "Team",
    included: "Included",
    notIncluded: "Not included",
    previewLabel: "Preview",
    rows: [
      {
        feature: "{count} local tools and offline processing",
        free: "Full",
        pro: "Full",
        team: "Full",
      },
      {
        feature: "Local file batching and workflows",
        free: "50 per device",
        pro: "50 per device",
        team: "50 per device",
      },
      {
        feature: "End-to-end encrypted workflow sync",
        free: null,
        pro: "50 workflows · 2 MiB",
        team: "Included",
      },
      {
        feature: "JSON Automation API",
        free: null,
        pro: "60 runs / key / hour",
        team: "600 runs / key / hour",
      },
      {
        feature: "Team spaces, roles, and invites",
        free: null,
        pro: null,
        team: "Governance preview only",
      },
    ],
    neverTitle: "What Free never loses",
    neverBody:
      "Tool inputs, outputs, files, keys, drafts, presets, history, local batching, and local workflows will not be restricted when Pro launches. Signing in does not read or upload them.",
    syncTitle: "Encrypted sync",
    syncBody:
      "The browser encrypts saved workflow configurations. The server stores only ciphertext and content-free tombstones, never recovery codes or workflow plaintext.",
    apiTitle: "Automation API",
    apiBody:
      "Only JSON you explicitly send to the API enters regional server memory. Inputs and outputs are not written to databases, logs, history, or sync.",
    regionTitle: "Two isolated regions",
    regionBody:
      "Outside mainland China uses the Singapore data plane; mainland China will use a separate app and domestic providers. V1 has no cross-region account, sync, or team access.",
    exitTitle: "A clear exit without locking local work",
    exitBody:
      "Past-due accounts get up to 7 days of read-only access; cancellation includes a 30-day read-only exit window. Sync writes and the Automation API stop, while free tools and local workflows on each device remain available.",
    teamNotice:
      "Team is not for sale. V1 only governs same-region spaces, roles, invites, and access events; it does not share tool content, files, or workflows.",
    learnMore: "Read privacy and feature limits",
    exploreSavedWorkflows: "Explore saved workflows",
  },
};

export const proPageCopyBundle: LocalizedCopy<ProPageCopyBundle> = {
  zh,
  en,
};

export function proPageCopyFor(locale: Locale, toolCount: number): ProPageCopy {
  const copy = localizedCopy(locale, proPageCopyBundle).ui;
  return {
    ...copy,
    description: formatLocalizedCopy(copy.description, { count: toolCount }),
    rows: copy.rows.map((row) => ({
      ...row,
      feature: formatLocalizedCopy(row.feature, { count: toolCount }),
    })),
  };
}
