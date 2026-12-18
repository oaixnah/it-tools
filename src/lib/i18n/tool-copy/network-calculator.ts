import type {
  BandwidthUnitId,
  DataSizeUnitId,
  DurationUnitId,
  NetworkCalculatorRequest,
} from "@/lib/tools/network-calculator/types";
import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

type NetworkMode = NetworkCalculatorRequest["mode"];
type NetworkUnitId = DataSizeUnitId | BandwidthUnitId | DurationUnitId;

export interface NetworkCalculatorCopy {
  mode: string;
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
  modes: Readonly<Record<NetworkMode, string>>;
  labels: {
    dataSize: string;
    bandwidth: string;
    duration: string;
    availabilityPercentage: string;
    period: string;
    dataSizeUnit: string;
    bandwidthUnit: string;
    durationUnit: string;
    periodUnit: string;
    requiredBandwidth: string;
    downloadDuration: string;
    storageCapacity: string;
    requiredUptime: string;
    allowedDowntime: string;
  };
  placeholders: {
    nonnegative: string;
    positive: string;
    percentage: string;
  };
}

export interface NetworkCalculatorErrorCopy {
  emptyInput: string;
  limitExceeded: string;
  invalidAvailabilityPercentage: string;
  invalidDivisor: string;
  unsupportedValue: string;
  invalidInput: string;
}

export type NetworkCalculatorUnitNames = Readonly<
  Record<NetworkUnitId, string>
>;

type NetworkCalculatorCopyBundle = {
  ui: NetworkCalculatorCopy;
  unitNames: NetworkCalculatorUnitNames;
  errors: NetworkCalculatorErrorCopy;
};

const zh: NetworkCalculatorCopyBundle = {
  ui: {
    mode: "计算类别",
    calculate: "计算",
    clear: "清空",
    inputs: "输入",
    result: "计算结果",
    emptyResult: "填写数值并点击计算后，将在这里显示结果。",
    precisionNotice:
      "计算完全在本地进行，使用精确 SI/IEC 换算并最多显示 {digits} 位有效数字；结果不包含协议开销或链路利用率修正。",
    copyResult: "复制结果",
    copyReport: "复制完整报告",
    downloadReport: "下载报告",
    downloaded: "已开始下载",
    modes: {
      bandwidth: "所需带宽",
      "download-time": "下载时间",
      storage: "存储容量",
      sla: "SLA 可用性",
    },
    labels: {
      dataSize: "数据量",
      bandwidth: "带宽",
      duration: "持续时间",
      availabilityPercentage: "可用率",
      period: "统计周期",
      dataSizeUnit: "容量单位",
      bandwidthUnit: "带宽单位",
      durationUnit: "时间单位",
      periodUnit: "周期单位",
      requiredBandwidth: "所需带宽",
      downloadDuration: "下载时间",
      storageCapacity: "存储容量",
      requiredUptime: "要求正常运行时间",
      allowedDowntime: "允许停机时间",
    },
    placeholders: {
      nonnegative: "例如 1.5 或 2e3",
      positive: "输入大于 0 的数值",
      percentage: "输入 0 到 100",
    },
  },
  unitNames: {
    bit: "比特",
    byte: "字节",
    kilobyte: "千字节",
    megabyte: "兆字节",
    gigabyte: "吉字节",
    terabyte: "太字节",
    kibibyte: "千二进制字节",
    mebibyte: "兆二进制字节",
    gibibyte: "吉二进制字节",
    tebibyte: "太二进制字节",
    "bit-per-second": "比特每秒",
    "kilobit-per-second": "千比特每秒",
    "megabit-per-second": "兆比特每秒",
    "gigabit-per-second": "吉比特每秒",
    "terabit-per-second": "太比特每秒",
    millisecond: "毫秒",
    second: "秒",
    minute: "分钟",
    hour: "小时",
    day: "天",
    week: "周",
  },
  errors: {
    emptyInput: "请填写所有必需的数值。",
    limitExceeded: "输入超出允许范围，单个数值最多 {maximum} 个字符。",
    invalidAvailabilityPercentage: "可用率必须是 0 到 100 之间的数值。",
    invalidDivisor: "作为除数的时间或带宽必须大于零，其他输入不能为负数。",
    unsupportedValue: "所选单位或计算类别不受支持。",
    invalidInput: "输入格式无效，数值不能为负数。",
  },
};

