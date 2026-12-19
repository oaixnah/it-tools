import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface CommitMessageBuilderCopy {
  build: string;
  sample: string;
  reset: string;
  type: string;
  scope: string;
  description: string;
  body: string;
  breaking: string;
  breakingDescription: string;
  footers: string;
  addFooter: string;
  removeFooter: string;
  token: string;
  value: string;
  output: string;
  empty: string;
  copy: string;
  download: string;
  downloaded: string;
  verified: string;
  privacy: string;
  limits: string;
}

export interface CommitMessageBuilderErrorCopy {
  emptyDescription: string;
  emptyBreakingDescription: string;
  limitExceeded: string;
  invalidScope: string;
  invalidFooters: string;
  ambiguousBody: string;
  invalidField: string;
}

type CommitMessageBuilderCopyBundle = {
  ui: CommitMessageBuilderCopy;
  errors: CommitMessageBuilderErrorCopy;
};

const zh: CommitMessageBuilderCopyBundle = {
  ui: {
    build: "生成提交消息",
    sample: "载入示例",
    reset: "重置",
    type: "类型",
    scope: "范围（可选）",
    description: "简短描述",
    body: "正文（可选）",
    breaking: "破坏性变更",
    breakingDescription: "破坏性变更说明",
    footers: "Footer",
    addFooter: "添加 Footer",
    removeFooter: "删除 Footer",
    token: "Token",
    value: "值",
    output: "提交消息",
    empty: "填写简短描述后生成提交消息。",
    copy: "复制消息",
    download: "下载消息",
    downloaded: "已开始下载",
    verified: "共享解析器自校验通过",
    privacy:
      "生成和自校验都在当前浏览器完成，不读取仓库、不调用 Git、不连接远端。历史仅在你启用后保存；安全预设不含任何用户文本。",
    limits:
      "最多 64 KiB、1,000 行、每行 512 字节和 100 项 Footer；固定下载名为 commit-message.txt。",
  },
  errors: {
    emptyDescription: "请填写不带首尾空白的单行简短描述。",
    emptyBreakingDescription: "请填写破坏性变更说明。",
    limitExceeded:
      "输入超过 64 KiB、1,000 行、每行 512 字节、100 项 Footer 或首行长度限制。",
    invalidScope: "范围格式无效。",
    invalidFooters: "Footer 的 Token 或值无效或重复。",
    ambiguousBody: "正文结尾与 Footer 语法产生歧义。",
    invalidField: "字段格式无效，请检查描述、正文和破坏性变更设置。",
  },
};

const en: CommitMessageBuilderCopyBundle = {
  ui: {
    build: "Build commit message",
    sample: "Load sample",
    reset: "Reset",
    type: "Type",
    scope: "Scope (optional)",
    description: "Short description",
    body: "Body (optional)",
    breaking: "Breaking change",
    breakingDescription: "Breaking change description",
    footers: "Footers",
    addFooter: "Add footer",
    removeFooter: "Remove footer",
    token: "Token",
    value: "Value",
    output: "Commit message",
    empty: "Enter a short description, then build the commit message.",
    copy: "Copy message",
    download: "Download message",
    downloaded: "Download started",
    verified: "Verified by the shared parser",
    privacy:
      "Generation and self-validation stay in this browser. No repository is read, Git is never invoked, and no remote is contacted. History is saved only if enabled; safe presets exclude all user text.",
    limits:
      "Up to 64 KiB, 1,000 lines, 512 bytes per line, and 100 footers. The fixed download name is commit-message.txt.",
  },
  errors: {
    emptyDescription:
      "Enter a single-line short description without leading or trailing whitespace.",
    emptyBreakingDescription: "Enter a breaking change description.",
    limitExceeded:
      "Input exceeds the limits of 64 KiB, 1,000 lines, 512 bytes per line, 100 footers, or the header length limit.",
    invalidScope: "The scope format is invalid.",
    invalidFooters: "A footer token or value is invalid or duplicated.",
    ambiguousBody: "The end of the body is ambiguous with footer syntax.",
    invalidField:
      "A field is invalid. Check the description, body, and breaking change settings.",
  },
};

export const commitMessageBuilderCopyBundle: LocalizedCopy<CommitMessageBuilderCopyBundle> =
  {
    zh,
    en,
  };

export function commitMessageBuilderCopyFor(
  locale: Locale,
): CommitMessageBuilderCopy {
  return localizedCopy(locale, commitMessageBuilderCopyBundle).ui;
}

export function commitMessageBuilderErrorCopyFor(
  locale: Locale,
): CommitMessageBuilderErrorCopy {
  return localizedCopy(locale, commitMessageBuilderCopyBundle).errors;
}
