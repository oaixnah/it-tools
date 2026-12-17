import type { RegexTemplate } from "@/lib/tools/regex/types";
import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface RegexTesterCopy {
  pattern: string;
  text: string;
  replacement: string;
  run: string;
  cancel: string;
  matches: string;
  replaced: string;
  noMatches: string;
  templates: string;
  flags: string;
  custom: string;
  upload: string;
  copy: string;
  download: string;
  editHistory: string;
  undo: string;
  redo: string;
}

export type RegexTesterTemplateLabels = Record<RegexTemplate["id"], string>;

type RegexTesterCopyBundle = {
  ui: RegexTesterCopy;
  templates: RegexTesterTemplateLabels;
};

const zh: RegexTesterCopyBundle = {
  ui: {
    pattern: "正则表达式",
    text: "测试文本",
    replacement: "替换为",
    run: "运行正则",
    cancel: "取消",
    matches: "匹配与捕获组",
    replaced: "替换预览",
    noMatches: "没有匹配项。",
    templates: "常用表达式",
    flags: "正则标志",
    custom: "自定义",
    upload: "上传文本文件",
    copy: "复制替换结果",
    download: "下载替换结果",
    editHistory: "编辑历史",
    undo: "撤销",
    redo: "重做",
  },
  templates: {
    email: "邮箱",
    url: "URL",
    ipv4: "IPv4 地址",
    uuid: "UUID",
    "iso-date": "ISO 日期",
    "hex-color": "十六进制颜色",
  },
};

const en: RegexTesterCopyBundle = {
  ui: {
    pattern: "Regular expression",
    text: "Test text",
    replacement: "Replace with",
    run: "Run regex",
    cancel: "Cancel",
    matches: "Matches and capture groups",
    replaced: "Replacement preview",
    noMatches: "No matches.",
    templates: "Common expressions",
    flags: "Regex flags",
    custom: "Custom",
    upload: "Upload text file",
    copy: "Copy replacement",
    download: "Download replacement",
    editHistory: "Edit history",
    undo: "Undo",
    redo: "Redo",
  },
  templates: {
    email: "Email",
    url: "URL",
    ipv4: "IPv4 address",
    uuid: "UUID",
    "iso-date": "ISO date",
    "hex-color": "Hex color",
  },
};

export const regexTesterCopyBundle: LocalizedCopy<RegexTesterCopyBundle> = {
  zh,
  en,
};

export function regexTesterCopyFor(locale: Locale): RegexTesterCopy {
  return localizedCopy(locale, regexTesterCopyBundle).ui;
}

export function regexTesterTemplateLabelsFor(
  locale: Locale,
): RegexTesterTemplateLabels {
  return localizedCopy(locale, regexTesterCopyBundle).templates;
}
