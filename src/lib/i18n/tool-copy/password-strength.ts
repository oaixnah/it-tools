import type {
  PasswordAttackScenario,
  PasswordPatternKind,
  PasswordStrengthScore,
} from "@/lib/tools/password-strength/types";
import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface PasswordStrengthCopy {
  input: string;
  placeholder: string;
  show: string;
  hide: string;
  clear: string;
  localNotice: string;
  onDemandNotice: string;
  empty: string;
  analyzing: string;
  score: string;
  scoreLabels: Record<PasswordStrengthScore, string>;
  guesses: string;
  entropy: string;
  bits: string;
  attackTitle: string;
  attackDescription: string;
  scenarios: Record<PasswordAttackScenario, string>;
  patternsTitle: string;
  noPatterns: string;
  patterns: Record<PasswordPatternKind, string>;
  feedbackTitle: string;
  noFeedback: string;
  warnings: Record<string, string>;
  suggestions: Record<string, string>;
  report: string;
  copy: string;
  download: string;
  estimateNotice: string;
}

export interface PasswordStrengthFormatCopy {
  infinite: string;
  centuries: string;
  lessThanSecond: string;
  durationUnits: {
    year: string;
    month: string;
    day: string;
    hour: string;
    minute: string;
    second: string;
  };
}

export interface PasswordStrengthErrorCopy {
  limitExceeded: string;
  cancelled: string;
  fallback: string;
}

type PasswordStrengthCopyBundle = {
  ui: PasswordStrengthCopy;
  format: PasswordStrengthFormatCopy;
  errors: PasswordStrengthErrorCopy;
};

const zh: PasswordStrengthCopyBundle = {
  ui: {
    input: "要分析的密码",
    placeholder: "输入或从安全生成器传递密码",
    show: "显示密码",
    hide: "隐藏密码",
    clear: "清空密码",
    localNotice:
      "密码仅发送到此浏览器内的专用 Worker；不会上传，也不会写入执行历史。",
    onDemandNotice:
      "分析模型会在首次在线使用时下载，并保存在浏览器中供后续离线使用。",
    empty: "输入密码后将自动显示本地分析结果。",
    analyzing: "正在本地分析…",
    score: "强度评分",
    scoreLabels: {
      "0": "极弱",
      "1": "很弱",
      "2": "一般",
      "3": "较强",
      "4": "很强",
    },
    guesses: "估算猜测次数",
    entropy: "估算猜测熵",
    bits: "比特",
    attackTitle: "攻击场景估算",
    attackDescription:
      "时间取决于服务限速、密码存储方式和攻击硬件，仅用于相对比较。",
    scenarios: {
      "online-throttled": "限速在线攻击",
      "online-unthrottled": "不限速在线攻击",
      "offline-slow": "慢 Hash 离线攻击",
      "offline-fast": "快 Hash 离线攻击",
    },
    patternsTitle: "识别到的模式",
    noPatterns: "未识别到明显的可猜测模式。",
    patterns: {
      dictionary: "词典或常见密码",
      spatial: "键盘路径",
      repeat: "重复内容",
      sequence: "字符序列",
      "word-sequence": "单词序列",
      regex: "年份等固定模式",
      date: "日期",
      bruteforce: "暴力猜测片段",
      separator: "分隔符",
      other: "其他模式",
    },
    feedbackTitle: "改进建议",
    noFeedback: "没有额外建议；仍应为每个账户使用唯一密码并启用多因素认证。",
    warnings: {
      straightRow: "连续键盘行很容易被猜到。",
      keyPattern: "短键盘路径很容易被猜到。",
      simpleRepeat: "重复字符很容易被猜到。",
      extendedRepeat: "重复的字符组合很容易被猜到。",
      sequences: "常见字符序列很容易被猜到。",
      recentYears: "最近年份很容易被猜到。",
      dates: "日期很容易被猜到。",
      topTen: "这是最常用的密码之一。",
      topHundred: "这是频繁使用的密码。",
      common: "这是常用密码。",
      similarToCommon: "它与常用密码非常相似。",
      wordByItself: "单个词很容易被猜到。",
      namesByThemselves: "单独使用姓名很容易被猜到。",
      commonNames: "常见姓名很容易被猜到。",
      userInputs: "不要使用个人或页面相关信息。",
      pwned: "该模型报告密码可能已泄露。",
    },
    suggestions: {
      l33t: "避免可预测的字母替换。",
      reverseWords: "避免反向拼写常见词。",
      allUppercase: "全大写不会显著增加强度。",
      capitalization: "避免只将首字母大写。",
      dates: "避免与你相关的日期和年份。",
      recentYears: "避免最近年份。",
      associatedYears: "避免与你相关的年份。",
      sequences: "避免常见字符序列。",
      repeated: "避免重复单词或字符。",
      longerKeyboardPattern: "不要依赖简单键盘路径。",
      anotherWord: "增加不常见的单词。",
      useWords: "使用多个不构成常见短语的词。",
      noNeed: "长度比强制混用符号、数字和大写字母更重要。",
      pwned: "如果在其他位置使用过，请立即更换。",
    },
    report: "脱敏分析报告",
    copy: "复制报告",
    download: "下载报告",
    estimateNotice:
      "评分和破解时间是基于猜测模型的估算，不代表安全保证；本工具不执行泄露数据库查询。",
  },
  format: {
    infinite: "无限",
    centuries: "数百年以上",
    lessThanSecond: "不到 1 秒",
    durationUnits: {
      year: "年",
      month: "个月",
      day: "天",
      hour: "小时",
      minute: "分钟",
      second: "秒",
    },
  },
  errors: {
    limitExceeded: "密码不能超过 {maximum} 个字符。",
    cancelled: "分析已取消。",
    fallback: "本地密码模型无法完成分析。",
  },
};

