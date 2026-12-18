import type { UnixPermissionsRequest } from "@/lib/tools/unix-permissions/types";
import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

type UnixPermissionMode = UnixPermissionsRequest["mode"];

export interface UnixPermissionsCopy {
  mode: string;
  modes: Readonly<Record<UnixPermissionMode, string>>;
  run: string;
  clear: string;
  inputs: string;
  result: string;
  input: string;
  base: string;
  expression: string;
  inputPlaceholder: string;
  expressionPlaceholder: string;
  octal: string;
  symbolic: string;
  command: string;
  emptyResult: string;
  notice: string;
  copy: string;
  copyReport: string;
  downloadReport: string;
  downloaded: string;
}

export interface UnixPermissionsErrorCopy {
  fieldBase: string;
  fieldExpression: string;
  fieldMode: string;
  emptyInput: string;
  limitExpression: string;
  limitMode: string;
  invalidExpression: string;
  unsupportedValue: string;
  invalidMode: string;
}

type UnixPermissionsCopyBundle = {
  ui: UnixPermissionsCopy;
  errors: UnixPermissionsErrorCopy;
};

const zh: UnixPermissionsCopyBundle = {
  ui: {
    mode: "操作模式",
    modes: {
      convert: "转换权限模式",
      apply: "应用 chmod 表达式",
    },
    run: "计算",
    clear: "清空",
    inputs: "权限输入",
    result: "规范结果",
    input: "权限模式",
    base: "基础权限模式",
    expression: "chmod 表达式",
    inputPlaceholder: "例如 755、4755 或 rwxr-xr-x",
    expressionPlaceholder: "例如 u+x,g-w,o=r",
    octal: "四位八进制",
    symbolic: "符号权限",
    command: "chmod 命令",
    emptyResult: "输入权限并点击计算后，将在这里显示规范结果。",
    notice:
      "所有转换都在本地完成。表达式必须显式指定 u、g、o 或 a；支持 +、-、= 与 rwxst，不支持省略主体、X、权限复制或其他 GNU 扩展。",
    copy: "复制",
    copyReport: "复制完整报告",
    downloadReport: "下载报告",
    downloaded: "已开始下载",
  },
  errors: {
    fieldBase: "基础权限",
    fieldExpression: "chmod 表达式",
    fieldMode: "权限模式",
    emptyInput: "请输入{field}。",
    limitExpression: "chmod 表达式最多 {maximum} 个字符。",
    limitMode: "权限模式最多 {maximum} 个字符。",
    invalidExpression:
      "chmod 表达式无效；请显式指定 u、g、o 或 a，并仅使用 +、-、= 与 rwxst。",
    unsupportedValue: "所选操作模式不受支持。",
    invalidMode: "权限模式无效；请输入三/四位八进制或 9 字符符号权限。",
  },
};

const en: UnixPermissionsCopyBundle = {
  ui: {
    mode: "Operation mode",
    modes: {
      convert: "Convert permission mode",
      apply: "Apply chmod expression",
    },
    run: "Calculate",
    clear: "Clear",
    inputs: "Permission input",
    result: "Normalized result",
    input: "Permission mode",
    base: "Base permission mode",
    expression: "chmod expression",
    inputPlaceholder: "For example, 755, 4755, or rwxr-xr-x",
    expressionPlaceholder: "For example, u+x,g-w,o=r",
    octal: "Four-digit octal",
    symbolic: "Symbolic permissions",
    command: "chmod command",
    emptyResult:
      "Enter permissions and choose Calculate to see normalized results.",
    notice:
      "All conversion stays local. Expressions require an explicit u, g, o, or a target and support +, -, =, and rwxst. Omitted targets, X, permission copying, and other GNU extensions are not supported.",
    copy: "Copy",
    copyReport: "Copy full report",
    downloadReport: "Download report",
    downloaded: "Download started",
  },
  errors: {
    fieldBase: "base permission",
    fieldExpression: "chmod expression",
    fieldMode: "permission mode",
    emptyInput: "Enter {field}.",
    limitExpression:
      "The chmod expression can contain up to {maximum} characters.",
    limitMode: "The permission mode can contain up to {maximum} characters.",
    invalidExpression:
      "Invalid chmod expression; specify u, g, o, or a explicitly and use only +, -, =, and rwxst.",
    unsupportedValue: "The selected operation mode is not supported.",
    invalidMode:
      "Invalid permission mode; enter a three- or four-digit octal mode or a 9-character symbolic mode.",
  },
};

export const unixPermissionsCopyBundle: LocalizedCopy<UnixPermissionsCopyBundle> =
  {
    zh,
    en,
  };

export function unixPermissionsCopyFor(locale: Locale): UnixPermissionsCopy {
  return localizedCopy(locale, unixPermissionsCopyBundle).ui;
}

export function unixPermissionsErrorCopyFor(
  locale: Locale,
): UnixPermissionsErrorCopy {
  return localizedCopy(locale, unixPermissionsCopyBundle).errors;
}
