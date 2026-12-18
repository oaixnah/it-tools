import type { CertificateFinding } from "@/lib/tools/certificate/types";
import type { DigitalSignatureAlgorithm } from "@/lib/tools/digital-signature/types";
import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface DigitalSignatureCopy {
  mode: string;
  sign: string;
  verify: string;
  algorithm: string;
  algorithmNames: Record<DigitalSignatureAlgorithm, string>;
  curve: string;
  hash: string;
  salt: string;
  inputType: string;
  text: string;
  file: string;
  encoding: string;
  ecdsaFormat: string;
  auto: string;
  der: string;
  p1363: string;
  runSign: string;
  runVerify: string;
  cancel: string;
  clear: string;
  message: string;
  messageVerify: string;
  messagePlaceholder: string;
  chooseMessageFile: string;
  choosePrivateKey: string;
  choosePublicKey: string;
  chooseCertificate: string;
  privateKey: string;
  publicKey: string;
  certificate: string;
  verificationKeySource: string;
  publicKeySource: string;
  certificateSource: string;
  privatePlaceholder: string;
  publicPlaceholder: string;
  certificatePlaceholder: string;
  signature: string;
  signaturePlaceholder: string;
  selectedFile: string;
  removeFile: string;
  result: string;
  valid: string;
  invalid: string;
  generated: string;
  copySignature: string;
  downloadText: string;
  downloadRaw: string;
  copyReport: string;
  downloadReport: string;
  noResult: string;
  bytes: string;
  fingerprint: string;
  certificateSubject: string;
  certificateSerial: string;
  certificateFingerprint: string;
  certificateValidity: string;
  certificateKeyUsage: string;
  noKeyUsage: string;
  trustNotEvaluated: string;
  keyUsageWarning: string;
  format: string;
  privacy: string;
  boundary: string;
  compatibility: string;
  messageTooLarge: string;
  keyTooLarge: string;
  chooseMessage: string;
  enterKey: string;
  enterSignature: string;
  readFailed: string;
}

export type DigitalSignatureFindingCopy = Record<
  CertificateFinding["code"],
  string
>;

export interface DigitalSignatureErrorCopy {
  cancelled: string;
  timeout: string;
  certificateParserUnavailable: string;
  worker: string;
  limitExceeded: string;
  pssSaltLength: string;
  privateKey: string;
  publicKey: string;
  signatureInvalid: string;
  fallback: string;
}

type DigitalSignatureCopyBundle = {
  ui: DigitalSignatureCopy;
  findings: DigitalSignatureFindingCopy;
  errors: DigitalSignatureErrorCopy;
};

