import type { DataFormat } from "@/lib/tools/data-format/types";
import type { FileBatchItemStatus } from "@/lib/tools/file-batch/types";
import type { Locale } from "../config";

export interface DataFormatterDictionary {
  name: string;
  description: string;
  localBadge: string;
  localDescription: string;
  input: string;
  output: string;
  inputPlaceholder: string;
  outputPlaceholder: string;
  format: string;
  minify: string;
  sortKeys: string;
  repair: string;
  escape: string;
  unescape: string;
  validate: string;
  example: string;
  convert: string;
  targetFormat: string;
  clear: string;
  copy: string;
  download: string;
  cancel: string;
  editHistory: string;
  undo: string;
  redo: string;
  importFile: string;
  dropFile: string;
  fileRequirements: string;
  oneFileOnly: string;
  unsupportedFile: string;
  fileTooLarge: string;
  invalidUtf8: string;
  fileReadError: string;
  overwriteFileTitle: string;
  overwriteFileDescription: string;
  replaceInput: string;
  processing: string;
  downloadSuccess: string;
  validationSuccess: string;
  emptyError: string;
  invalidError: string;
  unsupportedError: string;
  cancelled: string;
  characters: string;
  line: string;
  column: string;
}

export interface JsonExplorerDictionary {
  query: string;
  queryLabel: string;
  queryPlaceholder: string;
  textView: string;
  treeView: string;
  invalidQuery: string;
  root: string;
  expand: string;
  collapse: string;
  showMore: string;
  keys: string;
  items: string;
}

export interface DelimitedDataDictionary {
  name: string;
  description: string;
  localBadge: string;
  localDescription: string;
  input: string;
  table: string;
  output: string;
  inputPlaceholder: string;
  outputPlaceholder: string;
  preview: string;
  example: string;
  hasHeader: string;
  export: string;
  exportFormat: string;
  clear: string;
  cancel: string;
  processing: string;
  search: string;
  searchPlaceholder: string;
  deduplicate: string;
  reset: string;
  rows: string;
  page: string;
  previous: string;
  next: string;
  copy: string;
  download: string;
  downloadSuccess: string;
  emptyError: string;
  invalidError: string;
  unsupportedError: string;
  cancelled: string;
  noPreview: string;
  noRows: string;
  characters: string;
  line: string;
  column: string;
}

export interface DataDiffDictionary {
  name: string;
  description: string;
  localBadge: string;
  localDescription: string;
  compareMode: string;
  applyMode: string;
  modeLabel: string;
  compare: string;
  apply: string;
  cancel: string;
  processing: string;
  example: string;
  clear: string;
  swap: string;
  leftInput: string;
  rightInput: string;
  baseInput: string;
  patchInput: string;
  result: string;
  leftPlaceholder: string;
  rightPlaceholder: string;
  basePlaceholder: string;
  patchPlaceholder: string;
  outputPlaceholder: string;
  format: string;
  dataDiff: string;
  structureDiff: string;
  jsonPatch: string;
  differences: string;
  noDifferences: string;
  added: string;
  removed: string;
  changed: string;
  typeChanged: string;
  before: string;
  after: string;
  root: string;
  copy: string;
  download: string;
  downloadSuccess: string;
  emptyError: string;
  invalidError: string;
  invalidPatchError: string;
  unsupportedError: string;
  cancelled: string;
  editHistory: string;
  undo: string;
  redo: string;
  leftField: string;
  rightField: string;
  baseField: string;
  patchField: string;
  normalizationNotice: string;
  applyNotice: string;
  characters: string;
  line: string;
  column: string;
}

export interface FileBatchWorkbenchDictionary {
  chooseButton: string;
  replace: string;
  selected: string;
  concurrency: string;
  remove: string;
  cancel: string;
  clear: string;
  progress: string;
  summary: string;
  statuses: Record<FileBatchItemStatus, string>;
  copyManifest: string;
  downloadManifest: string;
}

export interface ToolsDictionary {
  formats: Record<DataFormat, string>;
  jsonFormatter: DataFormatterDictionary & JsonExplorerDictionary;
  yamlFormatter: DataFormatterDictionary;
  xmlFormatter: DataFormatterDictionary;
  tomlFormatter: DataFormatterDictionary;
  iniFormatter: DataFormatterDictionary;
  propertiesFormatter: DataFormatterDictionary;
  csvViewer: DelimitedDataDictionary;
  tsvViewer: DelimitedDataDictionary;
  dataDiff: DataDiffDictionary;
  fileBatchWorkbench: FileBatchWorkbenchDictionary;
}

