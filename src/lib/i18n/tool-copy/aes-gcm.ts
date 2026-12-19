import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface AesGcmCopy {
  operation: string;
  encrypt: string;
  decrypt: string;
  key: string;
  keySource: string;
  encoded: string;
  keyEncoding: string;
  jwk: string;
  keyLength: string;
  generateKey: string;
  showKey: string;
  hideKey: string;
  keyPlaceholder: string;
  copyKey: string;
  downloadKey: string;
  downloadJwk: string;
  inputType: string;
  text: string;
  file: string;
  plaintext: string;
  plaintextPlaceholder: string;
  choosePlaintextFile: string;
  selected: string;
  additionalData: string;
  none: string;
  aadText: string;
  aadEncoded: string;
  aadPlaceholder: string;
  fieldEncoding: string;
  manualIv: string;
  iv: string;
  ivPlaceholder: string;
  ivWarning: string;
  decryptSource: string;
  envelope: string;
  rawFields: string;
  envelopeInput: string;
  envelopePlaceholder: string;
  importEnvelope: string;
  ciphertextType: string;
  ciphertext: string;
  ciphertextPlaceholder: string;
  chooseCiphertextFile: string;
  tag: string;
  tagPlaceholder: string;
  outputType: string;
  runEncrypt: string;
  runDecrypt: string;
  cancel: string;
  clear: string;
  privacy: string;
  memory: string;
  result: string;
  generated: string;
  encrypted: string;
  decrypted: string;
  package: string;
  rawOutput: string;
  copy: string;
  copyPackage: string;
  downloadPackage: string;
  downloadCiphertext: string;
  downloadTag: string;
  copyReport: string;
  downloadReport: string;
  downloadPlaintext: string;
  noResult: string;
  bytes: string;
  authentication: string;
  requiredFile: string;
  fileTooLarge: string;
  textTooLarge: string;
  envelopeTooLarge: string;
  readFailed: string;
  downloadStarted: string;
}

export interface AesGcmErrorCopy {
  cancelled: string;
  authenticationFailed: string;
  invalidUtf8: string;
  ivLength: string;
  tagLength: string;
  keyLength: string;
  limitExceeded: string;
  fallback: string;
}

type AesGcmCopyBundle = {
  ui: AesGcmCopy;
  errors: AesGcmErrorCopy;
};

const zh: AesGcmCopyBundle = {
  ui: {
    operation: "操作",
    encrypt: "加密",
    decrypt: "解密",
    key: "AES 密钥",
    keySource: "密钥格式",
    encoded: "编码密钥",
    keyEncoding: "密钥编码",
    jwk: "oct JWK",
    keyLength: "生成密钥长度",
    generateKey: "生成新密钥",
    showKey: "显示密钥",
    hideKey: "隐藏密钥",
    keyPlaceholder: "输入 Hex、Base64、Base64URL 密钥或 oct JWK",
    copyKey: "复制密钥",
    downloadKey: "下载密钥",
    downloadJwk: "下载 JWK",
    inputType: "明文类型",
    text: "文本",
    file: "文件",
    plaintext: "待加密文本",
    plaintextPlaceholder: "输入待加密的 UTF-8 文本",
    choosePlaintextFile: "选择明文文件",
    selected: "已选择",
    additionalData: "附加认证数据（AAD）",
    none: "无",
    aadText: "AAD 文本",
    aadEncoded: "编码 AAD",
    aadPlaceholder: "可选；AAD 不会被加密",
    fieldEncoding: "字段编码",
    manualIv: "手动提供 IV",
    iv: "IV",
    ivPlaceholder: "必须恰好解码为 12 字节",
    ivWarning: "绝不能对同一 AES-GCM 密钥复用 IV。默认自动生成 IV 更安全。",
    decryptSource: "密文来源",
    envelope: "AES-GCM JSON 包",
    rawFields: "原始字段",
    envelopeInput: "AES-GCM JSON 包",
    envelopePlaceholder: "粘贴版本 1 AES-GCM JSON 包",
    importEnvelope: "导入 JSON 包",
    ciphertextType: "密文类型",
    ciphertext: "密文",
    ciphertextPlaceholder: "输入编码密文；空密文合法",
    chooseCiphertextFile: "选择密文文件",
    tag: "认证标签",
    tagPlaceholder: "必须恰好解码为 16 字节",
    outputType: "明文输出",
    runEncrypt: "加密",
    runDecrypt: "认证并解密",
    cancel: "取消",
    clear: "清空",
    privacy:
      "所有密码学操作仅在当前浏览器 Worker 中完成。密钥、AAD、原始字段和文件内容不会写入历史、预设或工具传递。",
    memory: "生成的密钥仅保存在当前页面内存；JavaScript 无法保证安全擦除。",
    result: "结果",
    generated: "密钥已生成并装入当前会话",
    encrypted: "加密和认证已完成",
    decrypted: "认证有效，解密已完成",
    package: "规范 JSON 包",
    rawOutput: "原始字段",
    copy: "复制",
    copyPackage: "复制 JSON 包",
    downloadPackage: "下载 JSON 包",
    downloadCiphertext: "下载密文",
    downloadTag: "下载标签",
    copyReport: "复制报告",
    downloadReport: "下载报告",
    downloadPlaintext: "下载明文",
    noResult: "完成操作后将在这里显示安全结果。",
    bytes: "字节",
    authentication: "认证有效",
    requiredFile: "请先选择文件。",
    fileTooLarge: "文件不能超过 50 MiB。",
    textTooLarge: "文本不能超过 5 MiB。",
    envelopeTooLarge: "JSON 包超过安全大小限制。",
    readFailed: "无法读取所选文件。",
    downloadStarted: "已开始下载",
  },
  errors: {
    cancelled: "处理已取消。",
    authenticationFailed: "AES-GCM 认证失败；密钥、IV、AAD、密文或标签不匹配。",
    invalidUtf8: "认证后的明文不是有效 UTF-8，请选择文件输出。",
    ivLength: "AES-GCM IV 必须恰好为 12 字节。",
    tagLength: "认证标签必须恰好为 16 字节。",
    keyLength: "AES 密钥必须为 128、192 或 256 位。",
    limitExceeded: "输入超过安全限制：{message}",
    fallback: "无法完成 AES-GCM 操作：{message}",
  },
};

