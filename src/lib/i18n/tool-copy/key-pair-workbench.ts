import type { KeyPurpose } from "@/lib/tools/key-pair/types";
import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface KeyPairWorkbenchCopy {
  operation: string;
  generateMode: string;
  importMode: string;
  purpose: string;
  purposes: Record<KeyPurpose, string>;
  rsaSize: string;
  hash: string;
  curve: string;
  generate: string;
  inspect: string;
  clear: string;
  source: string;
  sourcePlaceholder: string;
  chooseFile: string;
  selectedFile: string;
  derKind: string;
  publicDer: string;
  privateDer: string;
  privacy: string;
  compatibility: string;
  report: string;
  keyType: string;
  sourceFormat: string;
  usage: string;
  fingerprint: string;
  publicKey: string;
  privateKey: string;
  publicOnly: string;
  reveal: string;
  hide: string;
  copy: string;
  downloadJwk: string;
  downloadPem: string;
  downloadDer: string;
  noResult: string;
  fileTooLarge: string;
  readFailed: string;
}

export interface KeyPairWorkbenchErrorCopy {
  emptyInput: string;
  inputTooLarge: string;
  webCryptoUnavailable: string;
  jwkSetUnsupported: string;
  invalidJwk: string;
  invalidPem: string;
  invalidPemBlock: string;
  notExportable: string;
  rsaRequired: string;
  ecRequired: string;
  curveMismatch: string;
  purposeConflict: string;
  generateFailed: string;
  fallback: string;
}

type KeyPairWorkbenchCopyBundle = {
  ui: KeyPairWorkbenchCopy;
  errors: KeyPairWorkbenchErrorCopy;
};

const zh: KeyPairWorkbenchCopyBundle = {
  ui: {
    operation: "操作",
    generateMode: "生成密钥对",
    importMode: "导入并检查",
    purpose: "密钥用途",
    purposes: {
      ecdsa: "ECDSA 签名",
      ecdh: "ECDH 密钥协商",
      "rsa-pss": "RSA-PSS 签名",
      "rsa-oaep": "RSA-OAEP 加密",
      "rsa-pkcs1": "RSASSA-PKCS1-v1_5 兼容签名",
    },
    rsaSize: "RSA 模数长度",
    hash: "RSA 哈希",
    curve: "椭圆曲线",
    generate: "生成密钥对",
    inspect: "导入并检查",
    clear: "清空",
    source: "JWK 或 PEM 密钥",
    sourcePlaceholder: "粘贴单个 JWK，或 PUBLIC KEY / PRIVATE KEY PEM 块",
    chooseFile: "选择密钥文件",
    selectedFile: "已选择文件",
    derKind: "原始 DER 类型",
    publicDer: "SPKI 公钥",
    privateDer: "PKCS#8 私钥",
    privacy:
      "所有操作仅在当前浏览器中完成。私钥不会进入草稿、历史、预设或工具传递；JavaScript 内存无法保证安全擦除。",
    compatibility:
      "PKCS#1 v1.5 仅用于需要该格式的兼容场景；新设计优先使用 RSA-PSS。",
    report: "检查报告",
    keyType: "密钥类型",
    sourceFormat: "来源格式",
    usage: "允许操作",
    fingerprint: "JWK SHA-256 指纹",
    publicKey: "公钥",
    privateKey: "私钥",
    publicOnly: "该输入只包含公钥",
    reveal: "显示私钥",
    hide: "隐藏私钥",
    copy: "复制",
    downloadJwk: "下载 JWK",
    downloadPem: "下载 PEM",
    downloadDer: "下载 DER",
    noResult: "生成或导入密钥后将在此显示标准化结果。",
    fileTooLarge: "密钥文件不能超过 1 MiB。",
    readFailed: "无法读取该密钥文件。",
  },
  errors: {
    emptyInput: "密钥输入为空。",
    inputTooLarge: "密钥输入不能超过 1 MiB。",
    webCryptoUnavailable: "当前浏览器不支持 Web Crypto。",
    jwkSetUnsupported: "首版不支持 JWK Set，请输入单个 JWK。",
    invalidJwk: "JWK JSON 无效。",
    invalidPem: "仅支持 PUBLIC KEY（SPKI）和 PRIVATE KEY（PKCS#8）PEM。",
    invalidPemBlock: "PEM 块无效或包含多个块。",
    notExportable: "ext=false 的 JWK 无法按可导出密钥导入。",
    rsaRequired: "所选用途需要 RSA 密钥。",
    ecRequired: "所选用途需要 EC 密钥。",
    curveMismatch: "JWK 曲线与当前选择不一致。",
    purposeConflict: "JWK 元数据与所选用途冲突。",
    generateFailed: "Web Crypto 无法生成密钥对。",
    fallback: "无法处理密钥：{message}",
  },
};

