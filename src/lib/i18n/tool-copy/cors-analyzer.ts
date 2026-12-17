import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface CorsAnalyzerCopy {
  requestOrigin: string;
  targetUrl: string;
  method: string;
  requestHeaders: string;
  credentials: string;
  omit: string;
  include: string;
  responseHeaders: string;
  analyze: string;
  loadSample: string;
  clear: string;
  input: string;
  result: string;
  sameOrigin: string;
  preflightRequired: string;
  preflightAllowed: string;
  actualAllowed: string;
  readable: string;
  yes: string;
  no: string;
  nonSafe: string;
  exposed: string;
  reasons: string;
  warnings: string;
  none: string;
  empty: string;
  notice: string;
  copyReport: string;
  downloadReport: string;
  downloaded: string;
}

export interface CorsAnalyzerErrorCopy {
  invalidInput: string;
}

type CorsAnalyzerCopyBundle = {
  ui: CorsAnalyzerCopy;
  errors: CorsAnalyzerErrorCopy;
};

const zh: CorsAnalyzerCopyBundle = {
  ui: {
    requestOrigin: "请求源",
    targetUrl: "目标 URL",
    method: "请求方法",
    requestHeaders: "请求字段（可选）",
    credentials: "凭据模式",
    omit: "不包含凭据",
    include: "包含凭据",
    responseHeaders: "响应 CORS 字段",
    analyze: "分析",
    loadSample: "载入示例",
    clear: "清空",
    input: "请求与响应模型",
    result: "CORS 结论",
    sameOrigin: "同源",
    preflightRequired: "需要预检",
    preflightAllowed: "预检允许",
    actualAllowed: "实际响应允许",
    readable: "脚本可读取",
    yes: "是",
    no: "否",
    nonSafe: "非安全列名请求字段",
    exposed: "可读取响应字段",
    reasons: "原因",
    warnings: "警告",
    none: "无",
    empty: "填写请求模型与响应字段后，将在这里显示预检和实际响应判断。",
    notice:
      "依据 Fetch CORS 协议进行本地静态判断；不发送请求，也不模拟重定向、Private Network Access、扩展或代理。",
    copyReport: "复制报告",
    downloadReport: "下载报告",
    downloaded: "已开始下载",
  },
  errors: {
    invalidInput: "CORS 输入无效；请检查请求源、目标 URL、方法和 HTTP 字段。",
  },
};

const en: CorsAnalyzerCopyBundle = {
  ui: {
    requestOrigin: "Request origin",
    targetUrl: "Target URL",
    method: "Request method",
    requestHeaders: "Request fields (optional)",
    credentials: "Credentials mode",
    omit: "Omit credentials",
    include: "Include credentials",
    responseHeaders: "Response CORS fields",
    analyze: "Analyze",
    loadSample: "Load sample",
    clear: "Clear",
    input: "Request and response model",
    result: "CORS conclusions",
    sameOrigin: "Same origin",
    preflightRequired: "Preflight required",
    preflightAllowed: "Preflight allowed",
    actualAllowed: "Actual response allowed",
    readable: "Readable by script",
    yes: "Yes",
    no: "No",
    nonSafe: "Non-safelisted request headers",
    exposed: "Exposed response headers",
    reasons: "Reasons",
    warnings: "Warnings",
    none: "None",
    empty:
      "Enter the request model and response fields to evaluate preflight and actual response access.",
    notice:
      "Performs a local static Fetch CORS evaluation without sending requests or simulating redirects, Private Network Access, extensions, or proxies.",
    copyReport: "Copy report",
    downloadReport: "Download report",
    downloaded: "Download started",
  },
  errors: {
    invalidInput:
      "Invalid CORS input; check the request origin, target URL, method, and HTTP fields.",
  },
};

export const corsAnalyzerCopyBundle: LocalizedCopy<CorsAnalyzerCopyBundle> = {
  zh,
  en,
};

export function corsAnalyzerCopyFor(locale: Locale): CorsAnalyzerCopy {
  return localizedCopy(locale, corsAnalyzerCopyBundle).ui;
}

export function corsAnalyzerErrorCopyFor(
  locale: Locale,
): CorsAnalyzerErrorCopy {
  return localizedCopy(locale, corsAnalyzerCopyBundle).errors;
}
