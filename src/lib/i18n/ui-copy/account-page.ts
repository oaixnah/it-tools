import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface AccountPageCopy {
  title: string;
  description: string;
}

type AccountPageCopyBundle = {
  ui: AccountPageCopy;
};

const zh: AccountPageCopyBundle = {
  ui: {
    title: "账号与设备",
    description:
      "管理 IT Tools 的安全登录、Pro/Team 权益、团队空间和活动设备。",
  },
};

const en: AccountPageCopyBundle = {
  ui: {
    title: "Account & devices",
    description:
      "Manage secure sign-in, Pro/Team access, Team spaces, and active IT Tools devices.",
  },
};

export const accountPageCopyBundle: LocalizedCopy<AccountPageCopyBundle> = {
  zh,
  en,
};

export function accountPageCopyFor(locale: Locale): AccountPageCopy {
  return localizedCopy(locale, accountPageCopyBundle).ui;
}
