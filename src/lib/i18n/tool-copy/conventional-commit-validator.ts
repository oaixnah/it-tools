import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface ConventionalCommitValidatorCopy {
  validate: string;
  sample: string;
  reset: string;
  input: string;
  inputHelp: string;
  placeholder: string;
  showWarnings: string;
  privacy: string;
  boundary: string;
  report: string;
  valid: string;
  invalid: string;
  errors: string;
  warnings: string;
  type: string;
  scope: string;
  breaking: string;
  yes: string;
  no: string;
  none: string;
  diagnostics: string;
  noDiagnostics: string;
  copy: string;
  download: string;
  downloaded: string;
  empty: string;
}

export interface ConventionalCommitValidatorErrorCopy {
  empty: string;
  limitExceeded: string;
  invalidText: string;
}

export type ConventionalCommitValidatorDiagnosticCopy = Record<string, string>;

type ConventionalCommitValidatorCopyBundle = {
  ui: ConventionalCommitValidatorCopy;
  errors: ConventionalCommitValidatorErrorCopy;
  diagnostics: ConventionalCommitValidatorDiagnosticCopy;
};

const zh: ConventionalCommitValidatorCopyBundle = {
  ui: {
    validate: "校验提交消息",
    sample: "载入示例",
    reset: "重置",
    input: "Conventional Commit 消息",
    inputHelp: "最多 64 KiB、1,000 行、每行 512 字节；不会读取仓库或调用 Git。",
    placeholder: "feat(parser): accept deterministic input",
    showWarnings: "显示长度与风格警告",
    privacy:
      "所有解析都在当前浏览器完成，不访问 .git 或远端。历史仅在你启用后保存；安全预设不含提交消息文本。",
    boundary:
      "结果只判断首版语法与团队约定，不证明变更内容、issue 关联或发布语义正确。",
    report: "校验报告",
    valid: "有效",
    invalid: "需要修正",
    errors: "错误",
    warnings: "警告",
    type: "类型",
    scope: "范围",
    breaking: "破坏性变更",
    yes: "是",
    no: "否",
    none: "无",
    diagnostics: "诊断",
    noDiagnostics: "没有诊断。",
    copy: "复制 JSON",
    download: "下载 JSON",
    downloaded: "已开始下载",
    empty: "输入提交消息后运行校验。",
  },
  errors: {
    empty: "请输入提交消息。",
    limitExceeded: "提交消息不能超过 64 KiB、1,000 行或每行 512 字节。",
    invalidText: "提交消息必须是有效文本且不能包含 NUL 字节。",
  },
  diagnostics: {
    INVALID_HEADER: "首行必须使用 <类型>[可选范围][!]: <描述>。",
    UNSUPPORTED_TYPE: "提交类型不在首版内置目录中。",
    HEADER_TOO_LONG: "首行超过 100 个 UTF-16 代码单元。",
    DESCRIPTION_TOO_LONG: "描述超过 72 个 UTF-16 代码单元。",
    DESCRIPTION_TRAILING_PERIOD: "描述按约定不以句点结尾。",
    MISSING_BLANK_LINE: "正文或 footer 与首行之间必须有空行。",
    TOO_MANY_FOOTERS: "Footer 不能超过 100 项。",
    EMPTY_FOOTER_VALUE: "Footer 必须包含值。",
    DUPLICATE_FOOTER: "Footer Token 重复。",
    BREAKING_DETAIL_MISSING:
      "破坏性首行应使用 BREAKING CHANGE footer 说明细节。",
  },
};

const en: ConventionalCommitValidatorCopyBundle = {
  ui: {
    validate: "Validate commit message",
    sample: "Load sample",
    reset: "Reset",
    input: "Conventional Commit message",
    inputHelp:
      "Up to 64 KiB, 1,000 lines, and 512 bytes per line. No repository is read and Git is never invoked.",
    placeholder: "feat(parser): accept deterministic input",
    showWarnings: "Show length and style warnings",
    privacy:
      "All parsing stays in this browser; .git and remotes are never accessed. History is saved only if enabled, and safe presets exclude commit message text.",
    boundary:
      "Results check only the version-one syntax and conventions. They do not prove the change, issue link, or release meaning is correct.",
    report: "Validation report",
    valid: "Valid",
    invalid: "Needs changes",
    errors: "errors",
    warnings: "warnings",
    type: "Type",
    scope: "Scope",
    breaking: "Breaking",
    yes: "Yes",
    no: "No",
    none: "None",
    diagnostics: "Diagnostics",
    noDiagnostics: "No diagnostics.",
    copy: "Copy JSON",
    download: "Download JSON",
    downloaded: "Download started",
    empty: "Enter a commit message, then validate it.",
  },
  errors: {
    empty: "Enter a commit message.",
    limitExceeded:
      "The commit message must not exceed 64 KiB, 1,000 lines, or 512 bytes per line.",
    invalidText:
      "The commit message must be valid text and must not contain NUL bytes.",
  },
  diagnostics: {
    INVALID_HEADER:
      "The header must use <type>[optional scope][!]: <description>.",
    UNSUPPORTED_TYPE:
      "The commit type is not in the version-one built-in list.",
    HEADER_TOO_LONG: "The header exceeds 100 UTF-16 code units.",
    DESCRIPTION_TOO_LONG: "The description exceeds 72 UTF-16 code units.",
    DESCRIPTION_TRAILING_PERIOD:
      "By convention, the description does not end with a period.",
    MISSING_BLANK_LINE:
      "A blank line is required between the header and body or footers.",
    TOO_MANY_FOOTERS: "There can be at most 100 footers.",
    EMPTY_FOOTER_VALUE: "A footer must include a value.",
    DUPLICATE_FOOTER: "The footer token is duplicated.",
    BREAKING_DETAIL_MISSING:
      "A breaking header should explain details with a BREAKING CHANGE footer.",
  },
};

export const conventionalCommitValidatorCopyBundle: LocalizedCopy<ConventionalCommitValidatorCopyBundle> =
  {
    zh,
    en,
  };

export function conventionalCommitValidatorCopyFor(
  locale: Locale,
): ConventionalCommitValidatorCopy {
  return localizedCopy(locale, conventionalCommitValidatorCopyBundle).ui;
}

export function conventionalCommitValidatorErrorCopyFor(
  locale: Locale,
): ConventionalCommitValidatorErrorCopy {
  return localizedCopy(locale, conventionalCommitValidatorCopyBundle).errors;
}

export function conventionalCommitValidatorDiagnosticCopyFor(
  locale: Locale,
): ConventionalCommitValidatorDiagnosticCopy {
  return localizedCopy(locale, conventionalCommitValidatorCopyBundle)
    .diagnostics;
}
