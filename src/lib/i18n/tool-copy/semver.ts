import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface SemverCopy {
  mode: string;
  modes: {
    compare: string;
    range: string;
  };
  run: string;
  clear: string;
  inputs: string;
  result: string;
  left: string;
  right: string;
  version: string;
  range: string;
  versionPlaceholder: string;
  rangePlaceholder: string;
  normalizedLeft: string;
  normalizedRight: string;
  relationship: string;
  comparison: string;
  normalizedVersion: string;
  satisfies: string;
  matchedAlternative: string;
  yes: string;
  no: string;
  none: string;
  emptyResult: string;
  notice: string;
  copy: string;
  copyReport: string;
  downloadReport: string;
  downloaded: string;
}

export interface SemverErrorCopy {
  leftLabel: string;
  rightLabel: string;
  versionLabel: string;
  rangeLabel: string;
  modeLabel: string;
  emptyInput: string;
  rangeLimit: string;
  versionLimit: string;
  unsupportedMode: string;
  invalidRange: string;
  invalidVersion: string;
}

type SemverCopyBundle = {
  ui: SemverCopy;
  errors: SemverErrorCopy;
};

const zh: SemverCopyBundle = {
  ui: {
    mode: "操作模式",
    modes: {
      compare: "比较版本",
      range: "测试版本范围",
    },
    run: "运行",
    clear: "清空",
    inputs: "SemVer 输入",
    result: "求值结果",
    left: "左侧版本",
    right: "右侧版本",
    version: "待测试版本",
    range: "版本范围",
    versionPlaceholder: "例如 1.2.3-beta.1+build.5",
    rangePlaceholder: "例如 ^1.2.3 || ~2.0.0",
    normalizedLeft: "规范左侧版本",
    normalizedRight: "规范右侧版本",
    relationship: "优先级关系",
    comparison: "比较值",
    normalizedVersion: "规范版本",
    satisfies: "是否满足范围",
    matchedAlternative: "匹配分支",
    yes: "是",
    no: "否",
    none: "无",
    emptyResult: "输入严格 SemVer 并运行后，将在这里显示比较或范围结果。",
    notice:
      "所有求值都在本地完成。版本必须符合 SemVer 2.0 严格格式；范围支持比较符、AND、||、连字符、~、^、部分版本和通配符。预发布版本仅匹配同核心版本的显式预发布比较符。",
    copy: "复制",
    copyReport: "复制完整报告",
    downloadReport: "下载报告",
    downloaded: "已开始下载",
  },
  errors: {
    leftLabel: "左侧版本",
    rightLabel: "右侧版本",
    versionLabel: "待测试版本",
    rangeLabel: "版本范围",
    modeLabel: "操作模式",
    emptyInput: "请输入{field}。",
    rangeLimit: "版本范围最多 {maximum} 个字符。",
    versionLimit: "语义化版本最多 {maximum} 个字符。",
    unsupportedMode: "所选操作模式不受支持。",
    invalidRange:
      "版本范围无效；请使用受支持的比较符、AND、||、连字符、~、^、部分版本或通配符。",
    invalidVersion:
      "{field}无效；请输入包含主版本、次版本和修订号的严格 SemVer 2.0 版本。",
  },
};

const en: SemverCopyBundle = {
  ui: {
    mode: "Operation mode",
    modes: {
      compare: "Compare versions",
      range: "Test version range",
    },
    run: "Run",
    clear: "Clear",
    inputs: "SemVer input",
    result: "Evaluation result",
    left: "Left version",
    right: "Right version",
    version: "Version to test",
    range: "Version range",
    versionPlaceholder: "For example, 1.2.3-beta.1+build.5",
    rangePlaceholder: "For example, ^1.2.3 || ~2.0.0",
    normalizedLeft: "Normalized left version",
    normalizedRight: "Normalized right version",
    relationship: "Precedence relationship",
    comparison: "Comparison value",
    normalizedVersion: "Normalized version",
    satisfies: "Satisfies range",
    matchedAlternative: "Matched alternative",
    yes: "Yes",
    no: "No",
    none: "None",
    emptyResult:
      "Enter strict SemVer values and choose Run to see comparison or range results.",
    notice:
      "All evaluation stays local. Versions must use strict SemVer 2.0 syntax. Ranges support comparators, AND, ||, hyphens, ~, ^, partial versions, and wildcards. Prereleases only match explicit prerelease comparators with the same core version.",
    copy: "Copy",
    copyReport: "Copy full report",
    downloadReport: "Download report",
    downloaded: "Download started",
  },
  errors: {
    leftLabel: "Left version",
    rightLabel: "Right version",
    versionLabel: "Version to test",
    rangeLabel: "Version range",
    modeLabel: "Operation mode",
    emptyInput: "Enter {field}.",
    rangeLimit: "Version range must be at most {maximum} characters.",
    versionLimit: "Semantic version must be at most {maximum} characters.",
    unsupportedMode: "The selected operation mode is not supported.",
    invalidRange:
      "Invalid version range; use supported comparators, AND, ||, hyphens, ~, ^, partial versions, or wildcards.",
    invalidVersion:
      "{field} is invalid; enter strict SemVer 2.0 with major, minor, and patch versions.",
  },
};

export const semverCopyBundle: LocalizedCopy<SemverCopyBundle> = {
  zh,
  en,
};

export function semverCopyFor(locale: Locale): SemverCopy {
  return localizedCopy(locale, semverCopyBundle).ui;
}

export function semverErrorCopyFor(locale: Locale): SemverErrorCopy {
  return localizedCopy(locale, semverCopyBundle).errors;
}
