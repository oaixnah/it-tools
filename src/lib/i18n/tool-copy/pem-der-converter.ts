import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";
import type {
  PkiArtifactType,
  PkiFormatAlgorithm,
} from "@/lib/tools/pki-format/types";

export interface PemDerConverterCopy {
  chooseFile: string;
  convert: string;
  confirm: string;
  cancel: string;
  clear: string;
  input: string;
  placeholder: string;
  selectedFile: string;
  removeFile: string;
  privacy: string;
  offline: string;
  ambiguity: string;
  objectType: string;
  sourceFormat: string;
  pemLabel: string;
  size: string;
  algorithms: string;
  fingerprint: string;
  result: string;
  pemOutput: string;
  privateHidden: string;
  showPrivate: string;
  hidePrivate: string;
  copyPem: string;
  copyJson: string;
  copyFingerprint: string;
  downloadPem: string;
  downloadDer: string;
  downloadJson: string;
  deepInspect: string;
  noEvaluation: string;
}

export type PemDerConverterArtifactCopy = Record<PkiArtifactType, string>;
export type PemDerConverterRoleCopy = Record<
  PkiFormatAlgorithm["role"],
  string
>;

export interface PemDerConverterErrorCopy {
  cancelled: string;
  timeout: string;
  worker: string;
  limitExceeded: string;
  emptyInput: string;
  encryptedPrivate: string;
  legacyKey: string;
  multiplePem: string;
  artifactMismatch: string;
  fileTooLarge: string;
  fileReadFailed: string;
  fallback: string;
}

type PemDerConverterCopyBundle = {
  ui: PemDerConverterCopy;
  artifacts: PemDerConverterArtifactCopy;
  roles: PemDerConverterRoleCopy;
  errors: PemDerConverterErrorCopy;
};

const zh: PemDerConverterCopyBundle = {
  ui: {
    chooseFile: "选择 PEM 或 DER 文件",
    convert: "识别并转换",
    confirm: "确认对象类型",
    cancel: "取消",
    clear: "清空",
    input: "PEM 对象",
    placeholder:
      "粘贴单个 CERTIFICATE、CERTIFICATE REQUEST、PUBLIC KEY 或 PRIVATE KEY PEM 块",
    selectedFile: "已选择文件",
    removeFile: "移除所选文件",
    privacy:
      "内容仅在浏览器本地处理。私钥不会进入历史、预设或工具传递；草稿默认关闭，开启后也仅保留在当前会话。",
    offline: "PKI 解析组件首次在线使用后可离线运行。",
    ambiguity: "该 DER 结构匹配多个对象类型，请确认后继续。",
    objectType: "对象类型",
    sourceFormat: "来源格式",
    pemLabel: "规范化标签",
    size: "DER 大小",
    algorithms: "算法标识",
    fingerprint: "DER SHA-256",
    result: "封装摘要",
    pemOutput: "规范化 PEM",
    privateHidden: "私钥 PEM 默认隐藏。只有明确显示、复制或下载时才会暴露。",
    showPrivate: "显示私钥 PEM",
    hidePrivate: "隐藏私钥 PEM",
    copyPem: "复制 PEM",
    copyJson: "复制 JSON 摘要",
    copyFingerprint: "复制 SHA-256",
    downloadPem: "下载 PEM",
    downloadDer: "下载 DER",
    downloadJson: "下载 JSON",
    deepInspect: "打开深度检查工具",
    noEvaluation: "此工具不评估信任链、签名有效性、密钥强度或用途。",
  },
  artifacts: {
    "x509-certificate": "X.509 证书",
    "pkcs10-csr": "PKCS#10 CSR",
    "spki-public-key": "SPKI 公钥",
    "pkcs8-private-key": "PKCS#8 私钥",
  },
  roles: {
    signature: "签名算法",
    "public-key": "公钥算法",
    "private-key": "私钥算法",
  },
  errors: {
    cancelled: "转换已取消。",
    timeout: "转换超过 10 秒安全时限。",
    worker: "PKI 解析组件不可用，请先联网使用一次。",
    limitExceeded: "输入不能超过 1 MiB。",
    emptyInput: "请输入一个 PEM 对象或选择文件。",
    encryptedPrivate: "首版不支持加密私钥。",
    legacyKey: "首版不支持 PKCS#1 或 SEC1 旧式密钥。",
    multiplePem: "首版只支持单个 PEM 块。",
    artifactMismatch: "所选类型与 DER 结构不匹配。",
    fileTooLarge: "文件不能超过 1 MiB。",
    fileReadFailed: "无法读取该文件。",
    fallback: "无法识别该对象，请检查 PEM/DER 类型和编码。",
  },
};

