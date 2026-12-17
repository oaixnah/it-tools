import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";
import type { CsrFinding } from "@/lib/tools/csr/types";

export interface CsrInspectorCopy {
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
  cryptography: string;
  signature: string;
  signatureStatus: string;
  valid: string;
  invalid: string;
  indeterminate: string;
  publicKey: string;
  csrFingerprint: string;
  spkiFingerprint: string;
  attributes: string;
  challengePassword: string;
  presentRedacted: string;
  notPresent: string;
  requestedExtensions: string;
  sans: string;
  keyUsage: string;
  extendedKeyUsage: string;
  constraints: string;
  unknownExtensions: string;
  ca: string;
  endEntity: string;
  none: string;
  policyNotice: string;
}

export type CsrInspectorFindingCopy = Record<CsrFinding["code"], string>;

export interface CsrInspectorErrorCopy {
  cancelled: string;
  timeout: string;
  worker: string;
  limitExceeded: string;
  emptyInput: string;
  privateKey: string;
  certificate: string;
  multiple: string;
  webCrypto: string;
  fileTooLarge: string;
  fileReadFailed: string;
  fallback: string;
}

type CsrInspectorCopyBundle = {
  ui: CsrInspectorCopy;
  findings: CsrInspectorFindingCopy;
  errors: CsrInspectorErrorCopy;
};

const zh: CsrInspectorCopyBundle = {
  ui: {
    chooseFile: "选择 CSR 文件",
    inspect: "检查 CSR",
    cancel: "取消",
    clear: "清空",
    copyReport: "复制 JSON 报告",
    downloadReport: "下载 JSON",
    downloadPem: "下载规范化 PEM",
    input: "PKCS#10 CSR",
    placeholder: "粘贴单个 -----BEGIN CERTIFICATE REQUEST----- PEM 块",
    selectedFile: "已选择文件",
    removeFile: "移除所选文件",
    copyPrefix: "复制",
    privacy:
      "CSR 仅在浏览器本地处理，可能包含姓名、邮箱、内部主机名或 challengePassword；草稿和历史仅在明确开启后保留于当前会话。",
    offline: "解析组件首次在线使用后可离线运行；不会回退到服务端。",
    empty: "粘贴或选择单个 CSR 以查看本地检查结果。",
    localFindings: "本地检查结果",
    noWarnings: "未发现本地规则警告",
    warnings: "项警告",
    identity: "请求主体",
    subject: "主体",
    cryptography: "签名与公钥",
    signature: "签名算法",
    signatureStatus: "签名自校验",
    valid: "有效",
    invalid: "无效",
    indeterminate: "无法判断",
    publicKey: "公钥",
    csrFingerprint: "CSR SHA-256",
    spkiFingerprint: "SPKI SHA-256",
    attributes: "请求属性",
    challengePassword: "challengePassword",
    presentRedacted: "存在（值已隐藏）",
    notPresent: "不存在",
    requestedExtensions: "请求扩展",
    sans: "Subject Alternative Names",
    keyUsage: "Key Usage",
    extendedKeyUsage: "Extended Key Usage",
    constraints: "Basic Constraints",
    unknownExtensions: "其他请求扩展",
    ca: "CA",
    endEntity: "终端实体",
    none: "—",
    policyNotice:
      "请求扩展不表示 CA 已接受这些值；本工具不评价 CA 策略、身份所有权或是否会签发证书。",
  },
  findings: {
    SIGNATURE_INVALID: "CSR 的自签名无效，内容可能已被篡改。",
    SIGNATURE_INDETERMINATE: "当前浏览器无法验证 CSR 自签名。",
    WEAK_SIGNATURE_HASH: "签名使用了兼容性哈希 {algorithm}。",
    UNKNOWN_SIGNATURE_ALGORITHM: "无法识别签名算法。",
    WEAK_RSA_KEY: "RSA 公钥只有 {bits} 位，低于 2048 位。",
    UNSUPPORTED_PUBLIC_KEY: "公钥算法或曲线不在首版支持范围内：{algorithm}。",
    UNKNOWN_CRITICAL_EXTENSION: "存在未处理的 critical 请求扩展：{oid}。",
    DUPLICATE_EXTENSION: "请求扩展重复出现：{oid}。",
    CA_CAPABILITY_REQUESTED:
      "CSR 请求了 CA 证书或证书签名能力，请确认这符合预期。",
    CHALLENGE_PASSWORD_PRESENT:
      "CSR 包含 challengePassword；值已隐藏，请勿重复使用该密码。",
    CA_POLICY_NOT_EVALUATED: "未评价 CA 策略、身份所有权或签发结果。",
  },
  errors: {
    cancelled: "CSR 检查已取消。",
    timeout: "CSR 检查超过 10 秒安全时限。",
    worker: "CSR 解析组件不可用；请先联网打开并使用一次此工具。",
    limitExceeded: "CSR 输入不能超过 1 MiB。",
    emptyInput: "CSR 输入为空。",
    privateKey: "不接受私钥输入。",
    certificate: "此工具不接受 X.509 证书。",
    multiple: "首版只支持单个 CSR，不接受多个 PEM 块。",
    webCrypto: "当前浏览器不支持 Web Crypto。",
    fileTooLarge: "CSR 文件不能超过 1 MiB。",
    fileReadFailed: "无法读取该 CSR 文件。",
    fallback: "无法解析该 PKCS#10 CSR，请检查 PEM/DER 格式。",
  },
};