const en: AesGcmCopyBundle = {
  ui: {
    operation: "Operation",
    encrypt: "Encrypt",
    decrypt: "Decrypt",
    key: "AES key",
    keySource: "Key format",
    encoded: "Encoded key",
    keyEncoding: "Key encoding",
    jwk: "oct JWK",
    keyLength: "Generated key length",
    generateKey: "Generate new key",
    showKey: "Show key",
    hideKey: "Hide key",
    keyPlaceholder: "Enter a Hex, Base64, Base64URL key or oct JWK",
    copyKey: "Copy key",
    downloadKey: "Download key",
    downloadJwk: "Download JWK",
    inputType: "Plaintext type",
    text: "Text",
    file: "File",
    plaintext: "Plaintext to encrypt",
    plaintextPlaceholder: "Enter UTF-8 plaintext",
    choosePlaintextFile: "Choose plaintext file",
    selected: "Selected",
    additionalData: "Additional authenticated data (AAD)",
    none: "None",
    aadText: "AAD text",
    aadEncoded: "Encoded AAD",
    aadPlaceholder: "Optional; AAD is authenticated but not encrypted",
    fieldEncoding: "Field encoding",
    manualIv: "Provide IV manually",
    iv: "IV",
    ivPlaceholder: "Must decode to exactly 12 bytes",
    ivWarning:
      "Never reuse an IV with the same AES-GCM key. Automatic IV generation is safer.",
    decryptSource: "Ciphertext source",
    envelope: "AES-GCM JSON package",
    rawFields: "Raw fields",
    envelopeInput: "AES-GCM JSON package",
    envelopePlaceholder: "Paste a version 1 AES-GCM JSON package",
    importEnvelope: "Import JSON package",
    ciphertextType: "Ciphertext type",
    ciphertext: "Ciphertext",
    ciphertextPlaceholder: "Enter encoded ciphertext; empty is valid",
    chooseCiphertextFile: "Choose ciphertext file",
    tag: "Authentication tag",
    tagPlaceholder: "Must decode to exactly 16 bytes",
    outputType: "Plaintext output",
    runEncrypt: "Encrypt",
    runDecrypt: "Authenticate and decrypt",
    cancel: "Cancel",
    clear: "Clear",
    privacy:
      "Cryptographic operations run only in a browser worker. Keys, AAD, raw fields, and file contents never enter history, presets, or tool handoff.",
    memory:
      "Generated keys stay only in this page's memory; JavaScript cannot guarantee secure erasure.",
    result: "Result",
    generated: "Key generated and loaded into this session",
    encrypted: "Encryption and authentication completed",
    decrypted: "Authentication valid; decryption completed",
    package: "Canonical JSON package",
    rawOutput: "Raw fields",
    copy: "Copy",
    copyPackage: "Copy JSON package",
    downloadPackage: "Download JSON package",
    downloadCiphertext: "Download ciphertext",
    downloadTag: "Download tag",
    copyReport: "Copy report",
    downloadReport: "Download report",
    downloadPlaintext: "Download plaintext",
    noResult: "Run an operation to see its safe result.",
    bytes: "bytes",
    authentication: "Authentication valid",
    requiredFile: "Choose a file first.",
    fileTooLarge: "Files are limited to 50 MiB.",
    textTooLarge: "Text is limited to 5 MiB.",
    envelopeTooLarge: "The JSON package exceeds the safe size limit.",
    readFailed: "The selected file could not be read.",
    downloadStarted: "Download started",
  },
  errors: {
    cancelled: "Processing was cancelled.",
    authenticationFailed:
      "AES-GCM authentication failed; the key, IV, AAD, ciphertext, or tag does not match.",
    invalidUtf8:
      "The authenticated plaintext is not valid UTF-8; choose file output.",
    ivLength: "The AES-GCM IV must be exactly 12 bytes.",
    tagLength: "The authentication tag must be exactly 16 bytes.",
    keyLength: "The AES key must be 128, 192, or 256 bits.",
    limitExceeded: "Input exceeds the safety limit: {message}",
    fallback: "Unable to complete the AES-GCM operation: {message}",
  },
};

export const aesGcmCopyBundle: LocalizedCopy<AesGcmCopyBundle> = {
  zh,
  en,
};

export function aesGcmCopyFor(locale: Locale): AesGcmCopy {
  return localizedCopy(locale, aesGcmCopyBundle).ui;
}

export function aesGcmErrorCopyFor(locale: Locale): AesGcmErrorCopy {
  return localizedCopy(locale, aesGcmCopyBundle).errors;
}
