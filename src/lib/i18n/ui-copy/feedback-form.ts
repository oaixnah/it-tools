import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export type FeedbackFormCategory =
  "bug" | "idea" | "content" | "privacy" | "other";

export type FeedbackFormAvailabilityReason =
  "configuration-unavailable" | "provider-unavailable-in-region" | null;

interface FeedbackFormCopyBase {
  title: string;
  description: string;
  category: string;
  categories: Record<FeedbackFormCategory, string>;
  message: string;
  messageHint: string;
  email: string;
  consent: string;
  provider: string;
  offline: string;
  submit: string;
  sending: string;
  success: string;
  invalid: string;
  rateLimited: string;
  verification: string;
  failed: string;
  offlineError: string;
  verificationUnavailable: string;
  retryVerification: string;
}

export interface FeedbackFormCopy extends FeedbackFormCopyBase {
  unavailable: string;
}

interface FeedbackFormCopySource extends FeedbackFormCopyBase {
  unavailable: {
    default: string;
    providerUnavailableInRegion: string;
  };
}

type FeedbackFormCopyBundle = {
  ui: FeedbackFormCopySource;
};

const zh: FeedbackFormCopyBundle = {
  ui: {
    title: "提交反馈",
    description:
      "请勿填写密码、令牌或工具输入内容。反馈不会读取剪贴板、草稿或历史。",
    unavailable: {
      default: "反馈目前暂不可用。帮助内容仍可正常阅读。",
      providerUnavailableInRegion:
        "中国大陆区反馈尚未接入国内供应商，且不会转发到非大陆区域。帮助内容仍可正常阅读。",
    },
    category: "问题类型",
    categories: {
      bug: "问题或故障",
      idea: "功能建议",
      content: "内容问题",
      privacy: "隐私问题",
      other: "其他",
    },
    message: "反馈内容",
    messageHint: "20–4000 字",
    email: "联系邮箱（可选）",
    consent: "我授权维护者通过此邮箱联系我",
    provider:
      "提交后，反馈正文和可选邮箱将通过 Resend 发给维护邮箱；Cloudflare Turnstile 处理验证信息；Upstash 仅保存匿名限流计数。",
    offline: "离线时无法提交；当前内容会保留到离开本页。",
    submit: "提交反馈",
    sending: "提交中…",
    success: "反馈已接收，参考编号：",
    invalid: "请检查字段并完成验证。",
    rateLimited: "提交过于频繁，请稍后再试。",
    verification: "验证失败，已生成新的验证，请重试。",
    failed: "暂时无法投递，请稍后重试。",
    offlineError: "当前离线，恢复网络后再提交。",
    verificationUnavailable: "验证组件加载失败，请重试。",
    retryVerification: "重试验证",
  },
};

const en: FeedbackFormCopyBundle = {
  ui: {
    title: "Send feedback",
    description:
      "Do not include passwords, tokens, or tool input. Feedback never reads your clipboard, drafts, or history.",
    unavailable: {
      default:
        "Feedback is temporarily unavailable. Help content remains available.",
      providerUnavailableInRegion:
        "Feedback is not yet connected to mainland China providers and is never forwarded to the global region. Help content remains available.",
    },
    category: "Category",
    categories: {
      bug: "Bug or issue",
      idea: "Feature idea",
      content: "Content issue",
      privacy: "Privacy concern",
      other: "Other",
    },
    message: "Feedback",
    messageHint: "20–4000 characters",
    email: "Contact email (optional)",
    consent: "I authorize the maintainers to contact me at this address",
    provider:
      "On submission, Resend sends the feedback and optional email to the maintainer mailbox; Cloudflare Turnstile processes verification data; Upstash stores only anonymous rate-limit counters.",
    offline:
      "Submission is unavailable offline; your current text remains until you leave this page.",
    submit: "Send feedback",
    sending: "Sending…",
    success: "Feedback received. Reference: ",
    invalid: "Check the fields and complete verification.",
    rateLimited: "Too many submissions. Please try again later.",
    verification:
      "Verification failed. A new challenge is ready; please try again.",
    failed: "Delivery is temporarily unavailable. Please try again.",
    offlineError: "You are offline. Reconnect before submitting.",
    verificationUnavailable: "Verification could not load. Please retry.",
    retryVerification: "Retry verification",
  },
};

export const feedbackFormCopyBundle: LocalizedCopy<FeedbackFormCopyBundle> = {
  zh,
  en,
};

export function feedbackFormCopyFor(
  locale: Locale,
  reason: FeedbackFormAvailabilityReason,
): FeedbackFormCopy {
  const copy = localizedCopy(locale, feedbackFormCopyBundle).ui;
  return {
    ...copy,
    unavailable:
      reason === "provider-unavailable-in-region"
        ? copy.unavailable.providerUnavailableInRegion
        : copy.unavailable.default,
  };
}