const zh: DigitalSignatureCopyBundle = {
  ui: {
    mode: "操作",
    sign: "生成签名",
    verify: "校验签名",
    algorithm: "签名算法",
    algorithmNames: {
      ecdsa: "ECDSA",
      "rsa-pss": "RSA-PSS",
      "rsa-pkcs1": "RSA PKCS#1 v1.5（兼容）",
    },
    curve: "椭圆曲线",
    hash: "摘要算法",
    salt: "PSS Salt 字节数",
    inputType: "消息类型",
    text: "文本",
    file: "文件",
    encoding: "签名编码",
    ecdsaFormat: "ECDSA 签名格式",
    auto: "自动识别",
    der: "ASN.1 DER",
    p1363: "IEEE P1363",
    runSign: "生成签名",
    runVerify: "校验签名",
    cancel: "取消",
    clear: "清空",
    message: "待签名消息",
    messageVerify: "待校验消息",
    messagePlaceholder: "输入消息；空消息也是合法输入",
    chooseMessageFile: "选择消息文件",
    choosePrivateKey: "选择私钥文件",
    choosePublicKey: "选择公钥文件",
    chooseCertificate: "选择证书文件",
    privateKey: "私钥 JWK 或 PKCS#8 PEM",
    publicKey: "公钥 JWK 或 SPKI PEM",
    certificate: "X.509 证书",
    verificationKeySource: "验签密钥来源",
    publicKeySource: "公开 JWK / SPKI",
    certificateSource: "X.509 证书",
    privatePlaceholder: "粘贴私有 JWK 或 PRIVATE KEY PEM",
    publicPlaceholder: "粘贴公开 JWK 或 PUBLIC KEY PEM",
    certificatePlaceholder: "粘贴单张 CERTIFICATE PEM；DER 请使用文件选择",
    signature: "分离签名",
    signaturePlaceholder: "粘贴与所选编码一致的签名",
    selectedFile: "已选择",
    removeFile: "移除文件",
    result: "签名结果",
    valid: "签名有效",
    invalid: "签名无效",
    generated: "签名已生成并自验通过",
    copySignature: "复制签名",
    downloadText: "下载编码签名",
    downloadRaw: "下载原始签名",
    copyReport: "复制报告",
    downloadReport: "下载报告",
    noResult: "完成签名或验签后将在此显示安全摘要。",
    bytes: "消息字节数",
    fingerprint: "公钥 JWK SHA-256 指纹",
    certificateSubject: "证书 Subject",
    certificateSerial: "证书序列号",
    certificateFingerprint: "证书 SHA-256 指纹",
    certificateValidity: "证书有效期",
    certificateKeyUsage: "KeyUsage",
    noKeyUsage: "未声明",
    trustNotEvaluated: "未评估证书链、系统信任、主机名、吊销或身份所有权。",
    keyUsageWarning:
      "证书 KeyUsage 已声明但不包含 digitalSignature；下方结果仍仅表示密码学验签结果。",
    format: "签名字节格式",
    privacy:
      "所有操作仅在当前浏览器完成。私钥、证书、密钥文件、消息文件和签名任务不会进入草稿、历史、预设、日志或工具传递；JavaScript 内存无法保证安全擦除。",
    boundary:
      "证书只用于提取验签公钥，不评估信任。首版不支持 JWS、Ed25519、加密私钥、PKCS#1/SEC1 私钥或加解密。",
    compatibility: "PKCS#1 v1.5 仅用于兼容场景；新设计优先使用 RSA-PSS。",
    messageTooLarge: "文本不能超过 5 MiB，文件不能超过 50 MiB。",
    keyTooLarge: "密钥或证书不能超过 1 MiB。",
    chooseMessage: "请先选择消息文件。",
    enterKey: "请输入或选择密钥。",
    enterSignature: "请输入分离签名。",
    readFailed: "无法读取所选文件。",
  },
  findings: {
    EXPIRED: "证书已过期。",
    NOT_YET_VALID: "证书尚未生效。",
    EXPIRING_SOON: "证书约 {days} 天后到期。",
    WEAK_SIGNATURE_HASH: "证书使用了弱签名摘要。",
    UNKNOWN_SIGNATURE_ALGORITHM: "无法识别证书签名算法。",
    WEAK_RSA_KEY: "证书 RSA 公钥只有 {bits} 位。",
    UNSUPPORTED_PUBLIC_KEY: "证书公钥算法不受当前验签工具支持。",
    UNKNOWN_CRITICAL_EXTENSION: "证书包含未知的 critical 扩展。",
    DUPLICATE_EXTENSION: "证书包含重复扩展。",
    KEY_USAGE_BASIC_CONSTRAINTS_MISMATCH:
      "证书 KeyUsage 与 Basic Constraints 不一致。",
    SELF_SIGNED: "证书为已验证的自签名证书。",
    SELF_ISSUED_SIGNATURE_INVALID: "证书为自颁发形式，但自签名无效。",
    SELF_SIGNED_INDETERMINATE: "无法判断自签名是否有效。",
    TRUST_NOT_EVALUATED: "未评估证书链、系统信任或吊销状态。",
  },
  errors: {
    cancelled: "签名操作已取消。",
    timeout: "签名操作超过 30 秒安全时限。",
    certificateParserUnavailable:
      "证书解析组件尚未离线缓存；请先在线打开一次证书相关功能。",
    worker: "本地签名组件不可用。",
    limitExceeded: "输入超过允许的安全上限。",
    pssSaltLength: "PSS Salt 长度超出当前密钥允许范围。",
    privateKey: "签名需要私有 JWK 或 PKCS#8 私钥。",
    publicKey: "验签需要公开 JWK 或 SPKI 公钥。",
    signatureInvalid: "分离签名的编码或字节格式无效。",
    fallback: "签名操作失败：{message}",
  },
};

