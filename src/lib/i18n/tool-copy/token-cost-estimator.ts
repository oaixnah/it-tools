import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface TokenCostEstimatorCopy {
  inputTitle: string;
  inputDescription: string;
  model: string;
  compareAll: string;
  uncachedInput: string;
  cachedInput: string;
  cacheWrite: string;
  output: string;
  estimate: string;
  clear: string;
  privacy: string;
  cacheBoundary: string;
  longBoundary: string;
  estimateBoundary: string;
  resultTitle: string;
  resultDescription: string;
  empty: string;
  totalInput: string;
  totalTokens: string;
  catalogAsOf: string;
  longContext: string;
  standardContext: string;
  estimatedTotal: string;
  rates: string;
  costs: string;
  copyJson: string;
  downloadJson: string;
  copyCsv: string;
  downloadCsv: string;
  downloaded: string;
}

export interface TokenCostEstimatorErrorCopy {
  model: string;
  emptyInput: string;
  invalidInput: string;
  outputTokens: string;
  totalTokens: string;
  fallback: string;
}

type TokenCostEstimatorCopyBundle = {
  ui: TokenCostEstimatorCopy;
  errors: TokenCostEstimatorErrorCopy;
};

const zh: TokenCostEstimatorCopyBundle = {
  ui: {
    inputTitle: "Token 用量",
    inputDescription: "输入四类 Token 数，并使用版本化离线目录估算费用。",
    model: "模型",
    compareAll: "比较全部 GPT-5.6 模型",
    uncachedInput: "非缓存输入 Token",
    cachedInput: "缓存读取 Token",
    cacheWrite: "缓存写入 Token",
    output: "输出 Token",
    estimate: "估算成本",
    clear: "清空",
    privacy:
      "工具只接受计数，不接受 Prompt；计数和报告仅保留在当前页面内存，不进入历史或工作区。",
    cacheBoundary:
      "缓存写入费率 = 普通输入费率 × 1.25；缓存读取使用目录中的独立费率。",
    longBoundary:
      "三类输入合计超过 272,000 Token 时，全部输入费率 × 2，输出费率 × 1.5。",
    estimateBoundary:
      "这是基于离线快照的确定性估算，不是账单；不含服务层级、Batch、其他模态、税费或平台舍入。",
    resultTitle: "成本估算",
    resultDescription: "金额固定为 8 位小数；费率单位为 USD / 百万 Token。",
    empty: "输入 Token 数并开始估算。",
    totalInput: "输入合计",
    totalTokens: "Token 合计",
    catalogAsOf: "目录日期",
    longContext: "长上下文费率",
    standardContext: "标准费率",
    estimatedTotal: "估算合计",
    rates: "有效费率",
    costs: "逐项金额",
    copyJson: "复制 JSON",
    downloadJson: "下载 JSON",
    copyCsv: "复制 CSV",
    downloadCsv: "下载 CSV",
    downloaded: "已开始下载",
  },
  errors: {
    model: "请选择版本化目录中的模型。",
    emptyInput: "请至少输入一项 Token 数。",
    invalidInput: "Token 数必须是非负安全整数。",
    outputTokens: "输出 Token 超过模型上限。",
    totalTokens: "输入与输出 Token 合计超过模型上下文或安全整数范围。",
    fallback: "无法按当前目录估算 Token 成本。",
  },
};

const en: TokenCostEstimatorCopyBundle = {
  ui: {
    inputTitle: "Token usage",
    inputDescription:
      "Enter four token buckets and estimate cost from the versioned offline catalog.",
    model: "Model",
    compareAll: "Compare all GPT-5.6 models",
    uncachedInput: "Uncached input tokens",
    cachedInput: "Cached-read tokens",
    cacheWrite: "Cache-write tokens",
    output: "Output tokens",
    estimate: "Estimate cost",
    clear: "Clear",
    privacy:
      "The tool accepts counts, not prompts. Counts and reports stay only in page memory, with no history or workspace persistence.",
    cacheBoundary:
      "Cache-write rate equals the regular input rate × 1.25; cached reads use the catalog's separate rate.",
    longBoundary:
      "When the three input buckets total more than 272,000 tokens, all input rates are × 2 and output is × 1.5.",
    estimateBoundary:
      "This is a deterministic offline snapshot estimate, not a bill. It excludes service tiers, Batch, other modalities, taxes, and platform rounding.",
    resultTitle: "Cost estimates",
    resultDescription:
      "Amounts use fixed 8-decimal precision; rates are USD per million tokens.",
    empty: "Enter token counts and estimate.",
    totalInput: "Total input",
    totalTokens: "Total tokens",
    catalogAsOf: "Catalog as of",
    longContext: "Long-context rate",
    standardContext: "Standard rate",
    estimatedTotal: "Estimated total",
    rates: "Effective rates",
    costs: "Cost breakdown",
    copyJson: "Copy JSON",
    downloadJson: "Download JSON",
    copyCsv: "Copy CSV",
    downloadCsv: "Download CSV",
    downloaded: "Download started",
  },
  errors: {
    model: "Choose a model from the versioned catalog.",
    emptyInput: "Enter at least one token count.",
    invalidInput: "Token counts must be non-negative safe integers.",
    outputTokens: "Output tokens exceed the model limit.",
    totalTokens:
      "Input and output tokens together exceed the model context or safe-integer range.",
    fallback: "Could not estimate token cost from the current catalog.",
  },
};

export const tokenCostEstimatorCopyBundle: LocalizedCopy<TokenCostEstimatorCopyBundle> =
  {
    zh,
    en,
  };

export function tokenCostEstimatorCopyFor(
  locale: Locale,
): TokenCostEstimatorCopy {
  return localizedCopy(locale, tokenCostEstimatorCopyBundle).ui;
}

export function tokenCostEstimatorErrorCopyFor(
  locale: Locale,
): TokenCostEstimatorErrorCopy {
  return localizedCopy(locale, tokenCostEstimatorCopyBundle).errors;
}