const en: NetworkCalculatorCopyBundle = {
  ui: {
    mode: "Calculation category",
    calculate: "Calculate",
    clear: "Clear",
    inputs: "Inputs",
    result: "Calculation result",
    emptyResult: "Enter values and choose Calculate to see the result.",
    precisionNotice:
      "Calculations stay local, use exact SI/IEC conversions, and display up to {digits} significant digits. Results do not adjust for protocol overhead or link utilization.",
    copyResult: "Copy result",
    copyReport: "Copy full report",
    downloadReport: "Download report",
    downloaded: "Download started",
    modes: {
      bandwidth: "Required bandwidth",
      "download-time": "Download time",
      storage: "Storage capacity",
      sla: "SLA availability",
    },
    labels: {
      dataSize: "Data size",
      bandwidth: "Bandwidth",
      duration: "Duration",
      availabilityPercentage: "Availability percentage",
      period: "Period",
      dataSizeUnit: "Data-size unit",
      bandwidthUnit: "Bandwidth unit",
      durationUnit: "Duration unit",
      periodUnit: "Period unit",
      requiredBandwidth: "Required bandwidth",
      downloadDuration: "Download duration",
      storageCapacity: "Storage capacity",
      requiredUptime: "Required uptime",
      allowedDowntime: "Allowed downtime",
    },
    placeholders: {
      nonnegative: "For example, 1.5 or 2e3",
      positive: "Enter a value greater than 0",
      percentage: "Enter a value from 0 to 100",
    },
  },
  unitNames: {
    bit: "Bit",
    byte: "Byte",
    kilobyte: "Kilobyte",
    megabyte: "Megabyte",
    gigabyte: "Gigabyte",
    terabyte: "Terabyte",
    kibibyte: "Kibibyte",
    mebibyte: "Mebibyte",
    gibibyte: "Gibibyte",
    tebibyte: "Tebibyte",
    "bit-per-second": "Bit Per Second",
    "kilobit-per-second": "Kilobit Per Second",
    "megabit-per-second": "Megabit Per Second",
    "gigabit-per-second": "Gigabit Per Second",
    "terabit-per-second": "Terabit Per Second",
    millisecond: "Millisecond",
    second: "Second",
    minute: "Minute",
    hour: "Hour",
    day: "Day",
    week: "Week",
  },
  errors: {
    emptyInput: "Fill in all required numeric values.",
    limitExceeded:
      "Input is outside the allowed range; each value can contain up to {maximum} characters.",
    invalidAvailabilityPercentage:
      "Availability percentage must be a number from 0 to 100.",
    invalidDivisor:
      "Time or bandwidth used as a divisor must be greater than zero, and other inputs cannot be negative.",
    unsupportedValue:
      "The selected unit or calculation category is not supported.",
    invalidInput: "Invalid input; numeric values cannot be negative.",
  },
};

export const networkCalculatorCopyBundle: LocalizedCopy<NetworkCalculatorCopyBundle> =
  {
    zh,
    en,
  };

export function networkCalculatorCopyFor(
  locale: Locale,
): NetworkCalculatorCopy {
  return localizedCopy(locale, networkCalculatorCopyBundle).ui;
}

export function networkCalculatorErrorCopyFor(
  locale: Locale,
): NetworkCalculatorErrorCopy {
  return localizedCopy(locale, networkCalculatorCopyBundle).errors;
}

export function networkCalculatorUnitNamesFor(
  locale: Locale,
): NetworkCalculatorUnitNames {
  return localizedCopy(locale, networkCalculatorCopyBundle).unitNames;
}
