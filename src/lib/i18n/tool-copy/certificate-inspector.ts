import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";
import type { CertificateFinding } from "@/lib/tools/certificate/types";

export interface CertificateInspectorCopy {
  chooseFile: string;
  inspect: string;
  cancel: string;
  clear: string;
  copyReport: string;
  downloadReport: string;
  downloadPem: string;
  input: string;
  placeholder: string;
  selectedFile: string;
  removeFile: string;
  copyPrefix: string;
  privacy: string;
  offline: string;
  empty: string;
  localFindings: string;
  noWarnings: string;
  warnings: string;
  identity: string;
  subject: string;
  issuer: string;
  serial: string;
  validity: string;
  notBefore: string;
  notAfter: string;
  current: string;
  expired: string;
  notYetValid: string;
  cryptography: string;
  signature: string;
  publicKey: string;
  sha256: string;
  sha1: string;
  extensions: string;
  sans: string;
  keyUsage: string;
  extendedKeyUsage: string;
  constraints: string;
  identifiers: string;
  unknownExtensions: string;
  none: string;
  ca: string;
  endEntity: string;
  trustNotice: string;
}

export type CertificateInspectorFindingCopy = Record<
  CertificateFinding["code"],
  string
>;

export interface CertificateInspectorErrorCopy {
  cancelled: string;
  timeout: string;
  worker: string;
  limitExceeded: string;
  emptyInput: string;
  privateKey: string;
  csr: string;
  multiple: string;
  webCrypto: string;
  fileTooLarge: string;
  fileReadFailed: string;
  fallback: string;
}

type CertificateInspectorCopyBundle = {
  ui: CertificateInspectorCopy;
  findings: CertificateInspectorFindingCopy;
  errors: CertificateInspectorErrorCopy;
};

const zh: CertificateInspectorCopyBundle = {
  ui: {
    chooseFile: "选择证书文件",
    inspect: "检查证书",
    cancel: "取消",
    clear: "清空",
    copyReport: "复制 JSON 报告",
    downloadReport: "下载 JSON",
    downloadPem: "下载规范化 PEM",
    input: "X.509 证书",
    placeholder: "粘贴单个 -----BEGIN CERTIFICATE----- PEM 块",
    selectedFile: "已选择文件",
    removeFile: "移除所选文件",
    copyPrefix: "复制",
    privacy:
      "证书仅在浏览器本地处理。证书可能包含姓名、邮箱或内部主机名；草稿与历史默认关闭。",
    offline: "解析组件首次在线使用后可离线运行；不会回退到服务端。",
    empty: "粘贴或选择单张证书以查看本地检查结果。",
    localFindings: "本地检查结果",
    noWarnings: "未发现本地规则警告",
    warnings: "项警告",
    identity: "身份",
    subject: "主体",
    issuer: "颁发者",
    serial: "序列号",
    validity: "有效期事实",
    notBefore: "生效时间",
    notAfter: "到期时间",
    current: "当前时间范围内",
    expired: "已过期",
    notYetValid: "尚未生效",
    cryptography: "签名与公钥",
    signature: "签名算法",
    publicKey: "公钥",
    sha256: "SHA-256",
    sha1: "SHA-1（兼容）",
    extensions: "常用扩展",
    sans: "Subject Alternative Names",
    keyUsage: "Key Usage",
    extendedKeyUsage: "Extended Key Usage",
    constraints: "Basic Constraints",
    identifiers: "SKI / AKI",
    unknownExtensions: "其他扩展",
    none: "—",
    ca: "CA",
    endEntity: "终端实体",
    trustNotice: "本工具不检查系统信任、证书链、吊销状态或主机名匹配。",
  },
  findings: {
    EXPIRED: "证书已过期。",
    NOT_YET_VALID: "证书尚未生效。",
    EXPIRING_SOON: "证书将在约 {days} 天内到期。",
    WEAK_SIGNATURE_HASH: "签名使用了兼容性哈希 {algorithm}。",
    UNKNOWN_SIGNATURE_ALGORITHM: "无法识别签名算法。",
    WEAK_RSA_KEY: "RSA 公钥只有 {bits} 位，低于 2048 位。",
    UNSUPPORTED_PUBLIC_KEY: "公钥算法或曲线不在首版支持范围内：{algorithm}。",
    UNKNOWN_CRITICAL_EXTENSION: "存在未处理的 critical 扩展：{oid}。",
    DUPLICATE_EXTENSION: "扩展重复出现：{oid}。",
    KEY_USAGE_BASIC_CONSTRAINTS_MISMATCH:
      "Key Usage 与 Basic Constraints 的 CA 约束不一致。",
    SELF_SIGNED: "主体与颁发者相同，且自签名已验证。",
    SELF_ISSUED_SIGNATURE_INVALID: "主体与颁发者相同，但自签名验证失败。",
    SELF_SIGNED_INDETERMINATE: "主体与颁发者相同，但当前浏览器无法判断自签名。",
    TRUST_NOT_EVALUATED: "未评估系统信任、证书链或吊销状态。",
  },
  errors: {
    cancelled: "证书检查已取消。",
    timeout: "证书检查超过 10 秒安全时限。",
    worker: "证书解析组件不可用；请先联网打开并使用一次此工具。",
    limitExceeded: "证书输入不能超过 1 MiB。",
    emptyInput: "证书输入为空。",
    privateKey: "不接受私钥输入。",
    csr: "此工具不接受 CSR。",
    multiple: "首版只支持单张证书，不接受证书链或多个 PEM 块。",
    webCrypto: "当前浏览器不支持 Web Crypto。",
    fileTooLarge: "证书文件不能超过 1 MiB。",
    fileReadFailed: "无法读取该证书文件。",
    fallback: "无法解析该 X.509 证书，请检查 PEM/DER 格式。",
  },
};

