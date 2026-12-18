import type { OtpMode } from "@/lib/tools/otp/types";
import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface OtpWorkbenchCopy {
  mode: string;
  modes: Record<OtpMode, string>;
  algorithm: string;
  digits: string;
  period: string;
  counter: string;
  window: string;
  import: string;
  importPlaceholder: string;
  importAction: string;
  issuer: string;
  issuerPlaceholder: string;
  account: string;
  accountPlaceholder: string;
  secret: string;
  secretPlaceholder: string;
  generateSecret: string;
  showSecret: string;
  hideSecret: string;
  copySecret: string;
  currentCode: string;
  waiting: string;
  remaining: string;
  copyCode: string;
  verifyCode: string;
  verifyPlaceholder: string;
  verify: string;
  matched: string;
  mismatched: string;
  matchedCounter: string;
  advance: string;
  uri: string;
  copyUri: string;
  showQr: string;
  hideQr: string;
  downloadQr: string;
  qrAlt: string;
  qrWarning: string;
  localNotice: string;
  sha1Notice: string;
  importSuccess: string;
  qrGenerationFailed: string;
}

export interface OtpWorkbenchErrorCopy {
  secretLimit: string;
  secretInvalid: string;
  uri: string;
  account: string;
  issuer: string;
  algorithm: string;
  digits: string;
  period: string;
  counter: string;
  code: string;
  window: string;
  crypto: string;
  fallback: string;
}

export interface OtpWorkbenchWarningCopy {
  issuerMismatch: string;
  unsupportedParameters: string;
}

type OtpWorkbenchCopyBundle = {
  ui: OtpWorkbenchCopy;
  warnings: OtpWorkbenchWarningCopy;
  errors: OtpWorkbenchErrorCopy;
};

const zh: OtpWorkbenchCopyBundle = {
  ui: {
    mode: "模式",
    modes: { totp: "TOTP", hotp: "HOTP" },
    algorithm: "算法",
    digits: "位数",
    period: "周期（秒）",
    counter: "计数器",
    window: "校验窗口",
    import: "Base32 密钥或 otpauth URI",
    importPlaceholder: "粘贴 Base32 密钥或 otpauth:// URI，然后导入",
    importAction: "导入",
    issuer: "服务方（Issuer）",
    issuerPlaceholder: "例如 Example",
    account: "账户标签",
    accountPlaceholder: "alice@example.com",
    secret: "Base32 共享密钥",
    secretPlaceholder: "输入或生成安全密钥",
    generateSecret: "生成密钥",
    showSecret: "显示密钥",
    hideSecret: "隐藏密钥",
    copySecret: "复制密钥",
    currentCode: "当前验证码",
    waiting: "输入有效密钥后生成",
    remaining: "剩余秒数",
    copyCode: "复制验证码",
    verifyCode: "待校验验证码",
    verifyPlaceholder: "输入验证码",
    verify: "校验",
    matched: "验证码匹配",
    mismatched: "验证码不匹配",
    matchedCounter: "命中计数器",
    advance: "使用下一个计数器",
    uri: "otpauth URI",
    copyUri: "复制 URI",
    showQr: "显示配置二维码",
    hideQr: "隐藏二维码",
    downloadQr: "下载 SVG",
    qrAlt: "包含 OTP 配置的二维码",
    qrWarning: "二维码包含共享密钥。仅向你信任的验证器展示。",
    localNotice:
      "共享密钥、验证码和二维码仅在当前浏览器中由 Web Crypto 处理，不会上传。",
    sha1Notice:
      "SHA-1 在此仅用于 OTP 兼容；新的非 OTP 安全设计应使用更强算法。",
    importSuccess: "配置已导入。",
    qrGenerationFailed: "无法生成二维码。",
  },
  warnings: {
    issuerMismatch: "标签中的 Issuer 与查询参数不同，已采用查询参数。",
    unsupportedParameters: "已忽略不支持的参数：{parameters}。",
  },
  errors: {
    secretLimit: "共享密钥不能超过 128 字节。",
    secretInvalid: "Base32 共享密钥无效。",
    uri: "otpauth URI 无效。",
    account: "账户标签不能为空且不能超过 128 个字符。",
    issuer: "服务方不能超过 128 个字符。",
    algorithm: "不支持该 OTP 算法。",
    digits: "验证码只能为 6 位或 8 位。",
    period: "TOTP 周期必须为 1–300 秒的整数。",
    counter: "HOTP 计数器必须为无符号 64 位整数。",
    code: "验证码位数或格式无效。",
    window: "校验窗口超出允许范围。",
    crypto: "浏览器 Web Crypto 或安全随机源不可用。",
    fallback: "无法完成 OTP 操作。",
  },
};

