import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface SelfSignedCertificateGeneratorCopy {
  mode: string;
  generateMode: string;
  importMode: string;
  profile: string;
  server: string;
  client: string;
  both: string;
  algorithm: string;
  hash: string;
  rsaSize: string;
  curve: string;
  validity: string;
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
  trustWarning: string;
  scopeWarning: string;
  result: string;
  copyCertificate: string;
  downloadCertificatePem: string;
  downloadCertificateDer: string;
  downloadReport: string;
  signature: string;
  publicKey: string;
  subjectResult: string;
  validityResult: string;
  sansResult: string;
  generatedKey: string;
  privateWarning: string;
  revealPrivate: string;
  hidePrivate: string;
  copyPrivate: string;
  downloadPrivatePem: string;
  downloadPrivateDer: string;
  downloadPublicPem: string;
  downloadPublicDer: string;
}

export interface SelfSignedCertificateGeneratorErrorCopy {
  cancelled: string;
  timeout: string;
  worker: string;
  limitExceeded: string;
  emptyInput: string;
  sanRequired: string;
  validityDays: string;
  country: string;
  punycode: string;
  privateKey: string;
  fallback: string;
  fileTooLarge: string;
  fileReadFailed: string;
}

type SelfSignedCertificateGeneratorCopyBundle = {
  ui: SelfSignedCertificateGeneratorCopy;
  errors: SelfSignedCertificateGeneratorErrorCopy;
};

const zh: SelfSignedCertificateGeneratorCopyBundle = {
  ui: {
    mode: "密钥来源",
    generateMode: "生成新密钥",
    importMode: "导入私钥",
    profile: "证书用途",
    server: "TLS 服务端",
    client: "TLS 客户端",
    both: "TLS 服务端 + 客户端",
    algorithm: "密钥算法",
    hash: "签名哈希",
    rsaSize: "RSA 位数",
    curve: "EC 曲线",
    validity: "有效天数",
    subject: "证书主体（Subject）",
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
    privateInput: "私有 JWK 或 PKCS#8 PEM",
    privatePlaceholder:
      "粘贴私有 JWK 或单个 -----BEGIN PRIVATE KEY----- PEM 块",
    chooseFile: "选择 PKCS#8/JWK 文件",
    selectedFile: "已选择私钥文件",
    removeFile: "移除所选私钥文件",
    generate: "生成证书",
    cancel: "取消",
    clear: "清空",
    privacy:
      "Subject、SAN、证书和私钥只在当前浏览器中处理，不写入草稿、预设或执行历史。",
    offline: "生成组件首次在线使用后可离线运行，不会回退到服务端。",
    trustWarning:
      "自签名证书不会自动获得浏览器或系统信任，仅用于你控制的开发和测试环境。",
    scopeWarning:
      "本工具固定生成 CA=false 的终端证书，不提供根 CA、CSR 签发、证书链或自定义扩展。",
    result: "已验证的自签名证书",
    copyCertificate: "复制证书 PEM",
    downloadCertificatePem: "下载证书 PEM",
    downloadCertificateDer: "下载证书 DER",
    downloadReport: "下载 JSON 报告",
    signature: "签名",
    publicKey: "公钥",
    subjectResult: "证书主体",
    validityResult: "有效期",
    sansResult: "SAN",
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
  },
  errors: {
    cancelled: "证书生成已取消。",
    timeout: "证书生成超过 30 秒安全时限。",
    worker: "生成组件不可用；请先联网使用一次此工具。",
    limitExceeded: "输入超过安全限制。",
    emptyInput: "至少填写一项 Subject 或 SAN。",
    sanRequired: "TLS 服务端证书至少需要一个 DNS 或 IP SAN。",
    validityDays: "有效天数必须是 1 到 3650 之间的整数。",
    country: "国家代码必须是两个 ASCII 字母。",
    punycode: "DNS 名称必须使用 ASCII 或 Punycode。",
    privateKey: "需要有效的私有 JWK 或 PKCS#8 私钥，且算法配置必须匹配。",
    fallback: "无法生成证书：{message}",
    fileTooLarge: "私钥文件不能超过 1 MiB。",
    fileReadFailed: "无法读取私钥文件。",
  },
};

const en: SelfSignedCertificateGeneratorCopyBundle = {
  ui: {
    mode: "Key source",
    generateMode: "Generate a new key",
    importMode: "Import a private key",
    profile: "Certificate profile",
    server: "TLS server",
    client: "TLS client",
    both: "TLS server + client",
    algorithm: "Key algorithm",
    hash: "Signature hash",
    rsaSize: "RSA modulus",
    curve: "EC curve",
    validity: "Validity days",
    subject: "Certificate subject",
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
    privateInput: "Private JWK or PKCS#8 PEM",
    privatePlaceholder:
      "Paste a private JWK or one -----BEGIN PRIVATE KEY----- PEM block",
    chooseFile: "Choose PKCS#8/JWK file",
    selectedFile: "Selected private-key file",
    removeFile: "Remove selected private-key file",
    generate: "Generate certificate",
    cancel: "Cancel",
    clear: "Clear",
    privacy:
      "Subject, SANs, certificates, and private keys are processed only in this browser and are not saved to drafts, presets, or execution history.",
    offline:
      "The generator works offline after its first online use and never falls back to a server.",
    trustWarning:
      "Self-signed certificates are not automatically trusted by browsers or operating systems. Use them only in development or test environments you control.",
    scopeWarning:
      "This tool always creates CA=false end-entity certificates. It does not create root CAs, sign CSRs, build chains, or expose custom extensions.",
    result: "Verified self-signed certificate",
    copyCertificate: "Copy certificate PEM",
    downloadCertificatePem: "Download certificate PEM",
    downloadCertificateDer: "Download certificate DER",
    downloadReport: "Download JSON report",
    signature: "Signature",
    publicKey: "Public key",
    subjectResult: "Certificate subject",
    validityResult: "Validity",
    sansResult: "SANs",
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
  },
  errors: {
    cancelled: "Certificate generation was cancelled.",
    timeout: "Certificate generation exceeded the 30-second safety limit.",
    worker:
      "The generator component is unavailable. Open and use this tool once while online.",
    limitExceeded: "Input exceeded the safety limit.",
    emptyInput: "Enter at least one Subject or SAN value.",
    sanRequired: "TLS server certificates require at least one DNS or IP SAN.",
    validityDays: "Validity days must be an integer between 1 and 3650.",
    country: "The country code must be two ASCII letters.",
    punycode: "DNS names must use ASCII or Punycode.",
    privateKey:
      "Enter a valid private JWK or PKCS#8 private key whose algorithm configuration matches.",
    fallback: "Could not generate the certificate: {message}",
    fileTooLarge: "Private-key files are limited to 1 MiB.",
    fileReadFailed: "Could not read the private-key file.",
  },
};

export const selfSignedCertificateGeneratorCopyBundle: LocalizedCopy<SelfSignedCertificateGeneratorCopyBundle> =
  {
    zh,
    en,
  };

export function selfSignedCertificateGeneratorCopyFor(
  locale: Locale,
): SelfSignedCertificateGeneratorCopy {
  return localizedCopy(locale, selfSignedCertificateGeneratorCopyBundle).ui;
}

export function selfSignedCertificateGeneratorErrorCopyFor(
  locale: Locale,
): SelfSignedCertificateGeneratorErrorCopy {
  return localizedCopy(locale, selfSignedCertificateGeneratorCopyBundle).errors;
}