const en: DigitalSignatureCopyBundle = {
  ui: {
    mode: "Operation",
    sign: "Sign",
    verify: "Verify",
    algorithm: "Signature algorithm",
    algorithmNames: {
      ecdsa: "ECDSA",
      "rsa-pss": "RSA-PSS",
      "rsa-pkcs1": "RSA PKCS#1 v1.5 (compatibility)",
    },
    curve: "Elliptic curve",
    hash: "Hash algorithm",
    salt: "PSS salt bytes",
    inputType: "Message type",
    text: "Text",
    file: "File",
    encoding: "Signature encoding",
    ecdsaFormat: "ECDSA signature format",
    auto: "Auto detect",
    der: "ASN.1 DER",
    p1363: "IEEE P1363",
    runSign: "Generate signature",
    runVerify: "Verify signature",
    cancel: "Cancel",
    clear: "Clear",
    message: "Message to sign",
    messageVerify: "Message to verify",
    messagePlaceholder: "Enter a message; an empty message is valid",
    chooseMessageFile: "Choose message file",
    choosePrivateKey: "Choose private-key file",
    choosePublicKey: "Choose public-key file",
    chooseCertificate: "Choose certificate file",
    privateKey: "Private JWK or PKCS#8 PEM",
    publicKey: "Public JWK or SPKI PEM",
    certificate: "X.509 certificate",
    verificationKeySource: "Verification key source",
    publicKeySource: "Public JWK / SPKI",
    certificateSource: "X.509 certificate",
    privatePlaceholder: "Paste a private JWK or PRIVATE KEY PEM",
    publicPlaceholder: "Paste a public JWK or PUBLIC KEY PEM",
    certificatePlaceholder: "Paste one CERTIFICATE PEM; choose a file for DER",
    signature: "Detached signature",
    signaturePlaceholder: "Paste a signature in the selected encoding",
    selectedFile: "Selected",
    removeFile: "Remove file",
    result: "Signature result",
    valid: "Signature valid",
    invalid: "Signature invalid",
    generated: "Signature generated and self-verified",
    copySignature: "Copy signature",
    downloadText: "Download encoded signature",
    downloadRaw: "Download raw signature",
    copyReport: "Copy report",
    downloadReport: "Download report",
    noResult:
      "Run a signing or verification operation to see its safe summary.",
    bytes: "Message bytes",
    fingerprint: "Public JWK SHA-256 thumbprint",
    certificateSubject: "Certificate subject",
    certificateSerial: "Certificate serial number",
    certificateFingerprint: "Certificate SHA-256 fingerprint",
    certificateValidity: "Certificate validity",
    certificateKeyUsage: "KeyUsage",
    noKeyUsage: "Not declared",
    trustNotEvaluated:
      "Certificate chains, system trust, hostname matching, revocation, and identity ownership were not evaluated.",
    keyUsageWarning:
      "The certificate KeyUsage extension does not include digitalSignature; the result below still represents cryptographic verification only.",
    format: "Signature byte format",
    privacy:
      "Everything stays in this browser. Private keys, certificates, key files, message files, and signature tasks never enter drafts, history, presets, logs, or tool handoff; JavaScript memory cannot guarantee secure erasure.",
    boundary:
      "Certificates are used only to extract verification keys; trust is not evaluated. This version does not support JWS, Ed25519, encrypted keys, PKCS#1/SEC1 private keys, or encryption/decryption.",
    compatibility:
      "PKCS#1 v1.5 is for compatibility only; prefer RSA-PSS for new designs.",
    messageTooLarge: "Text is limited to 5 MiB and files to 50 MiB.",
    keyTooLarge: "Keys and certificates are limited to 1 MiB.",
    chooseMessage: "Choose a message file first.",
    enterKey: "Enter or choose a key.",
    enterSignature: "Enter a detached signature.",
    readFailed: "The selected file could not be read.",
  },
  findings: {
    EXPIRED: "The certificate has expired.",
    NOT_YET_VALID: "The certificate is not yet valid.",
    EXPIRING_SOON: "The certificate expires in about {days} days.",
    WEAK_SIGNATURE_HASH: "The certificate uses a weak signature hash.",
    UNKNOWN_SIGNATURE_ALGORITHM:
      "The certificate signature algorithm is unknown.",
    WEAK_RSA_KEY: "The certificate RSA public key is only {bits} bits.",
    UNSUPPORTED_PUBLIC_KEY:
      "The certificate public-key algorithm is unsupported by this verifier.",
    UNKNOWN_CRITICAL_EXTENSION:
      "The certificate contains an unknown critical extension.",
    DUPLICATE_EXTENSION: "The certificate contains a duplicate extension.",
    KEY_USAGE_BASIC_CONSTRAINTS_MISMATCH:
      "Certificate KeyUsage conflicts with Basic Constraints.",
    SELF_SIGNED: "The certificate is self-signed.",
    SELF_ISSUED_SIGNATURE_INVALID:
      "The certificate is self-issued but its self-signature is invalid.",
    SELF_SIGNED_INDETERMINATE: "The self-signature could not be evaluated.",
    TRUST_NOT_EVALUATED:
      "Certificate chain, system trust, and revocation were not evaluated.",
  },
  errors: {
    cancelled: "The signing operation was cancelled.",
    timeout: "The signing operation exceeded the 30-second safety limit.",
    certificateParserUnavailable:
      "The certificate parser is not cached for offline use. Open a certificate feature online once first.",
    worker: "The local signing component is unavailable.",
    limitExceeded: "Input exceeds the allowed safety limit.",
    pssSaltLength:
      "The PSS salt length is outside the allowed range for the current key.",
    privateKey: "Signing requires a private JWK or PKCS#8 private key.",
    publicKey: "Verification requires a public JWK or SPKI public key.",
    signatureInvalid:
      "The detached signature encoding or byte format is invalid.",
    fallback: "Signing operation failed: {message}",
  },
};

export const digitalSignatureCopyBundle: LocalizedCopy<DigitalSignatureCopyBundle> =
  {
    zh,
    en,
  };

export function digitalSignatureCopyFor(locale: Locale): DigitalSignatureCopy {
  return localizedCopy(locale, digitalSignatureCopyBundle).ui;
}

export function digitalSignatureFindingCopyFor(
  locale: Locale,
): DigitalSignatureFindingCopy {
  return localizedCopy(locale, digitalSignatureCopyBundle).findings;
}

export function digitalSignatureErrorCopyFor(
  locale: Locale,
): DigitalSignatureErrorCopy {
  return localizedCopy(locale, digitalSignatureCopyBundle).errors;
}
