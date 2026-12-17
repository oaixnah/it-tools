import type { Locale } from "../config";

export interface WorkspacePanelDictionary {
  title: string;
  open: string;
  description: string;
  transferDescription: string;
  draft: string;
  draftOff: string;
  draftOn: string;
  enableDraft: string;
  disableDraft: string;
  deleteDraft: string;
  session: string;
  local: string;
  confirmTitle: string;
  confirmDescription: string;
  confirm: string;
  cancel: string;
  preset: string;
  presetName: string;
  savePreset: string;
  applyPreset: string;
  removePreset: string;
  noPreset: string;
  send: string;
  sendFile: string;
  continueTab: string;
  draftTab: string;
  presetTab: string;
  searchTarget: string;
  recommended: string;
  recent: string;
  allTargets: string;
  noTargets: string;
  noOutput: string;
  overwriteTitle: string;
  overwriteDescription: string;
  overwriteFileDescription: string;
  fileSummary: string;
  fileMemory: string;
  replace: string;
  discard: string;
  tooLarge: string;
  presetError: string;
  incompatible: string;
  close: string;
}

export interface HistoryDictionary {
  title: string;
  description: string;
  open: string;
  enable: string;
  enabled: string;
  disabled: string;
  session: string;
  local: string;
  empty: string;
  restore: string;
  remove: string;
  clear: string;
  tooLarge: string;
  enableConfirmTitle: string;
  enableConfirm: string;
  confirm: string;
  cancel: string;
  close: string;
  disableTitle: string;
  disableDescription: string;
  keep: string;
  clearAndDisable: string;
  restoreTitle: string;
  restoreDescription: string;
  incompatible: string;
}

export interface WorkspaceDictionary {
  workspace: WorkspacePanelDictionary;
  history: HistoryDictionary;
}

const zh: WorkspaceDictionary = {
  workspace: {
    title: "连续工作区",
    open: "打开连续工作区",
    description: "按工具保存草稿与安全预设，并将文本或文件结果发送到兼容工具。",
    transferDescription:
      "仅在当前应用内存中将结果发送到兼容工具；文件不会写入本地存储并在 10 分钟后失效。",
    draft: "自动草稿",
    draftOff: "默认关闭，不保存输入",
    draftOn: "已为此工具开启",
    enableDraft: "开启草稿",
    disableDraft: "关闭草稿",
    deleteDraft: "删除草稿",
    session: "仅当前会话",
    local: "此浏览器本地存储",
    confirmTitle: "确认保存本地草稿",
    confirmDescription:
      "该工具可能处理敏感内容。开启后会保存主文本输入；机密工具仅保留在当前会话。",
    confirm: "确认开启",
    cancel: "取消",
    preset: "安全预设",
    presetName: "预设名称",
    savePreset: "保存或更新当前配置",
    applyPreset: "应用预设",
    removePreset: "删除预设",
    noPreset: "此工具没有声明安全预设字段。",
    send: "发送文本结果",
    sendFile: "发送文件结果",
    continueTab: "继续使用",
    draftTab: "草稿",
    presetTab: "预设",
    searchTarget: "搜索兼容工具",
    recommended: "推荐",
    recent: "最近使用",
    allTargets: "全部兼容工具",
    noTargets: "没有找到兼容工具。",
    noOutput: "生成结果后即可发送。",
    overwriteTitle: "覆盖目标输入？",
    overwriteDescription: "目标工具已有内容。继续会替换其主文本输入。",
    overwriteFileDescription:
      "目标工具已选择文件。继续会在内存中替换该文件，不会上传或持久化。",
    fileSummary: "当前文件",
    fileMemory: "仅当前应用内存 · 10 分钟后失效",
    replace: "覆盖",
    discard: "放弃传递",
    tooLarge: "草稿超过 256 KiB，未保存。",
    presetError: "无法保存该预设；请检查名称或数量限制。",
    incompatible: "该工作区数据与当前工具不兼容。",
    close: "关闭",
  },
  history: {
    title: "执行历史",
    description: "仅保存你明确允许的成功操作，可在本地恢复。",
    open: "打开执行历史",
    enable: "开启此工具的历史",
    enabled: "历史已开启",
    disabled: "历史已关闭",
    session: "仅当前会话",
    local: "此浏览器本地存储",
    empty: "还没有可恢复的执行记录。",
    restore: "恢复",
    remove: "删除记录",
    clear: "清空全部",
    tooLarge: "本次结果超过 256 KiB，未保存到历史。",
    enableConfirmTitle: "确认开启历史",
    enableConfirm:
      "该工具可能处理敏感内容。开启后，成功操作的可恢复快照将保存在此设备上。",
    confirm: "确认开启",
    cancel: "取消",
    close: "关闭",
    disableTitle: "关闭执行历史",
    disableDescription: "停止记录新的操作。你可以保留或同时清空已有记录。",
    keep: "关闭并保留",
    clearAndDisable: "关闭并清空",
    restoreTitle: "覆盖当前工作区？",
    restoreDescription: "恢复会替换当前工具中的输入、参数和输出。",
    incompatible: "此记录与当前工具版本不兼容。",
  },
};

