import type {
  UnitCategory,
  UnitIdByCategory,
} from "@/lib/tools/unit-converter/types";
import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

type AnyUnitId = UnitIdByCategory[UnitCategory];

export interface UnitConverterCopy {
  category: string;
  fromUnit: string;
  toUnit: string;
  input: string;
  inputPlaceholder: string;
  convert: string;
  clear: string;
  swap: string;
  result: string;
  convertedValue: string;
  emptyResult: string;
  precisionNotice: string;
  copyValue: string;
  copyReport: string;
  downloadReport: string;
  downloaded: string;
  categories: Readonly<Record<UnitCategory, string>>;
}

export interface UnitConverterErrorCopy {
  emptyInput: string;
  limitExceeded: string;
  unsupportedCategory: string;
  invalidFromUnit: string;
  invalidToUnit: string;
  invalidInput: string;
}

export type UnitConverterUnitNames = Readonly<Record<AnyUnitId, string>>;

type UnitConverterCopyBundle = {
  ui: UnitConverterCopy;
  unitNames: UnitConverterUnitNames;
  errors: UnitConverterErrorCopy;
};

const zh: UnitConverterCopyBundle = {
  ui: {
    category: "单位类别",
    fromUnit: "源单位",
    toUnit: "目标单位",
    input: "输入值",
    inputPlaceholder: "例如 1.5 或 2e3",
    convert: "转换",
    clear: "清空",
    swap: "交换单位",
    result: "转换结果",
    convertedValue: "换算值",
    emptyResult: "输入十进制数值并点击转换后，将在这里显示换算结果。",
    precisionNotice:
      "本地使用精确换算系数，结果最多保留 {digits} 位有效数字；SI 与 IEC 容量前缀严格区分。",
    copyValue: "复制换算值",
    copyReport: "复制完整报告",
    downloadReport: "下载报告",
    downloaded: "已开始下载",
    categories: {
      length: "长度",
      area: "面积",
      mass: "质量",
      temperature: "温度",
      speed: "速度",
      pressure: "压力",
      energy: "能量",
      "data-capacity": "数据容量",
    },
  },
  unitNames: {
    millimeter: "毫米",
    centimeter: "厘米",
    meter: "米",
    kilometer: "千米",
    inch: "英寸",
    foot: "英尺",
    mile: "英里",
    "square-centimeter": "平方厘米",
    "square-meter": "平方米",
    "square-kilometer": "平方千米",
    hectare: "公顷",
    "square-foot": "平方英尺",
    acre: "英亩",
    "square-mile": "平方英里",
    milligram: "毫克",
    gram: "克",
    kilogram: "千克",
    "metric-tonne": "公吨",
    ounce: "盎司",
    pound: "磅",
    celsius: "摄氏度",
    fahrenheit: "华氏度",
    kelvin: "开尔文",
    rankine: "兰氏度",
    "meter-per-second": "米每秒",
    "kilometer-per-hour": "千米每小时",
    "mile-per-hour": "英里每小时",
    "foot-per-second": "英尺每秒",
    knot: "节",
    pascal: "帕斯卡",
    kilopascal: "千帕",
    megapascal: "兆帕",
    bar: "巴",
    "pound-per-square-inch": "磅力每平方英寸",
    "standard-atmosphere": "标准大气压",
    torr: "托",
    joule: "焦耳",
    kilojoule: "千焦",
    "watt-hour": "瓦时",
    "kilowatt-hour": "千瓦时",
    calorie: "卡",
    kilocalorie: "千卡",
    bit: "比特",
    byte: "字节",
    kilobit: "千比特",
    kilobyte: "千字节",
    megabit: "兆比特",
    megabyte: "兆字节",
    gigabit: "吉比特",
    gigabyte: "吉字节",
    kibibit: "千二进制比特",
    kibibyte: "千二进制字节",
    mebibit: "兆二进制比特",
    mebibyte: "兆二进制字节",
    gibibit: "吉二进制比特",
    gibibyte: "吉二进制字节",
  },
  errors: {
    emptyInput: "请输入十进制数值。",
    limitExceeded: "输入超出允许范围，最多 {maximum} 个字符。",
    unsupportedCategory: "所选单位类别不受支持。",
    invalidFromUnit: "源单位不属于当前类别。",
    invalidToUnit: "目标单位不属于当前类别。",
    invalidInput: "输入格式无效，请输入有限十进制数值。",
  },
};

