import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface JoseInspectorCopy {
  payloadDetachedSummary: string;
  encryptedContent: string;
  inspectionFailed: string;
  provideVerificationKey: string;
  keyInputLimit: string;
  detachedPayloadFileRequired: string;
  detachedPayloadLimit: string;
  readVerificationInputFailed: string;
  provideSigningKey: string;
  payloadFileRequired: string;
  payloadFileLimit: string;
  readSigningInputFailed: string;
  joseOperation: string;
  inspectVerify: string;
  generateJws: string;
  chooseFile: string;
  chooseTokenFile: string;
  inspect: string;
  cancel: string;
  generateAndSelfVerify: string;
  cancelSigning: string;
  clear: string;
  copyJws: string;
  copyReport: string;
  downloadJws: string;
  downloadReport: string;
  jwsGeneration: string;
  payload: string;
  payloadLimits: string;
  signingPayloadType: string;
  rawFile: string;
  signingPayloadText: string;
  choosePayloadFile: string;
  chooseSigningPayloadFile: string;
  noFileSelected: string;
  signingSettings: string;
  signingKeyPrivacy: string;
  algorithm: string;
  jwsSigningAlgorithm: string;
  serialization: string;
  jwsSerialization: string;
  useDetachedPayload: string;
  detachedPayload: string;
  useB64False: string;
  advancedProtectedHeader: string;
  chooseSigningKeyFile: string;
  privateJwkOrPkcs8: string;
  signingKey: string;
  inspectNotice: string;
  jwsVerification: string;
  optionalLocalJwsVerification: string;
  keySource: string;
  verificationKeySource: string;
  spkiPublicKey: string;
  x509Certificate: string;
  chooseKeyFile: string;
  chooseVerificationKeyFile: string;
  x509CertificatePem: string;
  verificationKey: string;
  detachedPayloadType: string;
  detachedPayloadText: string;
  chooseDetachedPayloadFile: string;
  verifySignatures: string;
  cancelVerification: string;
  noEmbeddedKeysNotice: string;
  inspectionReport: string;
  submitTokenPlaceholder: string;
  structurePassed: string;
  structureIssues: string;
  verification: string;
  valid: string;
  cryptographicVerificationSummary: string;
  verificationCounts: string;
  verificationTrustNotice: string;
  findings: string;
  protected: string;
  unprotected: string;
  claim: string;
  value: string;
  timeStatus: string;
  signatureSummary: string;
  recipientSummary: string;
  bytes: string;
  emptySignature: string;
  encryptedKeyBytes: string;
  publicCertificateSummary: string;
  validity: string;
  trustEvaluation: string;
}

type JoseInspectorCopyBundle = {
  ui: JoseInspectorCopy;
};

