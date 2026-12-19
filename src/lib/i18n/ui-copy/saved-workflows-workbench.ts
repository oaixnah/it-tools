import type { Locale } from "../config";
import {
  formatLocalizedCopy,
  localizedCopy,
  type LocalizedCopy,
} from "../copy";

export interface SavedWorkflowsWorkbenchLimits {
  minimumSteps: number;
  maximumSteps: number;
  maximumRecords: number;
}

interface SavedWorkflowsWorkbenchCopyBase {
  title: string;
  description: string;
  back: string;
  local: string;
  session: string;
  privacy: string;
  builderTitle: string;
  editTitle: string;
  builderDescription: string;
  name: string;
  namePlaceholder: string;
  chooseFirst: string;
  chooseNext: string;
  searchTools: string;
  noTools: string;
  terminal: string;
  limitReached: string;
  save: string;
  update: string;
  cancelEdit: string;
  saved: string;
  updated: string;
  saveFailed: string;
  invalid: string;
  storageLimit: string;
  libraryTitle: string;
  libraryDescription: string;
  empty: string;
  open: string;
  startFailed: string;
  edit: string;
  duplicate: string;
  duplicateSuffix: string;
  duplicated: string;
  export: string;
  exported: string;
  import: string;
  imported: string;
  importFailed: string;
  delete: string;
  deleteTitle: string;
  deleteDescription: string;
  deleted: string;
  close: string;
  dialogClose: string;
  confirmDelete: string;
  updatedAt: string;
  loading: string;
  connection: string;
}

interface SavedWorkflowsWorkbenchCopySource extends SavedWorkflowsWorkbenchCopyBase {
  step: string;
  removeFrom: string;
  steps: string;
}

export interface SavedWorkflowsWorkbenchCopy extends SavedWorkflowsWorkbenchCopyBase {
  step(index: number): string;
  removeFrom(index: number): string;
  steps(count: number): string;
}

type SavedWorkflowsWorkbenchCopyBundle = {
  ui: SavedWorkflowsWorkbenchCopySource;
};

const zh: SavedWorkflowsWorkbenchCopyBundle = {
  ui: {
    title: "已保存工作流",
    description:
      "在本地保存兼容工具的处理顺序；符合权益时可主动开启端到端加密同步。不会保存或自动运行任何工具内容。",
    back: "返回首页",
    local: "本地优先",
    session: "仅当前会话",
    privacy:
      "工作流只包含名称、工具标识和端口连接。输入、结果、文件、密钥、草稿、预设和历史不会被读取或写入工作流。",
    builderTitle: "创建线性工作流",
    editTitle: "编辑工作流",
    builderDescription:
      "选择 {minimumSteps}–{maximumSteps} 个工具；每一步必须能把主文本输出发送给下一步。",
    name: "工作流名称",
    namePlaceholder: "例如：JSON 清理并转 YAML",
    chooseFirst: "选择第一个工具",
    chooseNext: "添加下一步",
    searchTools: "搜索可用工具…",
    noTools: "没有兼容工具。",
    step: "第 {index} 步",
    removeFrom: "移除第 {index} 步及其后步骤",
    terminal: "此工具没有可继续的主文本输出。",
    limitReached: "已达到 8 步上限。",
    save: "保存工作流",
    update: "更新工作流",
    cancelEdit: "取消编辑",
    saved: "工作流已保存",
    updated: "工作流已更新",
    saveFailed: "无法保存工作流。",
    invalid: "请填写名称并选择兼容的步骤。",
    storageLimit: "此设备最多保存 {maximumRecords} 个工作流。",
    libraryTitle: "你的工作流",
    libraryDescription:
      "按最近更新排序；打开后从第一步开始，后续步骤仍由你确认并手动流转。",
    empty: "还没有保存工作流。",
    open: "开始工作流",
    startFailed: "无法开始该工作流。",
    edit: "编辑",
    duplicate: "复制",
    duplicateSuffix: "副本",
    duplicated: "已复制工作流",
    export: "导出 JSON",
    exported: "已导出工作流",
    import: "导入 JSON",
    imported: "已导入工作流",
    importFailed: "无法导入：文件必须是当前版本、连接兼容且不包含额外字段。",
    delete: "删除",
    deleteTitle: "删除这个工作流？",
    deleteDescription: "这只会删除本地保存的工具顺序，不会影响工具数据。",
    deleted: "工作流已删除",
    close: "取消",
    dialogClose: "关闭",
    confirmDelete: "确认删除",
    steps: "{count} 步",
    updatedAt: "更新于",
    loading: "正在读取本地工作流…",
    connection: "兼容文本连接",
  },
};