const zhFormatterCommon = {
  localBadge: "本地处理",
  localDescription: "内容仅在此设备的浏览器中处理，不会发送至服务器。",
  input: "输入",
  output: "输出",
  outputPlaceholder: "处理结果将显示在这里",
  format: "格式化",
  minify: "压缩",
  sortKeys: "排序键",
  repair: "修复",
  escape: "转义",
  unescape: "反转义",
  validate: "校验",
  example: "示例",
  convert: "转换",
  targetFormat: "目标格式",
  clear: "清空",
  copy: "复制",
  download: "下载",
  cancel: "取消",
  editHistory: "编辑历史",
  undo: "撤销",
  redo: "重做",
  importFile: "选择文件",
  dropFile: "拖放文件到这里",
  fileRequirements: "严格 UTF-8 · 最大 5 MiB · 仅当前页面内存",
  oneFileOnly: "一次只能导入一个文件。",
  unsupportedFile: "文件扩展名或 MIME 类型与当前来源格式不匹配。",
  fileTooLarge: "文件不能超过 5 MiB。",
  invalidUtf8: "文件不是有效的 UTF-8 文本。",
  fileReadError: "无法读取该文件，请重试。",
  overwriteFileTitle: "替换当前输入？",
  overwriteFileDescription:
    "导入文件将替换当前输入，并清空现有输出。此操作可以通过当前页面的撤销功能恢复。",
  replaceInput: "替换输入",
  processing: "处理中…",
  downloadSuccess: "文件已下载",
  validationSuccess: "格式校验通过",
  emptyError: "请输入内容。",
  invalidError: "格式无效",
  unsupportedError: "目标格式无法表示该数据",
  cancelled: "处理已取消。",
  characters: "字符",
  line: "行",
  column: "列",
} satisfies Omit<
  DataFormatterDictionary,
  "name" | "description" | "inputPlaceholder"
>;

const enFormatterCommon = {
  localBadge: "Local processing",
  localDescription:
    "Content is processed only in this browser and is never sent to a server.",
  input: "Input",
  output: "Output",
  outputPlaceholder: "Your result will appear here",
  format: "Format",
  minify: "Minify",
  sortKeys: "Sort keys",
  repair: "Repair",
  escape: "Escape",
  unescape: "Unescape",
  validate: "Validate",
  example: "Example",
  convert: "Convert",
  targetFormat: "Target format",
  clear: "Clear",
  copy: "Copy",
  download: "Download",
  cancel: "Cancel",
  editHistory: "Edit history",
  undo: "Undo",
  redo: "Redo",
  importFile: "Choose file",
  dropFile: "Drop a file here",
  fileRequirements: "Strict UTF-8 · 5 MiB maximum · current page memory only",
  oneFileOnly: "Import one file at a time.",
  unsupportedFile:
    "The file extension or MIME type does not match the current source format.",
  fileTooLarge: "The file must not exceed 5 MiB.",
  invalidUtf8: "The file is not valid UTF-8 text.",
  fileReadError: "The file could not be read. Try again.",
  overwriteFileTitle: "Replace the current input?",
  overwriteFileDescription:
    "Importing the file replaces the current input and clears the existing output. You can restore the edit through this page's undo control.",
  replaceInput: "Replace input",
  processing: "Processing…",
  downloadSuccess: "File downloaded",
  validationSuccess: "The input is valid",
  emptyError: "Enter some content to continue.",
  invalidError: "Invalid format",
  unsupportedError: "The target format cannot represent this data",
  cancelled: "Processing cancelled.",
  characters: "characters",
  line: "line",
  column: "column",
} satisfies Omit<
  DataFormatterDictionary,
  "name" | "description" | "inputPlaceholder"
>;