const zh: JoseInspectorCopyBundle = {
  ui: {
    payloadDetachedSummary: "载荷已分离",
    encryptedContent: "加密内容 · {bytes} 字节",
    inspectionFailed: "检查失败。",
    provideVerificationKey: "请提供验签密钥或 JWKS。",
    keyInputLimit: "密钥输入上限为 1 MiB。",
    detachedPayloadFileRequired: "请选择分离载荷文件。",
    detachedPayloadLimit: "分离载荷文件上限为 50 MiB。",
    readVerificationInputFailed: "无法读取验签输入。",
    provideSigningKey: "请提供本地签名密钥。",
    payloadFileRequired: "请选择载荷文件。",
    payloadFileLimit: "载荷文件上限为 50 MiB。",
    readSigningInputFailed: "无法读取签名输入。",
    joseOperation: "JOSE 操作",
    inspectVerify: "检查 / 验签",
    generateJws: "生成 JWS",
    chooseFile: "选择文件",
    chooseTokenFile: "选择令牌文件",
    inspect: "检查",
    cancel: "取消",
    generateAndSelfVerify: "生成并自验",
    cancelSigning: "取消签名",
    clear: "清空",
    copyJws: "复制 JWS",
    copyReport: "复制报告",
    downloadJws: "下载 JWS",
    downloadReport: "下载报告",
    jwsGeneration: "JWS 生成",
    payload: "载荷",
    payloadLimits:
      "文本上限 5 MiB，原始文件上限 50 MiB；大文件请使用分离载荷。",
    signingPayloadType: "签名载荷类型",
    rawFile: "原始文件",
    signingPayloadText: "签名载荷文本",
    choosePayloadFile: "选择载荷文件",
    chooseSigningPayloadFile: "选择签名载荷文件",
    noFileSelected: "尚未选择文件",
    signingSettings: "签名设置",
    signingKeyPrivacy:
      "密钥只在当前组件和 Worker 任务内存在，不进入草稿、历史、报告或传递载荷。",
    algorithm: "算法",
    jwsSigningAlgorithm: "JWS 签名算法",
    serialization: "序列化",
    jwsSerialization: "JWS 序列化",
    useDetachedPayload: "使用分离载荷",
    detachedPayload: "分离载荷",
    useB64False: "使用 b64=false",
    advancedProtectedHeader: "高级受保护 Header JSON",
    chooseSigningKeyFile: "选择签名密钥文件",
    privateJwkOrPkcs8: "私有 JWK 或 PKCS#8",
    signingKey: "签名密钥",
    inspectNotice:
      "检查默认只解析结构；JWS 只有在你显式提供密钥后才会验签，JWE 不会解密。签名有效不等于令牌、证书或 Claims 值得信任。",
    jwsVerification: "JWS 验签",
    optionalLocalJwsVerification: "可选的本地 JWS 验签",
    keySource: "密钥来源",
    verificationKeySource: "验签密钥来源",
    spkiPublicKey: "SPKI 公钥",
    x509Certificate: "X.509 证书",
    chooseKeyFile: "选择密钥文件",
    chooseVerificationKeyFile: "选择验签密钥文件",
    x509CertificatePem: "X.509 证书 PEM",
    verificationKey: "验签密钥",
    detachedPayloadType: "分离载荷类型",
    detachedPayloadText: "分离载荷文本",
    chooseDetachedPayloadFile: "选择分离载荷文件",
    verifySignatures: "验证签名",
    cancelVerification: "取消验签",
    noEmbeddedKeysNotice: "不会使用 Header 内嵌密钥或访问远程 JWKS。",
    inspectionReport: "检查报告",
    submitTokenPlaceholder: "提交令牌后将在此显示结构报告。",
    structurePassed: "结构通过",
    structureIssues: "结构问题",
    verification: "验签",
    valid: "有效",
    cryptographicVerificationSummary: "密码学验签汇总",
    verificationCounts: "{valid} 有效 · {invalid} 无效 · {unresolved} 未决",
    verificationTrustNotice:
      "此结果只证明所提供密钥对应的签名，不评价签发者、权限、Claims 或证书信任。",
    findings: "检查结果",
    protected: "受保护",
    unprotected: "未保护",
    claim: "声明",
    value: "值",
    timeStatus: "时间/状态",
    signatureSummary: "签名摘要",
    recipientSummary: "接收者摘要",
    bytes: "字节",
    emptySignature: "空签名",
    encryptedKeyBytes: "字节加密密钥",
    publicCertificateSummary: "证书公开摘要",
    validity: "有效期状态",
    trustEvaluation: "信任评价",
  },
};