const en: UnitConverterCopyBundle = {
  ui: {
    category: "Unit category",
    fromUnit: "From unit",
    toUnit: "To unit",
    input: "Input value",
    inputPlaceholder: "For example, 1.5 or 2e3",
    convert: "Convert",
    clear: "Clear",
    swap: "Swap units",
    result: "Conversion result",
    convertedValue: "Converted value",
    emptyResult: "Enter a decimal value and choose Convert to see the result.",
    precisionNotice:
      "Exact conversion factors are applied locally. Results use up to {digits} significant digits, and SI and IEC data prefixes remain distinct.",
    copyValue: "Copy converted value",
    copyReport: "Copy full report",
    downloadReport: "Download report",
    downloaded: "Download started",
    categories: {
      length: "Length",
      area: "Area",
      mass: "Mass",
      temperature: "Temperature",
      speed: "Speed",
      pressure: "Pressure",
      energy: "Energy",
      "data-capacity": "Data capacity",
    },
  },
  unitNames: {
    millimeter: "Millimeter",
    centimeter: "Centimeter",
    meter: "Meter",
    kilometer: "Kilometer",
    inch: "Inch",
    foot: "Foot",
    mile: "Mile",
    "square-centimeter": "Square Centimeter",
    "square-meter": "Square Meter",
    "square-kilometer": "Square Kilometer",
    hectare: "Hectare",
    "square-foot": "Square Foot",
    acre: "Acre",
    "square-mile": "Square Mile",
    milligram: "Milligram",
    gram: "Gram",
    kilogram: "Kilogram",
    "metric-tonne": "Metric Tonne",
    ounce: "Ounce",
    pound: "Pound",
    celsius: "Celsius",
    fahrenheit: "Fahrenheit",
    kelvin: "Kelvin",
    rankine: "Rankine",
    "meter-per-second": "Meter Per Second",
    "kilometer-per-hour": "Kilometer Per Hour",
    "mile-per-hour": "Mile Per Hour",
    "foot-per-second": "Foot Per Second",
    knot: "Knot",
    pascal: "Pascal",
    kilopascal: "Kilopascal",
    megapascal: "Megapascal",
    bar: "Bar",
    "pound-per-square-inch": "Pound Per Square Inch",
    "standard-atmosphere": "Standard Atmosphere",
    torr: "Torr",
    joule: "Joule",
    kilojoule: "Kilojoule",
    "watt-hour": "Watt Hour",
    "kilowatt-hour": "Kilowatt Hour",
    calorie: "Calorie",
    kilocalorie: "Kilocalorie",
    bit: "Bit",
    byte: "Byte",
    kilobit: "Kilobit",
    kilobyte: "Kilobyte",
    megabit: "Megabit",
    megabyte: "Megabyte",
    gigabit: "Gigabit",
    gigabyte: "Gigabyte",
    kibibit: "Kibibit",
    kibibyte: "Kibibyte",
    mebibit: "Mebibit",
    mebibyte: "Mebibyte",
    gibibit: "Gibibit",
    gibibyte: "Gibibyte",
  },
  errors: {
    emptyInput: "Enter a decimal value.",
    limitExceeded:
      "Input is outside the allowed range and can contain up to {maximum} characters.",
    unsupportedCategory: "The selected unit category is not supported.",
    invalidFromUnit:
      "The source unit does not belong to the selected category.",
    invalidToUnit: "The target unit does not belong to the selected category.",
    invalidInput: "Invalid input; enter a finite decimal value.",
  },
};

export const unitConverterCopyBundle: LocalizedCopy<UnitConverterCopyBundle> = {
  zh,
  en,
};

export function unitConverterCopyFor(locale: Locale): UnitConverterCopy {
  return localizedCopy(locale, unitConverterCopyBundle).ui;
}

export function unitConverterErrorCopyFor(
  locale: Locale,
): UnitConverterErrorCopy {
  return localizedCopy(locale, unitConverterCopyBundle).errors;
}

export function unitConverterUnitNamesFor(
  locale: Locale,
): UnitConverterUnitNames {
  return localizedCopy(locale, unitConverterCopyBundle).unitNames;
}