const zhDelimitedCommon = {
  localBadge: "本地处理",
  localDescription: "内容仅在此设备的浏览器中处理，不会发送至服务器。",
  input: "输入",
  table: "表格",
  output: "输出",
  outputPlaceholder: "导出结果将显示在这里",
  preview: "预览",
  example: "示例",
  hasHeader: "首行为表头",
  export: "导出",
  exportFormat: "导出格式",
  clear: "清空",
  cancel: "取消",
  processing: "处理中…",
  search: "筛选",
  searchPlaceholder: "搜索所有单元格…",
  deduplicate: "整行去重",
  reset: "重置清洗",
  rows: "行",
  page: "页",
  previous: "上一页",
  next: "下一页",
  copy: "复制",
  download: "下载",
  downloadSuccess: "文件已下载",
  emptyError: "请输入内容。",
  invalidError: "表格数据无效",
  unsupportedError: "无法导出该数据",
  cancelled: "处理已取消。",
  noPreview: "输入数据后点击“预览”查看表格。",
  noRows: "当前筛选条件下没有数据。",
  characters: "字符",
  line: "行",
  column: "列",
} satisfies Omit<
  DelimitedDataDictionary,
  "name" | "description" | "inputPlaceholder"
>;

const enDelimitedCommon = {
  localBadge: "Local processing",
  localDescription:
    "Content is processed only in this browser and is never sent to a server.",
  input: "Input",
  table: "Table",
  output: "Output",
  outputPlaceholder: "Your exported result will appear here",
  preview: "Preview",
  example: "Example",
  hasHeader: "First row is header",
  export: "Export",
  exportFormat: "Export format",
  clear: "Clear",
  cancel: "Cancel",
  processing: "Processing…",
  search: "Filter",
  searchPlaceholder: "Search all cells…",
  deduplicate: "Remove duplicate rows",
  reset: "Reset cleanup",
  rows: "rows",
  page: "page",
  previous: "Previous",
  next: "Next",
  copy: "Copy",
  download: "Download",
  downloadSuccess: "File downloaded",
  emptyError: "Enter some content to continue.",
  invalidError: "Invalid table data",
  unsupportedError: "This data cannot be exported",
  cancelled: "Processing cancelled.",
  noPreview: "Enter data and select Preview to view the table.",
  noRows: "No rows match the current cleanup options.",
  characters: "characters",
  line: "line",
  column: "column",
} satisfies Omit<
  DelimitedDataDictionary,
  "name" | "description" | "inputPlaceholder"
>;