const en: PasswordStrengthCopyBundle = {
  ui: {
    input: "Password to analyze",
    placeholder: "Enter or send a password from the secure generator",
    show: "Show password",
    hide: "Hide password",
    clear: "Clear password",
    localNotice:
      "The password is sent only to a dedicated worker in this browser. It is never uploaded or written to execution history.",
    onDemandNotice:
      "The analysis model downloads on first online use and is then cached for offline use.",
    empty: "Enter a password to see the local analysis update automatically.",
    analyzing: "Analyzing locally…",
    score: "Strength score",
    scoreLabels: {
      "0": "Very weak",
      "1": "Weak",
      "2": "Fair",
      "3": "Strong",
      "4": "Very strong",
    },
    guesses: "Estimated guesses",
    entropy: "Estimated guess entropy",
    bits: "bits",
    attackTitle: "Attack scenario estimates",
    attackDescription:
      "Times depend on rate limits, password storage, and attacker hardware; use them only for relative comparison.",
    scenarios: {
      "online-throttled": "Throttled online attack",
      "online-unthrottled": "Unthrottled online attack",
      "offline-slow": "Slow-hash offline attack",
      "offline-fast": "Fast-hash offline attack",
    },
    patternsTitle: "Detected patterns",
    noPatterns: "No obvious guessable patterns were detected.",
    patterns: {
      dictionary: "Dictionary or common password",
      spatial: "Keyboard pattern",
      repeat: "Repeated content",
      sequence: "Character sequence",
      "word-sequence": "Word sequence",
      regex: "Year or fixed pattern",
      date: "Date",
      bruteforce: "Brute-force segment",
      separator: "Separator",
      other: "Other pattern",
    },
    feedbackTitle: "Improvement guidance",
    noFeedback:
      "No additional guidance. Still use a unique password for every account and enable multi-factor authentication.",
    warnings: {
      straightRow: "Straight keyboard rows are easy to guess.",
      keyPattern: "Short keyboard patterns are easy to guess.",
      simpleRepeat: "Repeated characters are easy to guess.",
      extendedRepeat: "Repeated character groups are easy to guess.",
      sequences: "Common character sequences are easy to guess.",
      recentYears: "Recent years are easy to guess.",
      dates: "Dates are easy to guess.",
      topTen: "This is one of the most used passwords.",
      topHundred: "This is a frequently used password.",
      common: "This is a commonly used password.",
      similarToCommon: "This is similar to a common password.",
      wordByItself: "Single words are easy to guess.",
      namesByThemselves: "Names used alone are easy to guess.",
      commonNames: "Common names are easy to guess.",
      userInputs: "Avoid personal or page-related information.",
      pwned: "The model reports that this password may be exposed.",
    },
    suggestions: {
      l33t: "Avoid predictable letter substitutions.",
      reverseWords: "Avoid reversed common words.",
      allUppercase: "All-uppercase text adds little strength.",
      capitalization: "Avoid capitalizing only the first letter.",
      dates: "Avoid dates and years associated with you.",
      recentYears: "Avoid recent years.",
      associatedYears: "Avoid years associated with you.",
      sequences: "Avoid common character sequences.",
      repeated: "Avoid repeated words and characters.",
      longerKeyboardPattern: "Do not rely on simple keyboard paths.",
      anotherWord: "Add more uncommon words.",
      useWords: "Use multiple words that do not form a common phrase.",
      noNeed:
        "Length matters more than forcing symbols, numbers, and uppercase letters.",
      pwned: "Change it anywhere else it has been used.",
    },
    report: "Sanitized analysis report",
    copy: "Copy report",
    download: "Download report",
    estimateNotice:
      "Scores and crack times are model estimates, not security guarantees. This tool does not query breach databases.",
  },
  format: {
    infinite: "Infinite",
    centuries: "centuries",
    lessThanSecond: "less than a second",
    durationUnits: {
      year: "year",
      month: "month",
      day: "day",
      hour: "hour",
      minute: "minute",
      second: "second",
    },
  },
  errors: {
    limitExceeded: "Passwords cannot exceed {maximum} characters.",
    cancelled: "Analysis was cancelled.",
    fallback: "The local password model could not complete the analysis.",
  },
};

export const passwordStrengthCopyBundle: LocalizedCopy<PasswordStrengthCopyBundle> =
  {
    zh,
    en,
  };

export function passwordStrengthCopyFor(locale: Locale): PasswordStrengthCopy {
  return localizedCopy(locale, passwordStrengthCopyBundle).ui;
}

export function passwordStrengthFormatCopyFor(
  locale: Locale,
): PasswordStrengthFormatCopy {
  return localizedCopy(locale, passwordStrengthCopyBundle).format;
}

export function passwordStrengthErrorCopyFor(
  locale: Locale,
): PasswordStrengthErrorCopy {
  return localizedCopy(locale, passwordStrengthCopyBundle).errors;
}
