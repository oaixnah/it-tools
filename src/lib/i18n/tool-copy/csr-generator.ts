import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface CsrGeneratorCopy {
  mode: string;
  generateMode: string;
  importMode: string;
  algorithm: string;
  hash: string;
  rsaSize: string;
  curve: string;
  subject: string;
  commonName: string;
  organization: string;
  organizationalUnit: string;
  locality: string;
  state: string;
  country: string;
  countryPlaceholder: string;
  san: string;
  addSan: string;
  removeSan: string;
  sanType: string;
  sanValue: string;
  dns: string;
  ip: string;
  email: string;
  url: string;
  privateInput: string;
  privatePlaceholder: string;
  chooseFile: string;
  selectedFile: string;
  removeFile: string;
  generate: string;
  cancel: string;
  clear: string;
  privacy: string;
  offline: string;
  result: string;
  copyCsr: string;
  downloadCsrPem: string;
  downloadCsrDer: string;
  signature: string;
  publicKey: string;
  subjectResult: string;
  csrFingerprint: string;
  spkiFingerprint: string;
  requestedSans: string;
  generatedKey: string;
  privateWarning: string;
  revealPrivate: string;
  hidePrivate: string;
  copyPrivate: string;
  downloadPrivatePem: string;
  downloadPrivateDer: string;
  downloadPublicPem: string;
  downloadPublicDer: string;
  caNotice: string;
}

export interface CsrGeneratorErrorCopy {
  cancelled: string;
  timeout: string;
  worker: string;
  limitExceeded: string;
  emptyInput: string;
  country: string;
  punycode: string;
  privateKey: string;
  fallback: string;
  fileTooLarge: string;
  fileReadFailed: string;
}

type CsrGeneratorCopyBundle = {
  ui: CsrGeneratorCopy;
  errors: CsrGeneratorErrorCopy;
};

const zh: CsrGeneratorCopyBundle = {
  ui: {
    mode: "密钥来源",
    generateMode: "生成新密钥",
    importMode: "导入私钥",
    algorithm: "密钥算法",
    hash: "签名哈希",
    rsaSize: "RSA 位数",
    curve: "EC 曲线",
    subject: "请求主体（Subject）",
    commonName: "通用名称（CN）",
    organization: "组织（O）",
    organizationalUnit: "组织单位（OU）",
    locality: "城市（L）",
    state: "省/州（ST）",
    country: "国家代码（C）",
    countryPlaceholder: "例如 CN",
    san: "Subject Alternative Names",
    addSan: "添加 SAN",
    removeSan: "移除 SAN",
    sanType: "SAN 类型",
    sanValue: "SAN 值",
    dns: "DNS",
    ip: "IP",
    email: "Email",
    url: "URI",
    privateInput: "私有 JWK 或 PKCS#8 PEM",
    privatePlaceholder:
      "粘贴私有 JWK 或单个 -----BEGIN PRIVATE KEY----- PEM 块",
    chooseFile: "选择 PKCS#8/JWK 文件",
    selectedFile: "已选择私钥文件",
    removeFile: "移除所选私钥文件",
    generate: "生成 CSR",
    cancel: "取消",
    clear: "清空",
    privacy:
      "Subject、SAN 和私钥只在当前浏览器中处理。私钥、CSR 和表单不会写入草稿、预设或历史。",
    offline: "生成组件首次在线使用后可离线运行，不会回退到服务端。",
    result: "已验证的 PKCS#10 CSR",
    copyCsr: "复制 CSR PEM",
    downloadCsrPem: "下载 CSR PEM",
    downloadCsrDer: "下载 CSR DER",
    signature: "签名",
    publicKey: "公钥",
    subjectResult: "请求主体",
    csrFingerprint: "CSR SHA-256",
    spkiFingerprint: "SPKI SHA-256",
    requestedSans: "请求的 SAN",
    generatedKey: "新生成的密钥材料",
    privateWarning:
      "此私钥未加密。仅在安全位置保存；任何获得该文件的人都可以使用它。",
    revealPrivate: "显示私钥导出",
    hidePrivate: "隐藏私钥导出",
    copyPrivate: "复制 PKCS#8 PEM",
    downloadPrivatePem: "下载私钥 PEM",
    downloadPrivateDer: "下载私钥 DER",
    downloadPublicPem: "下载公钥 PEM",
    downloadPublicDer: "下载公钥 DER",
    caNotice:
      "CSR 只包含你填写的 Subject 和 SAN。CA 可以忽略或替换请求值；本工具不验证身份或保证签发。",
  },
  errors: {
    cancelled: "CSR 生成已取消。",
    timeout: "CSR 生成超过 30 秒安全时限。",
    worker: "生成组件不可用；请先联网使用一次此工具。",
    limitExceeded: "输入超过安全限制。",
    emptyInput: "至少填写一项 Subject 或 SAN。",
    country: "国家代码必须是两个 ASCII 字母。",
    punycode: "DNS 名称必须使用 ASCII 或 Punycode。",
    privateKey: "需要有效的私有 JWK 或 PKCS#8 私钥，且算法配置必须匹配。",
    fallback: "无法生成 CSR：{message}",
    fileTooLarge: "私钥文件不能超过 1 MiB。",
    fileReadFailed: "无法读取私钥文件。",
  },
};

