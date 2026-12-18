import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface UrlEncoderCopy {
  urlEncodeDecode: string;
  queryString: string;
  operation: string;
  encode: string;
  decode: string;
  scope: string;
  urlComponent: string;
  fullUri: string;
  preserveMalformedPercentSigns: string;
  upload: string;
  uploadTextFile: string;
  parse: string;
  build: string;
  includeQuestionPrefix: string;
  cancel: string;
  clear: string;
  urlOrQueryString: string;
  input: string;
  queryParameters: string;
  keyLabel: string;
  valueLabel: string;
  removeParameter: string;
  addParameter: string;
  output: string;
  copy: string;
  download: string;
}

type UrlEncoderCopyBundle = {
  ui: UrlEncoderCopy;
};

const zh: UrlEncoderCopyBundle = {
  ui: {
    urlEncodeDecode: "URL 编解码",
    queryString: "查询字符串",
    operation: "操作",
    encode: "编码",
    decode: "解码",
    scope: "范围",
    urlComponent: "URL 组件",
    fullUri: "完整 URI",
    preserveMalformedPercentSigns: "保留非法百分号",
    upload: "上传",
    uploadTextFile: "上传文本文件",
    parse: "解析",
    build: "构建",
    includeQuestionPrefix: "包含 ? 前缀",
    cancel: "取消",
    clear: "清空",
    urlOrQueryString: "URL 或查询字符串",
    input: "输入",
    queryParameters: "查询参数",
    keyLabel: "键 {index}",
    valueLabel: "值 {index}",
    removeParameter: "删除参数",
    addParameter: "添加参数",
    output: "输出",
    copy: "复制",
    download: "下载",
  },
};

const en: UrlEncoderCopyBundle = {
  ui: {
    urlEncodeDecode: "URL encode/decode",
    queryString: "Query string",
    operation: "Operation",
    encode: "Encode",
    decode: "Decode",
    scope: "Scope",
    urlComponent: "URL component",
    fullUri: "Full URI",
    preserveMalformedPercentSigns: "Preserve malformed percent signs",
    upload: "Upload",
    uploadTextFile: "Upload text file",
    parse: "Parse",
    build: "Build",
    includeQuestionPrefix: "Include ? prefix",
    cancel: "Cancel",
    clear: "Clear",
    urlOrQueryString: "URL or query string",
    input: "Input",
    queryParameters: "Query parameters",
    keyLabel: "Key {index}",
    valueLabel: "Value {index}",
    removeParameter: "Remove parameter",
    addParameter: "Add parameter",
    output: "Output",
    copy: "Copy",
    download: "Download",
  },
};

export const urlEncoderCopyBundle: LocalizedCopy<UrlEncoderCopyBundle> = {
  zh,
  en,
};

export function urlEncoderCopyFor(locale: Locale): UrlEncoderCopy {
  return localizedCopy(locale, urlEncoderCopyBundle).ui;
}
