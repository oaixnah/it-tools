import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface BaseEncoderCopy {
  operation: string;
  encode: string;
  decode: string;
  includePadding: string;
  compatible: string;
  chooseFile: string;
  chooseInputFile: string;
  cancel: string;
  clear: string;
  input: string;
  binaryFileSelected: string;
  hexPreview: string;
  output: string;
  copy: string;
  download: string;
  fileReadError: string;
}

type BaseEncoderCopyBundle = {
  ui: BaseEncoderCopy;
};

const zh: BaseEncoderCopyBundle = {
  ui: {
    operation: "操作",
    encode: "编码",
    decode: "解码",
    includePadding: "包含填充",
    compatible: "兼容常见非规范输入",
    chooseFile: "选择文件",
    chooseInputFile: "选择输入文件",
    cancel: "取消",
    clear: "清空",
    input: "输入",
    binaryFileSelected: "已选择二进制文件",
    hexPreview: "Hex 预览",
    output: "输出",
    copy: "复制",
    download: "下载",
    fileReadError: "无法读取该文件",
  },
};

const en: BaseEncoderCopyBundle = {
  ui: {
    operation: "Operation",
    encode: "Encode",
    decode: "Decode",
    includePadding: "Include padding",
    compatible: "Accept common non-canonical input",
    chooseFile: "Choose file",
    chooseInputFile: "Choose input file",
    cancel: "Cancel",
    clear: "Clear",
    input: "Input",
    binaryFileSelected: "Binary file selected",
    hexPreview: "Hex preview",
    output: "Output",
    copy: "Copy",
    download: "Download",
    fileReadError: "Could not read the file",
  },
};

export const baseEncoderCopyBundle: LocalizedCopy<BaseEncoderCopyBundle> = {
  zh,
  en,
};

export function baseEncoderCopyFor(locale: Locale): BaseEncoderCopy {
  return localizedCopy(locale, baseEncoderCopyBundle).ui;
}
