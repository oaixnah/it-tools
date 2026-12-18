import type {
  PassphraseSeparator,
  SecureGeneratorKind,
} from "@/lib/tools/secure-generator/types";
import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface SecureGeneratorCopy {
  modes: Record<SecureGeneratorKind, string>;
  mode: string;
  count: string;
  length: string;
  bytes: string;
  words: string;
  encoding: string;
  separator: string;
  separators: Record<PassphraseSeparator, string>;
  lowercase: string;
  uppercase: string;
  numbers: string;
  symbols: string;
  ambiguous: string;
  generate: string;
  output: string;
  empty: string;
  copy: string;
  download: string;
  localNotice: string;
  entropy: string;
  lowWordCount: string;
}

export interface SecureGeneratorErrorCopy {
  count: string;
  length: string;
  byteLength: string;
  wordCount: string;
  separator: string;
  characters: string;
  output: string;
  randomSource: string;
  fallback: string;
}

type SecureGeneratorCopyBundle = {
  ui: SecureGeneratorCopy;
  errors: SecureGeneratorErrorCopy;
};

const zh: SecureGeneratorCopyBundle = {
  ui: {
    modes: {
      "uuid-v4": "UUID v4",
      "uuid-v7": "UUID v7",
      ulid: "ULID",
      nanoid: "NanoID",
      "random-string": "随机字符串",
      password: "密码",
      passphrase: "助记口令",
      token: "Token",
      "api-secret": "API Secret",
      "csp-nonce": "CSP Nonce",
    },
    mode: "类型",
    count: "数量",
    length: "长度",
    bytes: "字节数",
    words: "单词数",
    encoding: "编码",
    separator: "分隔符",
    separators: {
      space: "空格",
      hyphen: "连字符",
      underscore: "下划线",
      period: "句点",
    },
    lowercase: "小写字母",
    uppercase: "大写字母",
    numbers: "数字",
    symbols: "符号",
    ambiguous: "排除易混淆字符",
    generate: "安全生成",
    output: "生成结果",
    empty: "选择参数后安全生成结果。",
    copy: "复制全部",
    download: "下载",
    localNotice: "仅使用浏览器 Web Crypto；不会上传或回退到不安全随机数。",
    entropy: "理论熵约 {bits} bit",
    lowWordCount: "少于 6 个词低于 EFF 推荐配置。",
  },
  errors: {
    count: "数量必须是 1 到 100 之间的整数。",
    length: "长度超出当前生成类型允许的范围。",
    byteLength: "Token 字节数必须是 16 到 128 之间的整数。",
    wordCount: "单词数必须是 {minimum} 到 {maximum} 之间的整数。",
    separator: "请选择支持的助记口令分隔符。",
    characters: "请至少选择一种字符组。",
    output: "生成结果不能超过 128 KiB。",
    randomSource: "浏览器没有提供可用的安全随机源，已停止生成。",
    fallback: "安全生成失败，请检查参数。",
  },
};

const en: SecureGeneratorCopyBundle = {
  ui: {
    modes: {
      "uuid-v4": "UUID v4",
      "uuid-v7": "UUID v7",
      ulid: "ULID",
      nanoid: "NanoID",
      "random-string": "Random string",
      password: "Password",
      passphrase: "Passphrase",
      token: "Token",
      "api-secret": "API Secret",
      "csp-nonce": "CSP Nonce",
    },
    mode: "Type",
    count: "Count",
    length: "Length",
    bytes: "Bytes",
    words: "Words",
    encoding: "Encoding",
    separator: "Separator",
    separators: {
      space: "Space",
      hyphen: "Hyphen",
      underscore: "Underscore",
      period: "Period",
    },
    lowercase: "Lowercase",
    uppercase: "Uppercase",
    numbers: "Numbers",
    symbols: "Symbols",
    ambiguous: "Exclude ambiguous characters",
    generate: "Generate securely",
    output: "Generated values",
    empty: "Choose settings and generate secure values.",
    copy: "Copy all",
    download: "Download",
    localNotice:
      "Uses browser Web Crypto only; values are never uploaded or generated with an insecure fallback.",
    entropy: "About {bits} bits of entropy",
    lowWordCount: "Fewer than 6 words is below the EFF recommendation.",
  },
  errors: {
    count: "Count must be an integer between 1 and 100.",
    length: "Length is outside the allowed range for this type.",
    byteLength: "Token bytes must be an integer between 16 and 128.",
    wordCount: "Word count must be an integer between {minimum} and {maximum}.",
    separator: "Choose a supported passphrase separator.",
    characters: "Select at least one character set.",
    output: "Generated output cannot exceed 128 KiB.",
    randomSource:
      "No secure random source is available in this browser, so generation stopped.",
    fallback: "Generation failed; check the settings.",
  },
};

export const secureGeneratorCopyBundle: LocalizedCopy<SecureGeneratorCopyBundle> =
  {
    zh,
    en,
  };

export function secureGeneratorCopyFor(locale: Locale): SecureGeneratorCopy {
  return localizedCopy(locale, secureGeneratorCopyBundle).ui;
}

export function secureGeneratorErrorCopyFor(
  locale: Locale,
): SecureGeneratorErrorCopy {
  return localizedCopy(locale, secureGeneratorCopyBundle).errors;
}