const en: WorkspaceDictionary = {
  workspace: {
    title: "Continuous workspace",
    open: "Open continuous workspace",
    description:
      "Save per-tool drafts and safe presets, then send text or file results to compatible tools.",
    transferDescription:
      "Send results only through current app memory. Files are never written to local storage and expire after 10 minutes.",
    draft: "Automatic draft",
    draftOff: "Off by default; input is not saved",
    draftOn: "Enabled for this tool",
    enableDraft: "Enable drafts",
    disableDraft: "Disable drafts",
    deleteDraft: "Delete draft",
    session: "Current session only",
    local: "Stored locally in this browser",
    confirmTitle: "Confirm local draft storage",
    confirmDescription:
      "This tool may handle sensitive content. Enabling drafts saves the primary text input; secret tools remain session-only.",
    confirm: "Enable",
    cancel: "Cancel",
    preset: "Safe presets",
    presetName: "Preset name",
    savePreset: "Save or update current settings",
    applyPreset: "Apply preset",
    removePreset: "Delete preset",
    noPreset: "This tool declares no safe preset fields.",
    send: "Send text result",
    sendFile: "Send file result",
    continueTab: "Continue",
    draftTab: "Draft",
    presetTab: "Presets",
    searchTarget: "Search compatible tools",
    recommended: "Recommended",
    recent: "Recently used",
    allTargets: "All compatible tools",
    noTargets: "No compatible tools found.",
    noOutput: "Generate a result before sending it.",
    overwriteTitle: "Replace target input?",
    overwriteDescription:
      "The target tool already has content. Continuing replaces its primary text input.",
    overwriteFileDescription:
      "The target tool already has a file. Continuing replaces it in memory without uploading or persisting it.",
    fileSummary: "Current file",
    fileMemory: "Current app memory only · expires after 10 minutes",
    replace: "Replace",
    discard: "Discard handoff",
    tooLarge: "The draft exceeds 256 KiB and was not saved.",
    presetError:
      "The preset could not be saved; check its name or the preset limit.",
    incompatible: "This workspace data is incompatible with the current tool.",
    close: "Close",
  },
  history: {
    title: "Execution history",
    description:
      "Only successful operations you explicitly allow are saved and restorable locally.",
    open: "Open execution history",
    enable: "Enable history for this tool",
    enabled: "History enabled",
    disabled: "History disabled",
    session: "Current session only",
    local: "Stored locally in this browser",
    empty: "No restorable executions yet.",
    restore: "Restore",
    remove: "Delete record",
    clear: "Clear all",
    tooLarge: "This result exceeds 256 KiB and was not saved.",
    enableConfirmTitle: "Confirm history access",
    enableConfirm:
      "This tool may handle sensitive content. Enabling history stores restorable successful-operation snapshots on this device.",
    confirm: "Enable",
    cancel: "Cancel",
    close: "Close",
    disableTitle: "Disable execution history",
    disableDescription:
      "Stop recording new operations. You can keep or clear existing records.",
    keep: "Disable and keep",
    clearAndDisable: "Disable and clear",
    restoreTitle: "Replace the current workspace?",
    restoreDescription:
      "Restoring replaces the current tool inputs, settings, and output.",
    incompatible: "This record is incompatible with the current tool version.",
  },
};

export const workspaceDictionaries: Record<Locale, WorkspaceDictionary> = {
  zh,
  en,
};