const en: CertificateInspectorCopyBundle = {
  ui: {
    chooseFile: "Choose certificate file",
    inspect: "Inspect certificate",
    cancel: "Cancel",
    clear: "Clear",
    copyReport: "Copy JSON report",
    downloadReport: "Download JSON",
    downloadPem: "Download normalized PEM",
    input: "X.509 certificate",
    placeholder: "Paste one -----BEGIN CERTIFICATE----- PEM block",
    selectedFile: "Selected file",
    removeFile: "Remove selected file",
    copyPrefix: "Copy",
    privacy:
      "Certificates are processed only in this browser. They may contain names, email addresses, or internal hostnames; drafts and history are off by default.",
    offline:
      "The parser works offline after its first online use and never falls back to a server.",
    empty: "Paste or choose one certificate to see local inspection results.",
    localFindings: "Local inspection findings",
    noWarnings: "No local rule warnings",
    warnings: "warnings",
    identity: "Identity",
    subject: "Subject",
    issuer: "Issuer",
    serial: "Serial number",
    validity: "Validity facts",
    notBefore: "Not before",
    notAfter: "Not after",
    current: "Within current time range",
    expired: "Expired",
    notYetValid: "Not yet valid",
    cryptography: "Signature and public key",
    signature: "Signature algorithm",
    publicKey: "Public key",
    sha256: "SHA-256",
    sha1: "SHA-1 (compatibility)",
    extensions: "Common extensions",
    sans: "Subject Alternative Names",
    keyUsage: "Key Usage",
    extendedKeyUsage: "Extended Key Usage",
    constraints: "Basic Constraints",
    identifiers: "SKI / AKI",
    unknownExtensions: "Other extensions",
    none: "—",
    ca: "CA",
    endEntity: "End entity",
    trustNotice:
      "This tool does not evaluate system trust, certificate chains, revocation, or hostname matching.",
  },
  findings: {
    EXPIRED: "The certificate has expired.",
    NOT_YET_VALID: "The certificate is not yet valid.",
    EXPIRING_SOON: "The certificate expires in about {days} days.",
    WEAK_SIGNATURE_HASH: "The signature uses compatibility hash {algorithm}.",
    UNKNOWN_SIGNATURE_ALGORITHM: "The signature algorithm is not recognized.",
    WEAK_RSA_KEY: "The RSA public key is {bits} bits, below 2048 bits.",
    UNSUPPORTED_PUBLIC_KEY:
      "The public-key algorithm or curve is outside this version's supported set: {algorithm}.",
    UNKNOWN_CRITICAL_EXTENSION:
      "An unprocessed critical extension is present: {oid}.",
    DUPLICATE_EXTENSION: "An extension appears more than once: {oid}.",
    KEY_USAGE_BASIC_CONSTRAINTS_MISMATCH:
      "Key Usage and Basic Constraints contain inconsistent CA constraints.",
    SELF_SIGNED: "Subject and issuer match, and the self-signature verified.",
    SELF_ISSUED_SIGNATURE_INVALID:
      "Subject and issuer match, but the self-signature did not verify.",
    SELF_SIGNED_INDETERMINATE:
      "Subject and issuer match, but this browser could not determine the self-signature status.",
    TRUST_NOT_EVALUATED:
      "System trust, certificate chains, and revocation were not evaluated.",
  },
  errors: {
    cancelled: "Certificate inspection was cancelled.",
    timeout: "Certificate inspection exceeded the 10-second safety limit.",
    worker:
      "The certificate parser is unavailable. Open and use this tool once while online.",
    limitExceeded: "Certificate input cannot exceed 1 MiB.",
    emptyInput: "Certificate input is empty.",
    privateKey: "Private keys are not accepted.",
    csr: "This tool does not accept CSRs.",
    multiple:
      "This version supports one certificate only and does not accept certificate chains or multiple PEM blocks.",
    webCrypto: "This browser does not support Web Crypto.",
    fileTooLarge: "Certificate files are limited to 1 MiB.",
    fileReadFailed: "Could not read the certificate file.",
    fallback:
      "Could not parse this X.509 certificate. Check its PEM/DER format.",
  },
};

export const certificateInspectorCopyBundle: LocalizedCopy<CertificateInspectorCopyBundle> =
  {
    zh,
    en,
  };

export function certificateInspectorCopyFor(
  locale: Locale,
): CertificateInspectorCopy {
  return localizedCopy(locale, certificateInspectorCopyBundle).ui;
}

export function certificateInspectorFindingCopyFor(
  locale: Locale,
): CertificateInspectorFindingCopy {
  return localizedCopy(locale, certificateInspectorCopyBundle).findings;
}

export function certificateInspectorErrorCopyFor(
  locale: Locale,
): CertificateInspectorErrorCopy {
  return localizedCopy(locale, certificateInspectorCopyBundle).errors;
}