const en: OtpWorkbenchCopyBundle = {
  ui: {
    mode: "Mode",
    modes: { totp: "TOTP", hotp: "HOTP" },
    algorithm: "Algorithm",
    digits: "Digits",
    period: "Period (seconds)",
    counter: "Counter",
    window: "Verification window",
    import: "Base32 secret or otpauth URI",
    importPlaceholder:
      "Paste a Base32 secret or otpauth:// URI, then import it",
    importAction: "Import",
    issuer: "Issuer",
    issuerPlaceholder: "For example, Example",
    account: "Account label",
    accountPlaceholder: "alice@example.com",
    secret: "Base32 shared secret",
    secretPlaceholder: "Enter or generate a secure secret",
    generateSecret: "Generate secret",
    showSecret: "Show secret",
    hideSecret: "Hide secret",
    copySecret: "Copy secret",
    currentCode: "Current code",
    waiting: "Enter a valid secret to generate a code",
    remaining: "Seconds remaining",
    copyCode: "Copy code",
    verifyCode: "Code to verify",
    verifyPlaceholder: "Enter a code",
    verify: "Verify",
    matched: "Code matches",
    mismatched: "Code does not match",
    matchedCounter: "Matched counter",
    advance: "Use next counter",
    uri: "otpauth URI",
    copyUri: "Copy URI",
    showQr: "Show setup QR code",
    hideQr: "Hide QR code",
    downloadQr: "Download SVG",
    qrAlt: "QR code containing the OTP setup",
    qrWarning:
      "This QR code contains the shared secret. Show it only to an authenticator you trust.",
    localNotice:
      "Secrets, codes, and QR data are processed only in this browser with Web Crypto and are never uploaded.",
    sha1Notice:
      "SHA-1 is offered here only for OTP compatibility, not for new non-OTP security designs.",
    importSuccess: "Configuration imported.",
    qrGenerationFailed: "Could not generate the QR code.",
  },
  warnings: {
    issuerMismatch:
      "The issuer in the label differs from the query parameter; the query parameter was used.",
    unsupportedParameters: "Ignored unsupported parameters: {parameters}.",
  },
  errors: {
    secretLimit: "The shared secret cannot exceed 128 bytes.",
    secretInvalid: "The Base32 shared secret is invalid.",
    uri: "The otpauth URI is invalid.",
    account: "The account label cannot be empty or exceed 128 characters.",
    issuer: "The issuer cannot exceed 128 characters.",
    algorithm: "The OTP algorithm is unsupported.",
    digits: "The code must contain 6 or 8 digits.",
    period: "The TOTP period must be an integer from 1 to 300 seconds.",
    counter: "The HOTP counter must be an unsigned 64-bit integer.",
    code: "The code length or format is invalid.",
    window: "The verification window is outside the allowed range.",
    crypto: "Browser Web Crypto or a secure random source is unavailable.",
    fallback: "Could not complete the OTP operation.",
  },
};

export const otpWorkbenchCopyBundle: LocalizedCopy<OtpWorkbenchCopyBundle> = {
  zh,
  en,
};

export function otpWorkbenchCopyFor(locale: Locale): OtpWorkbenchCopy {
  return localizedCopy(locale, otpWorkbenchCopyBundle).ui;
}

export function otpWorkbenchWarningCopyFor(
  locale: Locale,
): OtpWorkbenchWarningCopy {
  return localizedCopy(locale, otpWorkbenchCopyBundle).warnings;
}

export function otpWorkbenchErrorCopyFor(
  locale: Locale,
): OtpWorkbenchErrorCopy {
  return localizedCopy(locale, otpWorkbenchCopyBundle).errors;
}
