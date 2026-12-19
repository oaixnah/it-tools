import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export type ToolPrivacySensitivity = "normal" | "personal" | "secret";
export type ToolPrivacyRetention = "none" | "session" | "account";

export interface ToolPrivacyCopy {
  badge: string;
  title: string;
  processingLabel: string;
  processingValue: string;
  sensitivityLabel: string;
  sensitivityValues: Record<ToolPrivacySensitivity, string>;
  retentionLabel: string;
  retentionValues: Record<ToolPrivacyRetention, string>;
  workspace: {
    disabledWithFileHandoff: string;
    disabledWithoutFileHandoff: string;
    enabled: string;
  };
}

type ToolPrivacyCopyBundle = {
  ui: ToolPrivacyCopy;
};

const zh: ToolPrivacyCopyBundle = {
  ui: {
    badge: "本地处理",
    title: "隐私与数据处理",
    processingLabel: "处理位置",
    processingValue: "仅在此浏览器中",
    sensitivityLabel: "敏感级别",
    sensitivityValues: {
      normal: "普通",
      personal: "个人",
      secret: "机密",
    },
    retentionLabel: "服务器保留",
    retentionValues: {
      none: "不保留",
      session: "会话期间",
      account: "账户内",
    },
    workspace: {
      disabledWithFileHandoff:
        "此工具不提供草稿、预设或执行历史；兼容文件仅可在当前应用内存中传递，10 分钟后失效，不会上传或写入本地存储。",
      disabledWithoutFileHandoff:
        "此工具不提供草稿、预设或执行历史；安全输出只保留在当前页面内存中，不会上传至服务器。",
      enabled:
        "执行历史默认关闭。只有在你为此工具明确开启后，浏览器才会在本地保存可恢复快照；不会上传至服务器。",
    },
  },
};

const en: ToolPrivacyCopyBundle = {
  ui: {
    badge: "Local processing",
    title: "Privacy & data handling",
    processingLabel: "Processing",
    processingValue: "Only in this browser",
    sensitivityLabel: "Sensitivity",
    sensitivityValues: {
      normal: "Normal",
      personal: "Personal",
      secret: "Secret",
    },
    retentionLabel: "Server retention",
    retentionValues: {
      none: "None",
      session: "For the session",
      account: "In your account",
    },
    workspace: {
      disabledWithFileHandoff:
        "Drafts, presets, and execution history are unavailable. Compatible files can be handed off only through current app memory, expire after 10 minutes, and are never uploaded or written to local storage.",
      disabledWithoutFileHandoff:
        "Drafts, presets, and execution history are unavailable for this tool. Sensitive output stays only in the current page memory and is never uploaded.",
      enabled:
        "Execution history is off by default. Restorable snapshots are saved locally only after you explicitly enable it for this tool; nothing is uploaded.",
    },
  },
};

export const toolPrivacyCopyBundle: LocalizedCopy<ToolPrivacyCopyBundle> = {
  zh,
  en,
};

export function toolPrivacyCopyFor(locale: Locale): ToolPrivacyCopy {
  return localizedCopy(locale, toolPrivacyCopyBundle).ui;
}
