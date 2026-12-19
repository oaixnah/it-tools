import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface AccountConfirmationsCopy {
  resetSyncKey: string;
  deleteAccount: string;
}

type AccountConfirmationsCopyBundle = {
  ui: AccountConfirmationsCopy;
};

const zh: AccountConfirmationsCopyBundle = {
  ui: {
    resetSyncKey: "重置加密同步",
    deleteAccount: "删除我的账号",
  },
};

const en: AccountConfirmationsCopyBundle = {
  ui: {
    resetSyncKey: "RESET ENCRYPTED SYNC",
    deleteAccount: "DELETE MY ACCOUNT",
  },
};

export const accountConfirmationsCopyBundle: LocalizedCopy<AccountConfirmationsCopyBundle> =
  {
    zh,
    en,
  };

export function accountConfirmationsCopyFor(
  locale: Locale,
): AccountConfirmationsCopy {
  return localizedCopy(locale, accountConfirmationsCopyBundle).ui;
}
