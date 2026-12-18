import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface PunycodeConverterCopy {
  operation: string;
  encode: string;
  decode: string;
  chooseFile: string;
  chooseInputFile: string;
  cancel: string;
  clear: string;
  sourceLabel: string;
  notice: string;
  output: string;
  copy: string;
  download: string;
  labelMapping: string;
  input: string;
  bytes: string;
  yes: string;
  no: string;
  labelCount: string;
}

type PunycodeConverterCopyBundle = {
  ui: PunycodeConverterCopy;
};

const zh: PunycodeConverterCopyBundle = {
  ui: {
    operation: "操作",
    encode: "编码",
    decode: "解码",
    chooseFile: "选择文件",
    chooseInputFile: "选择输入文件",
    cancel: "取消",
    clear: "清空",
    sourceLabel: "域名或标签",
    notice:
      "此工具检查 Punycode 与 DNS 基础结构，但不判断域名可注册性、同形异义风险或完整 UTS #46 策略。",
    output: "输出",
    copy: "复制",
    download: "下载",
    labelMapping: "标签映射",
    input: "输入",
    bytes: "字节",
    yes: "是",
    no: "否",
    labelCount: "{count} 个标签",
  },
};

const en: PunycodeConverterCopyBundle = {
  ui: {
    operation: "Operation",
    encode: "Encode",
    decode: "Decode",
    chooseFile: "Choose file",
    chooseInputFile: "Choose input file",
    cancel: "Cancel",
    clear: "Clear",
    sourceLabel: "Domain or label",
    notice:
      "This tool checks Punycode and basic DNS structure, not registrability, confusables, or the full UTS #46 policy.",
    output: "Output",
    copy: "Copy",
    download: "Download",
    labelMapping: "Label mapping",
    input: "Input",
    bytes: "Bytes",
    yes: "Yes",
    no: "No",
    labelCount: "{count} labels",
  },
};

export const punycodeConverterCopyBundle: LocalizedCopy<PunycodeConverterCopyBundle> =
  {
    zh,
    en,
  };

export function punycodeConverterCopyFor(
  locale: Locale,
): PunycodeConverterCopy {
  return localizedCopy(locale, punycodeConverterCopyBundle).ui;
}
