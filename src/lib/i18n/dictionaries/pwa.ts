import type { Locale } from "../config";

export interface PwaDictionary {
  pwa: {
    offline: string;
    offlineDescription: string;
    backOnline: string;
    updateAvailable: string;
    updateAction: string;
    manifest: {
      name: string;
      shortName: string;
      description: string;
      lang: string;
    };
    offlinePage: {
      title: string;
      description: string;
      homeLabel: string;
    };
    offlineShell: {
      loading: {
        title: string;
        description: string;
      };
      unavailable: {
        title: string;
        description: string;
      };
    };
  };
}

const zh: PwaDictionary = {
  pwa: {
    offline: "离线",
    offlineDescription: "网络已断开，已缓存的本地工具仍可继续使用。",
    backOnline: "网络连接已恢复。",
    updateAvailable: "新版本已就绪，请在确认可以离开当前输入后手动刷新。",
    updateAction: "刷新更新",
    manifest: {
      name: "IT Tools — 隐私优先的开发者工具",
      shortName: "IT Tools",
      description: "在浏览器本地完成常用数据转换和开发任务。",
      lang: "zh-CN",
    },
    offlinePage: {
      title: "当前页面尚未缓存",
      description: "请恢复网络后重试。已经安装的本地工具仍可从缓存中打开。",
      homeLabel: "中文首页",
    },
    offlineShell: {
      loading: {
        title: "正在打开离线工具",
        description: "正在从已安装的本地资源恢复工作区。",
      },
      unavailable: {
        title: "无法打开此离线工具",
        description: "该地址不是已注册的本地工具。请返回首页选择工具。",
      },
    },
  },
};

const en: PwaDictionary = {
  pwa: {
    offline: "Offline",
    offlineDescription: "You are offline. Cached local tools remain available.",
    backOnline: "You are back online.",
    updateAvailable:
      "A new version is ready. Refresh when it is safe to leave your current input.",
    updateAction: "Refresh",
    manifest: {
      name: "IT Tools — Privacy-first developer utilities",
      shortName: "IT Tools",
      description:
        "Run common data conversion and developer tasks locally in your browser.",
      lang: "en",
    },
    offlinePage: {
      title: "This page is not cached yet",
      description:
        "Reconnect and try again. Installed local tools remain available from the offline cache.",
      homeLabel: "English home",
    },
    offlineShell: {
      loading: {
        title: "Opening offline tool",
        description: "Restoring the workspace from installed local resources.",
      },
      unavailable: {
        title: "This offline tool is unavailable",
        description:
          "This address is not a registered local tool. Return home and choose a tool.",
      },
    },
  },
};

export const pwaDictionaries: Record<Locale, PwaDictionary> = { zh, en };