const zh: ToolsDictionary = {
  formats: {
    json: "JSON",
    yaml: "YAML",
    xml: "XML",
    toml: "TOML",
    ini: "INI",
    properties: "Properties",
    csv: "CSV",
    tsv: "TSV",
  },
  jsonFormatter: {
    ...zhFormatterCommon,
    name: "JSON 格式化",
    description:
      "格式化、压缩、校验、修复、排序、树形查看并使用 JSONPath 查询 JSON。",
    inputPlaceholder: "粘贴或输入 JSON…",
    query: "查询",
    queryLabel: "JSONPath 表达式",
    queryPlaceholder: "例如 $.items[*].name",
    textView: "文本",
    treeView: "树形",
    invalidQuery: "JSONPath 查询无效",
    root: "根节点",
    expand: "展开",
    collapse: "折叠",
    showMore: "显示更多",
    keys: "个键",
    items: "项",
  },
  yamlFormatter: {
    ...zhFormatterCommon,
    name: "YAML 格式化",
    description: "格式化、校验 YAML 1.2 数据，并与其他结构化数据格式互转。",
    inputPlaceholder: "粘贴或输入 YAML…",
  },
  xmlFormatter: {
    ...zhFormatterCommon,
    name: "XML 格式化",
    description: "格式化、校验 XML 数据，并通过明确映射与其他格式互转。",
    inputPlaceholder: "粘贴或输入 XML…",
  },
  tomlFormatter: {
    ...zhFormatterCommon,
    name: "TOML 格式化",
    description: "格式化、校验 TOML 数据，并与其他结构化数据格式互转。",
    inputPlaceholder: "粘贴或输入 TOML…",
  },
  iniFormatter: {
    ...zhFormatterCommon,
    name: "INI 格式化",
    description: "格式化、校验 INI 配置，并与其他结构化数据格式互转。",
    inputPlaceholder: "粘贴或输入 INI…",
  },
  propertiesFormatter: {
    ...zhFormatterCommon,
    name: "Properties 格式化",
    description:
      "格式化、校验 Java Properties 配置，并与其他结构化数据格式互转。",
    inputPlaceholder: "粘贴或输入 Properties…",
  },
  csvViewer: {
    ...zhDelimitedCommon,
    name: "CSV 查看与转换",
    description: "预览、筛选、排序、去重 CSV，并导出为常用表格格式。",
    inputPlaceholder: "粘贴或输入 CSV…",
  },
  tsvViewer: {
    ...zhDelimitedCommon,
    name: "TSV 查看与转换",
    description: "预览、筛选、排序、去重 TSV，并导出为常用表格格式。",
    inputPlaceholder: "粘贴或输入 TSV…",
  },
  dataDiff: {
    name: "数据 Diff 与 Patch",
    description: "比较结构化数据的值与结构，并生成或应用 RFC 6902 JSON Patch。",
    localBadge: "本地处理",
    localDescription: "内容仅在此设备的浏览器中处理，不会发送至服务器。",
    compareMode: "比较",
    applyMode: "应用 Patch",
    modeLabel: "模式",
    compare: "比较数据",
    apply: "应用 Patch",
    cancel: "取消",
    processing: "处理中…",
    example: "示例",
    clear: "清空",
    swap: "交换左右输入",
    leftInput: "左侧输入",
    rightInput: "右侧输入",
    baseInput: "基础文档",
    patchInput: "JSON Patch",
    result: "结果",
    leftPlaceholder: "粘贴或输入原始结构化数据…",
    rightPlaceholder: "粘贴或输入目标结构化数据…",
    basePlaceholder: "粘贴或输入要应用 Patch 的数据…",
    patchPlaceholder: "粘贴 RFC 6902 JSON Patch 数组…",
    outputPlaceholder: "应用结果将显示在这里",
    format: "格式",
    dataDiff: "数据差异",
    structureDiff: "结构差异",
    jsonPatch: "JSON Patch",
    differences: "项差异",
    noDifferences: "没有差异",
    added: "新增",
    removed: "删除",
    changed: "变更",
    typeChanged: "类型变更",
    before: "之前",
    after: "之后",
    root: "根节点",
    copy: "复制",
    download: "下载",
    downloadSuccess: "文件已下载",
    emptyError: "请输入内容。",
    invalidError: "输入格式无效",
    invalidPatchError: "JSON Patch 无效",
    unsupportedError: "基础格式无法表示 Patch 结果",
    cancelled: "处理已取消。",
    editHistory: "编辑历史",
    undo: "撤销",
    redo: "重做",
    leftField: "左侧输入",
    rightField: "右侧输入",
    baseField: "基础文档",
    patchField: "JSON Patch",
    normalizationNotice:
      "比较基于解析后的数据语义；空白、注释和键顺序不会参与比较。INI 与 Properties 值按字符串处理，XML 使用明确的属性与文本映射。",
    applyNotice: "结果会重新序列化为基础文档格式，原始注释和排版可能丢失。",
    characters: "字符",
    line: "行",
    column: "列",
  },
  fileBatchWorkbench: {
    chooseButton: "选择 2–100 个文件",
    replace: "重新选择文件",
    selected: "{count} 个文件 · {bytes} 字节",
    concurrency: "并发 {count}",
    remove: "移除 {name}",
    cancel: "取消全部",
    clear: "清空批次",
    progress: "批量进度",
    summary: "成功 {succeeded} · 失败 {failed} · 已取消 {cancelled}",
    statuses: {
      queued: "等待",
      running: "处理中",
      succeeded: "成功",
      failed: "失败",
      cancelled: "已取消",
    },
    copyManifest: "复制清单",
    downloadManifest: "下载清单",
  },
};

