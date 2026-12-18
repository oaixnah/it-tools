import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface BinarySerializationCopy {
  fileReadError: string;
  schemaReadError: string;
  operation: string;
  binaryInput: string;
  file: string;
  lengthDelimitedMessage: string;
  lengthDelimited: string;
  encode: string;
  decode: string;
  inspect: string;
  cancel: string;
  clear: string;
  protobufSchema: string;
  chooseProtoFiles: string;
  chooseProtobufSchemaFiles: string;
  rootFile: string;
  rootSchemaFile: string;
  messageType: string;
  protobufMessageType: string;
  virtualPath: string;
  removeSchema: string;
  schemaSource: string;
  protobufImportNotice: string;
  extendedJsonInput: string;
  binaryFile: string;
  encodedInput: string;
  chooseBinaryFile: string;
  chooseBinaryInputFile: string;
  chooseLocalBinaryFile: string;
  output: string;
  report: string;
  copyOutput: string;
  downloadOutput: string;
  serializationOutput: string;
  runPlaceholder: string;
}

type BinarySerializationCopyBundle = {
  ui: BinarySerializationCopy;
};

const zh: BinarySerializationCopyBundle = {
  ui: {
    fileReadError: "无法读取该文件",
    schemaReadError: "无法读取 Protobuf schema",
    operation: "操作",
    binaryInput: "二进制输入",
    file: "文件",
    lengthDelimitedMessage: "长度前缀消息",
    lengthDelimited: "长度前缀",
    encode: "编码",
    decode: "解码",
    inspect: "检查",
    cancel: "取消",
    clear: "清空",
    protobufSchema: "Protobuf Schema",
    chooseProtoFiles: "选择 .proto 文件",
    chooseProtobufSchemaFiles: "选择 Protobuf schema 文件",
    rootFile: "主文件",
    rootSchemaFile: "主 Schema 文件",
    messageType: "消息类型",
    protobufMessageType: "Protobuf 消息类型",
    virtualPath: "虚拟路径 {index}",
    removeSchema: "移除 Schema",
    schemaSource: "Schema 内容 {index}",
    protobufImportNotice:
      "import 仅从上方虚拟路径或内置 google/protobuf 类型解析，不会访问网络。",
    extendedJsonInput: "扩展 JSON 输入",
    binaryFile: "二进制文件",
    encodedInput: "{encoding} 输入",
    chooseBinaryFile: "选择二进制文件",
    chooseBinaryInputFile: "选择二进制输入文件",
    chooseLocalBinaryFile: "请选择本地二进制文件",
    output: "输出",
    report: "报告",
    copyOutput: "复制输出",
    downloadOutput: "下载输出",
    serializationOutput: "序列化输出",
    runPlaceholder: "运行后在此显示结果",
  },
};

const en: BinarySerializationCopyBundle = {
  ui: {
    fileReadError: "Could not read the file",
    schemaReadError: "Could not read Protobuf schemas",
    operation: "Operation",
    binaryInput: "Binary input",
    file: "File",
    lengthDelimitedMessage: "Length-delimited message",
    lengthDelimited: "Length-delimited",
    encode: "Encode",
    decode: "Decode",
    inspect: "Inspect",
    cancel: "Cancel",
    clear: "Clear",
    protobufSchema: "Protobuf schema",
    chooseProtoFiles: "Choose .proto files",
    chooseProtobufSchemaFiles: "Choose Protobuf schema files",
    rootFile: "Root file",
    rootSchemaFile: "Root schema file",
    messageType: "Message type",
    protobufMessageType: "Protobuf message type",
    virtualPath: "Virtual path {index}",
    removeSchema: "Remove schema",
    schemaSource: "Schema source {index}",
    protobufImportNotice:
      "Imports resolve only from the virtual paths above or bundled google/protobuf types; no network access is used.",
    extendedJsonInput: "Extended JSON input",
    binaryFile: "Binary file",
    encodedInput: "{encoding} input",
    chooseBinaryFile: "Choose binary file",
    chooseBinaryInputFile: "Choose binary input file",
    chooseLocalBinaryFile: "Choose a local binary file",
    output: "Output",
    report: "Report",
    copyOutput: "Copy output",
    downloadOutput: "Download output",
    serializationOutput: "Serialization output",
    runPlaceholder: "Run the tool to see output",
  },
};

export const binarySerializationCopyBundle: LocalizedCopy<BinarySerializationCopyBundle> =
  {
    zh,
    en,
  };

export function binarySerializationCopyFor(
  locale: Locale,
): BinarySerializationCopy {
  return localizedCopy(locale, binarySerializationCopyBundle).ui;
}