const en: SavedWorkflowsWorkbenchCopyBundle = {
  ui: {
    title: "Saved workflows",
    description:
      "Save an ordered path through compatible tools locally, with optional end-to-end encrypted sync when eligible. Tool content is never saved or run automatically.",
    back: "Back to home",
    local: "Local-first",
    session: "Current session only",
    privacy:
      "A workflow contains only its name, tool identifiers, and port connections. Inputs, results, files, keys, drafts, presets, and history are never read or written into it.",
    builderTitle: "Create a linear workflow",
    editTitle: "Edit workflow",
    builderDescription:
      "Choose {minimumSteps}–{maximumSteps} tools. Each step must send its primary text output to the next step.",
    name: "Workflow name",
    namePlaceholder: "For example: Clean JSON and convert to YAML",
    chooseFirst: "Choose the first tool",
    chooseNext: "Add the next step",
    searchTools: "Search available tools…",
    noTools: "No compatible tools found.",
    step: "Step {index}",
    removeFrom: "Remove step {index} and later steps",
    terminal: "This tool has no primary text output to continue from.",
    limitReached: "The 8-step limit has been reached.",
    save: "Save workflow",
    update: "Update workflow",
    cancelEdit: "Cancel editing",
    saved: "Workflow saved",
    updated: "Workflow updated",
    saveFailed: "The workflow could not be saved.",
    invalid: "Enter a name and choose compatible steps.",
    storageLimit: "This device can store up to {maximumRecords} workflows.",
    libraryTitle: "Your workflows",
    libraryDescription:
      "Sorted by latest update. Opening starts at step one; you still confirm and send every later handoff manually.",
    empty: "No workflows saved yet.",
    open: "Start workflow",
    startFailed: "The workflow could not be started.",
    edit: "Edit",
    duplicate: "Duplicate",
    duplicateSuffix: "copy",
    duplicated: "Workflow duplicated",
    export: "Export JSON",
    exported: "Workflow exported",
    import: "Import JSON",
    imported: "Workflow imported",
    importFailed:
      "Import failed. The file must use the current version, compatible connections, and no extra fields.",
    delete: "Delete",
    deleteTitle: "Delete this workflow?",
    deleteDescription:
      "This removes only the locally saved tool order and does not affect tool data.",
    deleted: "Workflow deleted",
    close: "Cancel",
    dialogClose: "Close",
    confirmDelete: "Delete workflow",
    steps: "{count} steps",
    updatedAt: "Updated",
    loading: "Loading local workflows…",
    connection: "Compatible text connection",
  },
};

export const savedWorkflowsWorkbenchCopyBundle: LocalizedCopy<SavedWorkflowsWorkbenchCopyBundle> =
  {
    zh,
    en,
  };

export function savedWorkflowsWorkbenchCopyFor(
  locale: Locale,
  limits: SavedWorkflowsWorkbenchLimits,
): SavedWorkflowsWorkbenchCopy {
  const copy = localizedCopy(locale, savedWorkflowsWorkbenchCopyBundle).ui;
  return {
    ...copy,
    builderDescription: formatLocalizedCopy(copy.builderDescription, {
      minimumSteps: limits.minimumSteps,
      maximumSteps: limits.maximumSteps,
    }),
    storageLimit: formatLocalizedCopy(copy.storageLimit, {
      maximumRecords: limits.maximumRecords,
    }),
    step: (index) => formatLocalizedCopy(copy.step, { index }),
    removeFrom: (index) => formatLocalizedCopy(copy.removeFrom, { index }),
    steps: (count) => formatLocalizedCopy(copy.steps, { count }),
  };
}