const en: JoseInspectorCopyBundle = {
  ui: {
    payloadDetachedSummary: "Detached payload",
    encryptedContent: "Encrypted content · {bytes} bytes",
    inspectionFailed: "Inspection failed.",
    provideVerificationKey: "Provide a verification key or JWKS.",
    keyInputLimit: "Key input is limited to 1 MiB.",
    detachedPayloadFileRequired: "Choose the detached payload file.",
    detachedPayloadLimit: "Detached payload files are limited to 50 MiB.",
    readVerificationInputFailed: "Could not read the verification input.",
    provideSigningKey: "Provide a local signing key.",
    payloadFileRequired: "Choose a payload file.",
    payloadFileLimit: "Payload files are limited to 50 MiB.",
    readSigningInputFailed: "Could not read the signing input.",
    joseOperation: "JOSE operation",
    inspectVerify: "Inspect / verify",
    generateJws: "Generate JWS",
    chooseFile: "Choose file",
    chooseTokenFile: "Choose token file",
    inspect: "Inspect",
    cancel: "Cancel",
    generateAndSelfVerify: "Generate and self-verify",
    cancelSigning: "Cancel signing",
    clear: "Clear",
    copyJws: "Copy JWS",
    copyReport: "Copy report",
    downloadJws: "Download JWS",
    downloadReport: "Download report",
    jwsGeneration: "JWS generation",
    payload: "Payload",
    payloadLimits:
      "Text is limited to 5 MiB and raw files to 50 MiB; use a detached payload for large files.",
    signingPayloadType: "Signing payload type",
    rawFile: "Raw file",
    signingPayloadText: "Signing payload text",
    choosePayloadFile: "Choose payload file",
    chooseSigningPayloadFile: "Choose signing payload file",
    noFileSelected: "No file selected",
    signingSettings: "Signing settings",
    signingKeyPrivacy:
      "Keys exist only in this component and Worker task; they never enter drafts, history, reports, or handoff payloads.",
    algorithm: "Algorithm",
    jwsSigningAlgorithm: "JWS signing algorithm",
    serialization: "Serialization",
    jwsSerialization: "JWS serialization",
    useDetachedPayload: "Use detached payload",
    detachedPayload: "Detached payload",
    useB64False: "Use b64=false",
    advancedProtectedHeader: "Advanced protected Header JSON",
    chooseSigningKeyFile: "Choose signing key file",
    privateJwkOrPkcs8: "Private JWK or PKCS#8",
    signingKey: "Signing key",
    inspectNotice:
      "Inspection parses structure only. JWS verification runs only with a key you explicitly provide, and JWE is not decrypted. A valid signature does not establish token, certificate, or claim trust.",
    jwsVerification: "JWS verification",
    optionalLocalJwsVerification: "Optional local JWS verification",
    keySource: "Key source",
    verificationKeySource: "Verification key source",
    spkiPublicKey: "SPKI public key",
    x509Certificate: "X.509 certificate",
    chooseKeyFile: "Choose key file",
    chooseVerificationKeyFile: "Choose verification key file",
    x509CertificatePem: "X.509 certificate PEM",
    verificationKey: "Verification key",
    detachedPayloadType: "Detached payload type",
    detachedPayloadText: "Detached payload text",
    chooseDetachedPayloadFile: "Choose detached payload file",
    verifySignatures: "Verify signatures",
    cancelVerification: "Cancel verification",
    noEmbeddedKeysNotice:
      "Embedded header keys and remote JWKS URLs are never used.",
    inspectionReport: "Inspection report",
    submitTokenPlaceholder: "Submit a token to see its structure report.",
    structurePassed: "Structure passed",
    structureIssues: "Structure issues",
    verification: "Verification",
    valid: "valid",
    cryptographicVerificationSummary: "Cryptographic verification summary",
    verificationCounts:
      "{valid} valid · {invalid} invalid · {unresolved} unresolved",
    verificationTrustNotice:
      "This proves only the signature for the supplied key; it does not evaluate issuer, authorization, claims, or certificate trust.",
    findings: "Findings",
    protected: "protected",
    unprotected: "unprotected",
    claim: "Claim",
    value: "Value",
    timeStatus: "Time/status",
    signatureSummary: "Signature summary",
    recipientSummary: "Recipient summary",
    bytes: "bytes",
    emptySignature: "empty",
    encryptedKeyBytes: "encrypted-key bytes",
    publicCertificateSummary: "Public certificate summary",
    validity: "Validity",
    trustEvaluation: "Trust evaluation",
  },
};

export const joseInspectorCopyBundle: LocalizedCopy<JoseInspectorCopyBundle> = {
  zh,
  en,
};

export function joseInspectorCopyFor(locale: Locale): JoseInspectorCopy {
  return localizedCopy(locale, joseInspectorCopyBundle).ui;
}
