import type { MathCalculatorRequest } from "@/lib/tools/math-calculator/types";
import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

type CalculatorMode = MathCalculatorRequest["mode"];
type CalculatorOperation = MathCalculatorRequest["operation"];

export interface MathCalculatorCopy {
  mode: string;
  operation: string;
  calculate: string;
  clear: string;
  inputs: string;
  result: string;
  emptyResult: string;
  precisionNotice: string;
  copyResult: string;
  copyReport: string;
  downloadReport: string;
  downloaded: string;
  modes: Readonly<Record<CalculatorMode, string>>;
  operations: Readonly<Record<CalculatorOperation, string>>;
  labels: {
    percentage: string;
    value: string;
    part: string;
    whole: string;
    original: string;
    current: string;
    left: string;
    right: string;
    targetLeft: string;
    values: string;
    n: string;
    r: string;
    primaryResult: string;
    simplifiedRatio: string;
    count: string;
    sum: string;
    mean: string;
  };
  placeholders: {
    decimal: string;
    positive: string;
    integer: string;
    values: string;
  };
}

export interface MathCalculatorErrorCopy {
  emptyInput: string;
  averageLimit: string;
  combinatoricsLimit: string;
  inputOrResultLimit: string;
  divisorZero: string;
  invalidR: string;
  invalidRatio: string;
  invalidInput: string;
}

type MathCalculatorCopyBundle = {
  ui: MathCalculatorCopy;
  errors: MathCalculatorErrorCopy;
};

const zh: MathCalculatorCopyBundle = {
  ui: {
    mode: "计算类别",
    operation: "计算方式",
    calculate: "计算",
    clear: "清空",
    inputs: "输入",
    result: "计算结果",
    emptyResult: "填写数值并点击计算后，将在这里显示结果。",
    precisionNotice:
      "有限数值在本地使用 IEEE-754 计算并最多显示 {digits} 位有效数字；排列组合使用精确整数，n 最大为 {maximum}。",
    copyResult: "复制结果",
    copyReport: "复制完整报告",
    downloadReport: "下载报告",
    downloaded: "已开始下载",
    modes: {
      percentage: "百分比",
      ratio: "比例",
      average: "平均数",
      combinatorics: "排列组合",
    },
    operations: {
      "percentage-of": "求某数的百分比",
      "what-percentage": "求占比",
      "percentage-change": "求变化率",
      simplify: "化简比例",
      solve: "按比例求未知数",
      "arithmetic-mean": "算术平均数",
      factorial: "阶乘",
      permutation: "排列",
      combination: "组合",
    },
    labels: {
      percentage: "百分比",
      value: "数值",
      part: "部分",
      whole: "总体",
      original: "原始值",
      current: "当前值",
      left: "比例左项",
      right: "比例右项",
      targetLeft: "目标左项",
      values: "数值列表",
      n: "n",
      r: "r",
      primaryResult: "结果",
      simplifiedRatio: "最简比例",
      count: "数量",
      sum: "总和",
      mean: "平均数",
    },
    placeholders: {
      decimal: "例如 12.5 或 2e3",
      positive: "输入大于 0 的数值",
      integer: "输入非负整数",
      values: "使用空格、逗号或换行分隔，最多 {maximum} 项",
    },
  },
  errors: {
    emptyInput: "请填写所有必需的数值。",
    averageLimit: "平均数最多接受 {maximum} 项。",
    combinatoricsLimit: "排列组合参数不能超过 {maximum}。",
    inputOrResultLimit:
      "输入或结果超出允许范围；单个数值最多 {maximum} 个字符。",
    divisorZero: "除数不能为零。",
    invalidR: "r 必须是小于或等于 n 的非负整数。",
    invalidRatio: "比例项必须是大于零的有效数值。",
    invalidInput: "输入格式无效，请检查数值与所选计算方式。",
  },
};

const en: MathCalculatorCopyBundle = {
  ui: {
    mode: "Calculation category",
    operation: "Operation",
    calculate: "Calculate",
    clear: "Clear",
    inputs: "Inputs",
    result: "Calculation result",
    emptyResult: "Enter values and choose Calculate to see the result.",
    precisionNotice:
      "Finite values use local IEEE-754 arithmetic and up to {digits} significant digits. Combinatorics use exact integers with n up to {maximum}.",
    copyResult: "Copy result",
    copyReport: "Copy full report",
    downloadReport: "Download report",
    downloaded: "Download started",
    modes: {
      percentage: "Percentage",
      ratio: "Ratio",
      average: "Average",
      combinatorics: "Combinatorics",
    },
    operations: {
      "percentage-of": "Percentage of a value",
      "what-percentage": "What percentage",
      "percentage-change": "Percentage change",
      simplify: "Simplify ratio",
      solve: "Solve proportion",
      "arithmetic-mean": "Arithmetic mean",
      factorial: "Factorial",
      permutation: "Permutation",
      combination: "Combination",
    },
    labels: {
      percentage: "Percentage",
      value: "Value",
      part: "Part",
      whole: "Whole",
      original: "Original value",
      current: "Current value",
      left: "Left ratio term",
      right: "Right ratio term",
      targetLeft: "Target left term",
      values: "Value list",
      n: "n",
      r: "r",
      primaryResult: "Result",
      simplifiedRatio: "Simplified ratio",
      count: "Count",
      sum: "Sum",
      mean: "Mean",
    },
    placeholders: {
      decimal: "For example, 12.5 or 2e3",
      positive: "Enter a value greater than 0",
      integer: "Enter a non-negative integer",
      values:
        "Separate up to {maximum} values with spaces, commas, or new lines",
    },
  },
  errors: {
    emptyInput: "Fill in all required numeric values.",
    averageLimit: "The average accepts at most {maximum} values.",
    combinatoricsLimit: "Combinatorics parameters cannot exceed {maximum}.",
    inputOrResultLimit:
      "Input or result is outside the allowed range; each value can contain up to {maximum} characters.",
    divisorZero: "The divisor cannot be zero.",
    invalidR: "r must be a non-negative integer less than or equal to n.",
    invalidRatio: "Ratio terms must be valid numbers greater than zero.",
    invalidInput:
      "Invalid input; check the values and selected calculation operation.",
  },
};

export const mathCalculatorCopyBundle: LocalizedCopy<MathCalculatorCopyBundle> =
  {
    zh,
    en,
  };

export function mathCalculatorCopyFor(locale: Locale): MathCalculatorCopy {
  return localizedCopy(locale, mathCalculatorCopyBundle).ui;
}

export function mathCalculatorErrorCopyFor(
  locale: Locale,
): MathCalculatorErrorCopy {
  return localizedCopy(locale, mathCalculatorCopyBundle).errors;
}
