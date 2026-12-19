import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface WorkflowsPageCopy {
  title: string;
  description: string;
}

type WorkflowsPageCopyBundle = {
  ui: WorkflowsPageCopy;
};

const zh: WorkflowsPageCopyBundle = {
  ui: {
    title: "已保存工作流",
    description:
      "在本地保存兼容 IT Tools 的处理顺序，并可主动开启端到端加密同步；不保存工具内容。",
  },
};

const en: WorkflowsPageCopyBundle = {
  ui: {
    title: "Saved workflows",
    description:
      "Save ordered paths through compatible IT Tools locally, with optional end-to-end encrypted sync and no saved tool content.",
  },
};

export const workflowsPageCopyBundle: LocalizedCopy<WorkflowsPageCopyBundle> = {
  zh,
  en,
};

export function workflowsPageCopyFor(locale: Locale): WorkflowsPageCopy {
  return localizedCopy(locale, workflowsPageCopyBundle).ui;
}