const en: KeyPairWorkbenchCopyBundle = {
  ui: {
    operation: "Operation",
    generateMode: "Generate key pair",
    importMode: "Import and inspect",
    purpose: "Key purpose",
    purposes: {
      ecdsa: "ECDSA signing",
      ecdh: "ECDH key agreement",
      "rsa-pss": "RSA-PSS signing",
      "rsa-oaep": "RSA-OAEP encryption",
      "rsa-pkcs1": "RSASSA-PKCS1-v1_5 compatibility signing",
    },
    rsaSize: "RSA modulus length",
    hash: "RSA hash",
    curve: "Elliptic curve",
    generate: "Generate key pair",
    inspect: "Import and inspect",
    clear: "Clear",
    source: "JWK or PEM key",
    sourcePlaceholder:
      "Paste a single JWK or a PUBLIC KEY / PRIVATE KEY PEM block",
    chooseFile: "Choose key file",
    selectedFile: "Selected file",
    derKind: "Raw DER type",
    publicDer: "SPKI public key",
    privateDer: "PKCS#8 private key",
    privacy:
      "Everything stays in this browser. Private keys never enter drafts, history, presets, or tool handoff; JavaScript memory cannot guarantee secure erasure.",
    compatibility:
      "Use PKCS#1 v1.5 only for compatibility; prefer RSA-PSS for new designs.",
    report: "Inspection report",
    keyType: "Key type",
    sourceFormat: "Source format",
    usage: "Allowed operations",
    fingerprint: "JWK SHA-256 thumbprint",
    publicKey: "Public key",
    privateKey: "Private key",
    publicOnly: "This input contains a public key only",
    reveal: "Reveal private key",
    hide: "Hide private key",
    copy: "Copy",
    downloadJwk: "Download JWK",
    downloadPem: "Download PEM",
    downloadDer: "Download DER",
    noResult: "Generate or import a key to see normalized results.",
    fileTooLarge: "Key files are limited to 1 MiB.",
    readFailed: "Could not read the key file.",
  },
  errors: {
    emptyInput: "The key input is empty.",
    inputTooLarge: "Key input is limited to 1 MiB.",
    webCryptoUnavailable: "Browser Web Crypto is unavailable.",
    jwkSetUnsupported:
      "JWK Sets are not supported in this version. Enter a single JWK.",
    invalidJwk: "The JWK JSON is invalid.",
    invalidPem:
      "Only PUBLIC KEY (SPKI) and PRIVATE KEY (PKCS#8) PEM blocks are supported.",
    invalidPemBlock: "The PEM block is invalid or contains multiple blocks.",
    notExportable:
      "A JWK with ext=false cannot be imported as an exportable key.",
    rsaRequired: "The selected purpose requires an RSA key.",
    ecRequired: "The selected purpose requires an EC key.",
    curveMismatch: "The JWK curve does not match the current selection.",
    purposeConflict: "The JWK metadata conflicts with the selected purpose.",
    generateFailed: "Web Crypto could not generate the key pair.",
    fallback: "Could not process the key: {message}",
  },
};

export const keyPairWorkbenchCopyBundle: LocalizedCopy<KeyPairWorkbenchCopyBundle> =
  {
    zh,
    en,
  };

export function keyPairWorkbenchCopyFor(locale: Locale): KeyPairWorkbenchCopy {
  return localizedCopy(locale, keyPairWorkbenchCopyBundle).ui;
}

export function keyPairWorkbenchErrorCopyFor(
  locale: Locale,
): KeyPairWorkbenchErrorCopy {
  return localizedCopy(locale, keyPairWorkbenchCopyBundle).errors;
}