const en: CsrInspectorCopyBundle = {
  ui: {
    chooseFile: "Choose CSR file",
    inspect: "Inspect CSR",
    cancel: "Cancel",
    clear: "Clear",
    copyReport: "Copy JSON report",
    downloadReport: "Download JSON",
    downloadPem: "Download normalized PEM",
    input: "PKCS#10 CSR",
    placeholder: "Paste one -----BEGIN CERTIFICATE REQUEST----- PEM block",
    selectedFile: "Selected file",
    removeFile: "Remove selected file",
    copyPrefix: "Copy",
    privacy:
      "CSRs are processed only in this browser and may contain names, email addresses, internal hostnames, or a challengePassword; drafts and history stay in this session only when explicitly enabled.",
    offline:
      "The parser works offline after its first online use and never falls back to a server.",
    empty: "Paste or choose one CSR to see local inspection results.",
    localFindings: "Local inspection findings",
    noWarnings: "No local rule warnings",
    warnings: "warnings",
    identity: "Requested identity",
    subject: "Subject",
    cryptography: "Signature and public key",
    signature: "Signature algorithm",
    signatureStatus: "Self-signature verification",
    valid: "Valid",
    invalid: "Invalid",
    indeterminate: "Indeterminate",
    publicKey: "Public key",
    csrFingerprint: "CSR SHA-256",
    spkiFingerprint: "SPKI SHA-256",
    attributes: "Request attributes",
    challengePassword: "challengePassword",
    presentRedacted: "Present (value redacted)",
    notPresent: "Not present",
    requestedExtensions: "Requested extensions",
    sans: "Subject Alternative Names",
    keyUsage: "Key Usage",
    extendedKeyUsage: "Extended Key Usage",
    constraints: "Basic Constraints",
    unknownExtensions: "Other requested extensions",
    ca: "CA",
    endEntity: "End entity",
    none: "—",
    policyNotice:
      "Requested extensions do not mean a CA accepted them. This tool does not evaluate CA policy, identity ownership, or whether a certificate will be issued.",
  },
  findings: {
    SIGNATURE_INVALID:
      "The CSR self-signature is invalid; its contents may have been changed.",
    SIGNATURE_INDETERMINATE:
      "This browser could not verify the CSR self-signature.",
    WEAK_SIGNATURE_HASH: "The signature uses compatibility hash {algorithm}.",
    UNKNOWN_SIGNATURE_ALGORITHM: "The signature algorithm is not recognized.",
    WEAK_RSA_KEY: "The RSA public key is {bits} bits, below 2048 bits.",
    UNSUPPORTED_PUBLIC_KEY:
      "The public-key algorithm or curve is outside this version's supported set: {algorithm}.",
    UNKNOWN_CRITICAL_EXTENSION:
      "An unprocessed critical requested extension is present: {oid}.",
    DUPLICATE_EXTENSION: "A requested extension appears more than once: {oid}.",
    CA_CAPABILITY_REQUESTED:
      "The CSR requests CA or certificate-signing capability; confirm that this is intentional.",
    CHALLENGE_PASSWORD_PRESENT:
      "The CSR contains a challengePassword. Its value is redacted and should not be reused.",
    CA_POLICY_NOT_EVALUATED:
      "CA policy, identity ownership, and issuance outcome were not evaluated.",
  },
  errors: {
    cancelled: "CSR inspection was cancelled.",
    timeout: "CSR inspection exceeded the 10-second safety limit.",
    worker:
      "The CSR parser is unavailable. Open and use this tool once while online.",
    limitExceeded: "CSR input cannot exceed 1 MiB.",
    emptyInput: "CSR input is empty.",
    privateKey: "Private keys are not accepted.",
    certificate: "This tool does not accept X.509 certificates.",
    multiple:
      "This version supports a single CSR only and does not accept multiple PEM blocks.",
    webCrypto: "This browser does not support Web Crypto.",
    fileTooLarge: "CSR files are limited to 1 MiB.",
    fileReadFailed: "Could not read the CSR file.",
    fallback: "Could not parse this PKCS#10 CSR. Check its PEM/DER format.",
  },
};

export const csrInspectorCopyBundle: LocalizedCopy<CsrInspectorCopyBundle> = {
  zh,
  en,
};

export function csrInspectorCopyFor(locale: Locale): CsrInspectorCopy {
  return localizedCopy(locale, csrInspectorCopyBundle).ui;
}

export function csrInspectorFindingCopyFor(
  locale: Locale,
): CsrInspectorFindingCopy {
  return localizedCopy(locale, csrInspectorCopyBundle).findings;
}

export function csrInspectorErrorCopyFor(
  locale: Locale,
): CsrInspectorErrorCopy {
  return localizedCopy(locale, csrInspectorCopyBundle).errors;
}