const zhHistoryActions = {
  format: "格式化",
  minify: "压缩",
  validate: "校验",
  convert: "转换",
  sort: "排序键",
  repair: "修复",
  inspect: "树形查看",
  query: "查询",
  escape: "转义",
  unescape: "反转义",
  compare: "比较",
  resolve: "解决冲突",
  apply: "应用",
  preview: "预览",
  export: "导出",
  generate: "生成",
  mock: "生成 Mock",
  parse: "解析",
  transform: "表格转换",
  analyze: "分析",
  merge: "合并表格",
  split: "拆分表格",
  run: "运行",
  encode: "编码",
  decode: "解码",
  compress: "压缩",
  decompress: "解压",
  build: "构建",
  hash: "计算摘要",
  check: "检查",
  calculate: "计算",
  count: "计数",
  shift: "日期偏移",
  start: "开始",
  extract: "提取",
  list: "列出",
  "url-inspect": "检查 URL",
  "curl-request-convert": "转换 cURL",
  "http-request-build": "构建 HTTP 请求",
  "request-code-generate": "生成请求代码",
  "address-inspect": "检查地址",
  "subnet-calculate": "计算子网",
  "range-to-cidrs": "范围转 CIDR",
  "cidr-to-ip-range": "CIDR 转范围",
  "cidr-membership": "匹配地址归属",
  "network-compare": "比较网络",
  range: "范围匹配",
  builder: "构建器",
  expression: "表达式",
  bandwidth: "带宽",
  "download-time": "下载时间",
  storage: "存储",
  sla: "SLA",
  verify: "校验",
  integer: "整数",
  "twos-complement": "补码",
  bitwise: "位运算",
  ieee754: "IEEE 754",
  length: "长度",
  area: "面积",
  mass: "质量",
  temperature: "温度",
  speed: "速度",
  pressure: "压力",
  energy: "能量",
  "data-capacity": "数据容量",
  "percentage-of": "百分比计算",
  "what-percentage": "求百分比",
  "percentage-change": "百分比变化",
  simplify: "化简",
  solve: "求解",
  "arithmetic-mean": "算术平均",
  factorial: "阶乘",
  permutation: "排列",
  combination: "组合",
  hex: "HEX",
  rgb: "RGB",
  hsl: "HSL",
  hsv: "HSV",
  cmyk: "CMYK",
  oklch: "OKLCH",
  monochromatic: "单色",
  analogous: "类似色",
  complementary: "互补色",
  triadic: "三角配色",
};

const enHistoryActions = {
  format: "Format",
  minify: "Minify",
  validate: "Validate",
  convert: "Convert",
  sort: "Sort keys",
  repair: "Repair",
  inspect: "Tree view",
  query: "Query",
  escape: "Escape",
  unescape: "Unescape",
  compare: "Compare",
  resolve: "Resolve conflicts",
  apply: "Apply",
  preview: "Preview",
  export: "Export",
  generate: "Generate",
  mock: "Generate mock",
  parse: "Parse",
  transform: "Table transform",
  analyze: "Analyze",
  merge: "Merge tables",
  split: "Split table",
  run: "Run",
  encode: "Encode",
  decode: "Decode",
  compress: "Compress",
  decompress: "Decompress",
  build: "Build",
  hash: "Calculate digest",
  check: "Check",
  calculate: "Calculate",
  count: "Count",
  shift: "Date shift",
  start: "Start",
  extract: "Extract",
  list: "List",
  "url-inspect": "Inspect URL",
  "curl-request-convert": "Convert cURL",
  "http-request-build": "Build HTTP request",
  "request-code-generate": "Generate request code",
  "address-inspect": "Inspect address",
  "subnet-calculate": "Calculate subnet",
  "range-to-cidrs": "Convert range to CIDRs",
  "cidr-to-ip-range": "Convert CIDR to range",
  "cidr-membership": "Match address membership",
  "network-compare": "Compare networks",
  range: "Range match",
  builder: "Builder",
  expression: "Expression",
  bandwidth: "Bandwidth",
  "download-time": "Download time",
  storage: "Storage",
  sla: "SLA",
  verify: "Verify",
  integer: "Integer",
  "twos-complement": "Two's complement",
  bitwise: "Bitwise",
  ieee754: "IEEE 754",
  length: "Length",
  area: "Area",
  mass: "Mass",
  temperature: "Temperature",
  speed: "Speed",
  pressure: "Pressure",
  energy: "Energy",
  "data-capacity": "Data capacity",
  "percentage-of": "Percentage of",
  "what-percentage": "What percentage",
  "percentage-change": "Percentage change",
  simplify: "Simplify",
  solve: "Solve",
  "arithmetic-mean": "Arithmetic mean",
  factorial: "Factorial",
  permutation: "Permutation",
  combination: "Combination",
  hex: "HEX",
  rgb: "RGB",
  hsl: "HSL",
  hsv: "HSV",
  cmyk: "CMYK",
  oklch: "OKLCH",
  monochromatic: "Monochromatic",
  analogous: "Analogous",
  complementary: "Complementary",
  triadic: "Triadic",
} satisfies Record<keyof typeof zhHistoryActions, string>;

export const historyActionDictionaries: Record<
  Locale,
  Record<string, string>
> = {
  zh: zhHistoryActions,
  en: enHistoryActions,
};