const en: CsrGeneratorCopyBundle = {
  ui: {
    mode: "Key source",
    generateMode: "Generate a new key",
    importMode: "Import a private key",
    algorithm: "Key algorithm",
    hash: "Signature hash",
    rsaSize: "RSA modulus",
    curve: "EC curve",
    subject: "Requested subject",
    commonName: "Common name (CN)",
    organization: "Organization (O)",
    organizationalUnit: "Organizational unit (OU)",
    locality: "Locality (L)",
    state: "State or province (ST)",
    country: "Country code (C)",
    countryPlaceholder: "For example, US",
    san: "Subject Alternative Names",
    addSan: "Add SAN",
    removeSan: "Remove SAN",
    sanType: "SAN type",
    sanValue: "SAN value",
    dns: "DNS",
    ip: "IP",
    email: "Email",
    url: "URI",
    privateInput: "Private JWK or PKCS#8 PEM",
    privatePlaceholder:
      "Paste a private JWK or one -----BEGIN PRIVATE KEY----- PEM block",
    chooseFile: "Choose PKCS#8/JWK file",
    selectedFile: "Selected private-key file",
    removeFile: "Remove selected private-key file",
    generate: "Generate CSR",
    cancel: "Cancel",
    clear: "Clear",
    privacy:
      "Subject, SAN, and private keys are processed only in this browser. Keys, CSRs, and form values are not saved to drafts, presets, or history.",
    offline:
      "The generator works offline after its first online use and never falls back to a server.",
    result: "Verified PKCS#10 CSR",
    copyCsr: "Copy CSR PEM",
    downloadCsrPem: "Download CSR PEM",
    downloadCsrDer: "Download CSR DER",
    signature: "Signature",
    publicKey: "Public key",
    subjectResult: "Requested subject",
    csrFingerprint: "CSR SHA-256",
    spkiFingerprint: "SPKI SHA-256",
    requestedSans: "Requested SANs",
    generatedKey: "Newly generated key material",
    privateWarning:
      "This private key is not encrypted. Store it securely; anyone who obtains it can use it.",
    revealPrivate: "Reveal private-key exports",
    hidePrivate: "Hide private-key exports",
    copyPrivate: "Copy PKCS#8 PEM",
    downloadPrivatePem: "Download private-key PEM",
    downloadPrivateDer: "Download private-key DER",
    downloadPublicPem: "Download public-key PEM",
    downloadPublicDer: "Download public-key DER",
    caNotice:
      "The CSR requests only the Subject and SAN values entered here. A CA may ignore or replace them; this tool does not validate identity or guarantee issuance.",
  },
  errors: {
    cancelled: "CSR generation was cancelled.",
    timeout: "CSR generation exceeded the 30-second safety limit.",
    worker:
      "The generator component is unavailable. Open and use this tool once while online.",
    limitExceeded: "Input exceeded the safety limit.",
    emptyInput: "Enter at least one Subject or SAN value.",
    country: "The country code must be two ASCII letters.",
    punycode: "DNS names must use ASCII or Punycode.",
    privateKey:
      "Enter a valid private JWK or PKCS#8 private key whose algorithm configuration matches.",
    fallback: "Could not generate the CSR: {message}",
    fileTooLarge: "Private-key files are limited to 1 MiB.",
    fileReadFailed: "Could not read the private-key file.",
  },
};

export const csrGeneratorCopyBundle: LocalizedCopy<CsrGeneratorCopyBundle> = {
  zh,
  en,
};

export function csrGeneratorCopyFor(locale: Locale): CsrGeneratorCopy {
  return localizedCopy(locale, csrGeneratorCopyBundle).ui;
}

export function csrGeneratorErrorCopyFor(
  locale: Locale,
): CsrGeneratorErrorCopy {
  return localizedCopy(locale, csrGeneratorCopyBundle).errors;
}