const en: PemDerConverterCopyBundle = {
  ui: {
    chooseFile: "Choose PEM or DER file",
    convert: "Inspect and convert",
    confirm: "Confirm object type",
    cancel: "Cancel",
    clear: "Clear",
    input: "PEM object",
    placeholder:
      "Paste one CERTIFICATE, CERTIFICATE REQUEST, PUBLIC KEY, or PRIVATE KEY PEM block",
    selectedFile: "Selected file",
    removeFile: "Remove selected file",
    privacy:
      "Content is processed only in this browser. Private keys never enter history, presets, or tool handoff; drafts are off by default and remain session-only when enabled.",
    offline: "The PKI parser works offline after its first online use.",
    ambiguity:
      "This DER structure matches more than one object type. Confirm the type to continue.",
    objectType: "Object type",
    sourceFormat: "Source format",
    pemLabel: "Normalized label",
    size: "DER size",
    algorithms: "Algorithm identifiers",
    fingerprint: "DER SHA-256",
    result: "Envelope summary",
    pemOutput: "Normalized PEM",
    privateHidden:
      "Private-key PEM is hidden by default and exposed only by an explicit show, copy, or download action.",
    showPrivate: "Show private-key PEM",
    hidePrivate: "Hide private-key PEM",
    copyPem: "Copy PEM",
    copyJson: "Copy JSON summary",
    copyFingerprint: "Copy SHA-256",
    downloadPem: "Download PEM",
    downloadDer: "Download DER",
    downloadJson: "Download JSON",
    deepInspect: "Open detailed inspector",
    noEvaluation:
      "This tool does not evaluate trust chains, signature validity, key strength, or intended use.",
  },
  artifacts: {
    "x509-certificate": "X.509 certificate",
    "pkcs10-csr": "PKCS#10 CSR",
    "spki-public-key": "SPKI public key",
    "pkcs8-private-key": "PKCS#8 private key",
  },
  roles: {
    signature: "Signature algorithm",
    "public-key": "Public-key algorithm",
    "private-key": "Private-key algorithm",
  },
  errors: {
    cancelled: "Conversion was cancelled.",
    timeout: "Conversion exceeded the 10-second safety limit.",
    worker:
      "The PKI parser is unavailable. Open and use this tool once while online.",
    limitExceeded: "Input cannot exceed 1 MiB.",
    emptyInput: "Enter a PEM object or choose a file.",
    encryptedPrivate:
      "Encrypted private keys are not supported in this version.",
    legacyKey: "Legacy PKCS#1 or SEC1 keys are not supported in this version.",
    multiplePem: "Only a single PEM block is supported in this version.",
    artifactMismatch: "The selected type does not match the DER structure.",
    fileTooLarge: "Files are limited to 1 MiB.",
    fileReadFailed: "Could not read the file.",
    fallback:
      "Could not identify this object. Check its PEM/DER type and encoding.",
  },
};

export const pemDerConverterCopyBundle: LocalizedCopy<PemDerConverterCopyBundle> =
  {
    zh,
    en,
  };

export function pemDerConverterCopyFor(locale: Locale): PemDerConverterCopy {
  return localizedCopy(locale, pemDerConverterCopyBundle).ui;
}

export function pemDerConverterArtifactCopyFor(
  locale: Locale,
): PemDerConverterArtifactCopy {
  return localizedCopy(locale, pemDerConverterCopyBundle).artifacts;
}

export function pemDerConverterRoleCopyFor(
  locale: Locale,
): PemDerConverterRoleCopy {
  return localizedCopy(locale, pemDerConverterCopyBundle).roles;
}

export function pemDerConverterErrorCopyFor(
  locale: Locale,
): PemDerConverterErrorCopy {
  return localizedCopy(locale, pemDerConverterCopyBundle).errors;
}
