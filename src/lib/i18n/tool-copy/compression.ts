import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface CompressionCopy {
  fileReadError: string;
  saved: string;
  engineNotice: string;
  operation: string;
  compress: string;
  decompress: string;
  input: string;
  inputMode: string;
  text: string;
  file: string;
  quality: string;
  level: string;
  brotliQuality: string;
  compressionLevel: string;
  cancel: string;
  clear: string;
  utf8TextInput: string;
  encodedInput: string;
  fileInput: string;
  textToCompress: string;
  compressedInput: string;
  chooseFile: string;
  chooseInputFile: string;
  emptyStreamPlaceholder: string;
  chooseAnyLocalFile: string;
  output: string;
  copyOutput: string;
  downloadOutput: string;
  notUtf8Notice: string;
  compressedLarger: string;
  compressionOutput: string;
  runPlaceholder: string;
}

type CompressionCopyBundle = {
  ui: CompressionCopy;
};

const zh: CompressionCopyBundle = {
  ui: {
    fileReadError: "无法读取该文件",
    saved: "节省 {percent}%",
    engineNotice:
      "压缩引擎会在首次在线使用时下载，并保存在浏览器中供后续离线使用。",
    operation: "操作",
    compress: "压缩",
    decompress: "解压",
    input: "输入",
    inputMode: "输入模式",
    text: "文本",
    file: "文件",
    quality: "质量",
    level: "等级",
    brotliQuality: "Brotli 质量",
    compressionLevel: "压缩等级",
    cancel: "取消",
    clear: "清空",
    utf8TextInput: "UTF-8 文本输入",
    encodedInput: "{encoding} 输入",
    fileInput: "文件输入",
    textToCompress: "待压缩文本",
    compressedInput: "{encoding} 压缩数据",
    chooseFile: "选择文件",
    chooseInputFile: "选择输入文件",
    emptyStreamPlaceholder: "输入文本；空文本也是有效输入",
    chooseAnyLocalFile: "选择任意本地文件",
    output: "输出",
    copyOutput: "复制输出",
    downloadOutput: "下载输出",
    notUtf8Notice: "结果不是有效 UTF-8，已保留原始字节。",
    compressedLarger: "压缩结果大于原始输入。",
    compressionOutput: "压缩输出",
    runPlaceholder: "运行后在此显示结果",
  },
};

const en: CompressionCopyBundle = {
  ui: {
    fileReadError: "Could not read the file",
    saved: "Saved {percent}%",
    engineNotice:
      "The compression engine downloads on first online use and is then cached for offline use.",
    operation: "Operation",
    compress: "Compress",
    decompress: "Decompress",
    input: "Input",
    inputMode: "Input mode",
    text: "Text",
    file: "File",
    quality: "Quality",
    level: "Level",
    brotliQuality: "Brotli quality",
    compressionLevel: "Compression level",
    cancel: "Cancel",
    clear: "Clear",
    utf8TextInput: "UTF-8 text input",
    encodedInput: "{encoding} input",
    fileInput: "File input",
    textToCompress: "Text to compress",
    compressedInput: "{encoding} compressed input",
    chooseFile: "Choose file",
    chooseInputFile: "Choose input file",
    emptyStreamPlaceholder: "Enter text; an empty stream is also valid",
    chooseAnyLocalFile: "Choose any local file",
    output: "Output",
    copyOutput: "Copy output",
    downloadOutput: "Download output",
    notUtf8Notice: "The result is not valid UTF-8; raw bytes were preserved.",
    compressedLarger: "Compressed output is larger than the input.",
    compressionOutput: "Compression output",
    runPlaceholder: "Run the tool to see output",
  },
};

export const compressionCopyBundle: LocalizedCopy<CompressionCopyBundle> = {
  zh,
  en,
};

export function compressionCopyFor(locale: Locale): CompressionCopy {
  return localizedCopy(locale, compressionCopyBundle).ui;
}
