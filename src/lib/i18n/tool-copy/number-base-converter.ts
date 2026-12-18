import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface NumberBaseConverterCopy {
  mode: string;
  integer: string;
  twosComplement: string;
  bitwise: string;
  ieee754: string;
  inputRadix: string;
  outputRadices: string;
  outputRadicesPlaceholder: string;
  bitWidth: string;
  operation: string;
  direction: string;
  encode: string;
  decode: string;
  format: string;
  input: string;
  left: string;
  right: string;
  shiftAmount: string;
  integerPlaceholder: string;
  ieeeEncodePlaceholder: string;
  ieeeDecodePlaceholder: string;
  hexadecimalBitPattern: string;
  convert: string;
  clear: string;
  result: string;
  emptyResult: string;
  explicitNotice: string;
  copyValue: string;
  copyReport: string;
  downloadReport: string;
  downloaded: string;
  decimal: string;
  radixLabel: string;
  bitPattern: string;
  hexadecimal: string;
  unsignedDecimal: string;
  signedDecimal: string;
  value: string;
  classification: string;
  signBit: string;
  exponentBits: string;
  fractionBits: string;
  unbiasedExponent: string;
  and: string;
  or: string;
  xor: string;
  not: string;
  leftShift: string;
  logicalRightShift: string;
  arithmeticRightShift: string;
}

export interface NumberBaseConverterErrorCopy {
  fieldRight: string;
  fieldShiftAmount: string;
  fieldOutputRadices: string;
  fieldBits: string;
  fieldValue: string;
  fieldInput: string;
  emptyInput: string;
  limitInput: string;
  limitField: string;
  unsupportedField: string;
  invalidField: string;
}

type NumberBaseConverterCopyBundle = {
  ui: NumberBaseConverterCopy;
  errors: NumberBaseConverterErrorCopy;
};

const zh: NumberBaseConverterCopyBundle = {
  ui: {
    mode: "转换模式",
    integer: "整数进制",
    twosComplement: "二进制补码",
    bitwise: "位运算",
    ieee754: "IEEE-754",
    inputRadix: "输入基数",
    outputRadices: "输出基数",
    outputRadicesPlaceholder: "以逗号分隔，例如 2, 8, 10, 16",
    bitWidth: "位宽",
    operation: "运算",
    direction: "方向",
    encode: "十进制编码",
    decode: "位模式解码",
    format: "浮点格式",
    input: "输入值",
    left: "左操作数",
    right: "右操作数",
    shiftAmount: "移位量",
    integerPlaceholder: "例如 255",
    ieeeEncodePlaceholder: "例如 -0、1.5、Infinity 或 NaN",
    ieeeDecodePlaceholder: "十六进制位模式，例如 3FF0000000000000",
    hexadecimalBitPattern: "十六进制位模式",
    convert: "转换",
    clear: "清空",
    result: "转换结果",
    emptyResult: "输入数值并点击转换后，将在这里显示规范化结果。",
    explicitNotice:
      "整数基数必须显式指定，最多 {maximum} 位；固定位宽运算会按所选位宽截断。",
    copyValue: "复制",
    copyReport: "复制完整报告",
    downloadReport: "下载报告",
    downloaded: "已开始下载",
    decimal: "十进制",
    radixLabel: "{radix} 进制",
    bitPattern: "位模式",
    hexadecimal: "十六进制",
    unsignedDecimal: "无符号十进制",
    signedDecimal: "有符号十进制",
    value: "表示值",
    classification: "分类",
    signBit: "符号位",
    exponentBits: "指数位",
    fractionBits: "小数位",
    unbiasedExponent: "无偏指数",
    and: "AND",
    or: "OR",
    xor: "XOR",
    not: "NOT",
    leftShift: "左移",
    logicalRightShift: "逻辑右移",
    arithmeticRightShift: "算术右移",
  },
  errors: {
    fieldRight: "右操作数",
    fieldShiftAmount: "移位量",
    fieldOutputRadices: "输出基数",
    fieldBits: "十六进制位模式",
    fieldValue: "十进制浮点值",
    fieldInput: "输入值",
    emptyInput: "请输入{field}。",
    limitInput: "输入值超出所选范围，整数最多为 {maximum} 位。",
    limitField: "{field}超出允许范围。",
    unsupportedField: "{field}不受支持。",
    invalidField: "{field}格式无效，请检查当前模式、基数和位宽。",
  },
};

const en: NumberBaseConverterCopyBundle = {
  ui: {
    mode: "Conversion mode",
    integer: "Integer bases",
    twosComplement: "Two's complement",
    bitwise: "Bitwise",
    ieee754: "IEEE-754",
    inputRadix: "Input base",
    outputRadices: "Output bases",
    outputRadicesPlaceholder: "Comma separated, for example 2, 8, 10, 16",
    bitWidth: "Bit width",
    operation: "Operation",
    direction: "Direction",
    encode: "Encode decimal",
    decode: "Decode bit pattern",
    format: "Floating-point format",
    input: "Input value",
    left: "Left operand",
    right: "Right operand",
    shiftAmount: "Shift amount",
    integerPlaceholder: "For example, 255",
    ieeeEncodePlaceholder: "For example, -0, 1.5, Infinity, or NaN",
    ieeeDecodePlaceholder: "Hex bit pattern, for example 3FF0000000000000",
    hexadecimalBitPattern: "Hexadecimal bit pattern",
    convert: "Convert",
    clear: "Clear",
    result: "Conversion result",
    emptyResult: "Enter a value and choose Convert to see normalized results.",
    explicitNotice:
      "Integer bases are explicit and limited to {maximum} bits. Fixed-width operations truncate to the selected width.",
    copyValue: "Copy",
    copyReport: "Copy full report",
    downloadReport: "Download report",
    downloaded: "Download started",
    decimal: "Decimal",
    radixLabel: "Base {radix}",
    bitPattern: "Bit pattern",
    hexadecimal: "Hexadecimal",
    unsignedDecimal: "Unsigned decimal",
    signedDecimal: "Signed decimal",
    value: "Represented value",
    classification: "Classification",
    signBit: "Sign bit",
    exponentBits: "Exponent bits",
    fractionBits: "Fraction bits",
    unbiasedExponent: "Unbiased exponent",
    and: "AND",
    or: "OR",
    xor: "XOR",
    not: "NOT",
    leftShift: "Left shift",
    logicalRightShift: "Logical right shift",
    arithmeticRightShift: "Arithmetic right shift",
  },
  errors: {
    fieldRight: "right operand",
    fieldShiftAmount: "shift amount",
    fieldOutputRadices: "output bases",
    fieldBits: "hexadecimal bit pattern",
    fieldValue: "decimal floating-point value",
    fieldInput: "input value",
    emptyInput: "Enter {field}.",
    limitInput:
      "Input value is outside the selected range; integers are limited to {maximum} bits.",
    limitField: "{field} is outside the allowed range.",
    unsupportedField: "{field} is not supported.",
    invalidField:
      "Invalid {field} format; check the current mode, base, and bit width.",
  },
};

export const numberBaseConverterCopyBundle: LocalizedCopy<NumberBaseConverterCopyBundle> =
  {
    zh,
    en,
  };

export function numberBaseConverterCopyFor(
  locale: Locale,
): NumberBaseConverterCopy {
  return localizedCopy(locale, numberBaseConverterCopyBundle).ui;
}

export function numberBaseConverterErrorCopyFor(
  locale: Locale,
): NumberBaseConverterErrorCopy {
  return localizedCopy(locale, numberBaseConverterCopyBundle).errors;
}