const en: ToolsDictionary = {
  formats: {
    json: "JSON",
    yaml: "YAML",
    xml: "XML",
    toml: "TOML",
    ini: "INI",
    properties: "Properties",
    csv: "CSV",
    tsv: "TSV",
  },
  jsonFormatter: {
    ...enFormatterCommon,
    name: "JSON Formatter",
    description:
      "Format, validate, repair, sort, explore, and query JSON with JSONPath.",
    inputPlaceholder: "Paste or type JSON…",
    query: "Query",
    queryLabel: "JSONPath expression",
    queryPlaceholder: "For example, $.items[*].name",
    textView: "Text",
    treeView: "Tree",
    invalidQuery: "Invalid JSONPath query",
    root: "Root",
    expand: "Expand",
    collapse: "Collapse",
    showMore: "Show more",
    keys: "keys",
    items: "items",
  },
  yamlFormatter: {
    ...enFormatterCommon,
    name: "YAML Formatter",
    description:
      "Format and validate YAML 1.2, or convert it to other structured data formats.",
    inputPlaceholder: "Paste or type YAML…",
  },
  xmlFormatter: {
    ...enFormatterCommon,
    name: "XML Formatter",
    description:
      "Format and validate XML, or convert it to other formats with explicit mappings.",
    inputPlaceholder: "Paste or type XML…",
  },
  tomlFormatter: {
    ...enFormatterCommon,
    name: "TOML Formatter",
    description: "Format and validate TOML, or convert it to other formats.",
    inputPlaceholder: "Paste or type TOML…",
  },
  iniFormatter: {
    ...enFormatterCommon,
    name: "INI Formatter",
    description:
      "Format and validate INI configuration, or convert it to other structured data formats.",
    inputPlaceholder: "Paste or type INI…",
  },
  propertiesFormatter: {
    ...enFormatterCommon,
    name: "Properties Formatter",
    description:
      "Format and validate Java Properties, or convert it to other structured data formats.",
    inputPlaceholder: "Paste or type Properties…",
  },
  csvViewer: {
    ...enDelimitedCommon,
    name: "CSV Viewer & Converter",
    description:
      "Preview, filter, sort, deduplicate, and export CSV table data.",
    inputPlaceholder: "Paste or type CSV…",
  },
  tsvViewer: {
    ...enDelimitedCommon,
    name: "TSV Viewer & Converter",
    description:
      "Preview, filter, sort, deduplicate, and export TSV table data.",
    inputPlaceholder: "Paste or type TSV…",
  },
  dataDiff: {
    name: "Data Diff & Patch",
    description:
      "Compare structured data values and shapes, then generate or apply RFC 6902 JSON Patch.",
    localBadge: "Local processing",
    localDescription:
      "Content is processed only in this browser and is never sent to a server.",
    compareMode: "Compare",
    applyMode: "Apply patch",
    modeLabel: "mode",
    compare: "Compare data",
    apply: "Apply patch",
    cancel: "Cancel",
    processing: "Processing…",
    example: "Example",
    clear: "Clear",
    swap: "Swap left and right inputs",
    leftInput: "Left input",
    rightInput: "Right input",
    baseInput: "Base document",
    patchInput: "JSON Patch",
    result: "Result",
    leftPlaceholder: "Paste or type the original structured data…",
    rightPlaceholder: "Paste or type the target structured data…",
    basePlaceholder: "Paste or type data to patch…",
    patchPlaceholder: "Paste an RFC 6902 JSON Patch array…",
    outputPlaceholder: "Your patched result will appear here",
    format: "Format",
    dataDiff: "Data diff",
    structureDiff: "Structure diff",
    jsonPatch: "JSON Patch",
    differences: "differences",
    noDifferences: "No differences",
    added: "Added",
    removed: "Removed",
    changed: "Changed",
    typeChanged: "Type changed",
    before: "Before",
    after: "After",
    root: "Root",
    copy: "Copy",
    download: "Download",
    downloadSuccess: "File downloaded",
    emptyError: "Enter some content to continue.",
    invalidError: "Invalid input format",
    invalidPatchError: "Invalid JSON Patch",
    unsupportedError: "The base format cannot represent the patched result",
    cancelled: "Processing cancelled.",
    editHistory: "Edit history",
    undo: "Undo",
    redo: "Redo",
    leftField: "Left input",
    rightField: "Right input",
    baseField: "Base document",
    patchField: "JSON Patch",
    normalizationNotice:
      "Comparison uses parsed data semantics; whitespace, comments, and object key order are ignored. INI and Properties values stay strings, and XML uses explicit attribute and text mappings.",
    applyNotice:
      "The result is serialized back to the base format, so original comments and formatting may be lost.",
    characters: "characters",
    line: "line",
    column: "column",
  },
  fileBatchWorkbench: {
    chooseButton: "Choose 2–100 files",
    replace: "Replace files",
    selected: "{count} files · {bytes} bytes",
    concurrency: "{count} concurrent",
    remove: "Remove {name}",
    cancel: "Cancel all",
    clear: "Clear batch",
    progress: "Batch progress",
    summary: "{succeeded} succeeded · {failed} failed · {cancelled} cancelled",
    statuses: {
      queued: "Queued",
      running: "Running",
      succeeded: "Succeeded",
      failed: "Failed",
      cancelled: "Cancelled",
    },
    copyManifest: "Copy manifest",
    downloadManifest: "Download manifest",
  },
};

export const toolsDictionaries: Record<Locale, ToolsDictionary> = {
  zh,
  en,
};
