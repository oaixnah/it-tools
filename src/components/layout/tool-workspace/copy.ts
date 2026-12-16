import type { Locale } from "@/lib/i18n/config";

export function workspaceCopy(locale: Locale) {
  const zh = locale === "zh";
  return {
    title: zh ? "连续工作区" : "Continuous workspace",
    open: zh ? "打开连续工作区" : "Open continuous workspace",
    description: zh
      ? "按工具保存草稿与安全预设，并将文本或文件结果发送到兼容工具。"
      : "Save per-tool drafts and safe presets, then send text or file results to compatible tools.",
    transferDescription: zh
      ? "仅在当前应用内存中将结果发送到兼容工具；文件不会写入本地存储并在 10 分钟后失效。"
      : "Send results only through current app memory. Files are never written to local storage and expire after 10 minutes.",
    draft: zh ? "自动草稿" : "Automatic draft",
    draftOff: zh
      ? "默认关闭，不保存输入"
      : "Off by default; input is not saved",
    draftOn: zh ? "已为此工具开启" : "Enabled for this tool",
    enableDraft: zh ? "开启草稿" : "Enable drafts",
    disableDraft: zh ? "关闭草稿" : "Disable drafts",
    deleteDraft: zh ? "删除草稿" : "Delete draft",
    session: zh ? "仅当前会话" : "Current session only",
    local: zh ? "此浏览器本地存储" : "Stored locally in this browser",
    confirmTitle: zh ? "确认保存本地草稿" : "Confirm local draft storage",
    confirmDescription: zh
      ? "该工具可能处理敏感内容。开启后会保存主文本输入；机密工具仅保留在当前会话。"
      : "This tool may handle sensitive content. Enabling drafts saves the primary text input; secret tools remain session-only.",
    confirm: zh ? "确认开启" : "Enable",
    cancel: zh ? "取消" : "Cancel",
    preset: zh ? "安全预设" : "Safe presets",
    presetName: zh ? "预设名称" : "Preset name",
    savePreset: zh ? "保存或更新当前配置" : "Save or update current settings",
    applyPreset: zh ? "应用预设" : "Apply preset",
    removePreset: zh ? "删除预设" : "Delete preset",
    noPreset: zh
      ? "此工具没有声明安全预设字段。"
      : "This tool declares no safe preset fields.",
    send: zh ? "发送文本结果" : "Send text result",
    sendFile: zh ? "发送文件结果" : "Send file result",
    continueTab: zh ? "继续使用" : "Continue",
    draftTab: zh ? "草稿" : "Draft",
    presetTab: zh ? "预设" : "Presets",
    searchTarget: zh ? "搜索兼容工具" : "Search compatible tools",
    recommended: zh ? "推荐" : "Recommended",
    recent: zh ? "最近使用" : "Recently used",
    allTargets: zh ? "全部兼容工具" : "All compatible tools",
    noTargets: zh ? "没有找到兼容工具。" : "No compatible tools found.",
    noOutput: zh
      ? "生成结果后即可发送。"
      : "Generate a result before sending it.",
    overwriteTitle: zh ? "覆盖目标输入？" : "Replace target input?",
    overwriteDescription: zh
      ? "目标工具已有内容。继续会替换其主文本输入。"
      : "The target tool already has content. Continuing replaces its primary text input.",
    overwriteFileDescription: zh
      ? "目标工具已选择文件。继续会在内存中替换该文件，不会上传或持久化。"
      : "The target tool already has a file. Continuing replaces it in memory without uploading or persisting it.",
    fileSummary: zh ? "当前文件" : "Current file",
    fileMemory: zh
      ? "仅当前应用内存 · 10 分钟后失效"
      : "Current app memory only · expires after 10 minutes",
    replace: zh ? "覆盖" : "Replace",
    discard: zh ? "放弃传递" : "Discard handoff",
    tooLarge: zh
      ? "草稿超过 256 KiB，未保存。"
      : "The draft exceeds 256 KiB and was not saved.",
    presetError: zh
      ? "无法保存该预设；请检查名称或数量限制。"
      : "The preset could not be saved; check its name or the preset limit.",
    incompatible: zh
      ? "该工作区数据与当前工具不兼容。"
      : "This workspace data is incompatible with the current tool.",
    close: zh ? "关闭" : "Close",
  };
}

export type WorkspaceCopy = ReturnType<typeof workspaceCopy>;

export function workflowRunCopy(locale: Locale) {
  const zh = locale === "zh";
  return {
    region: zh ? "工作流进度" : "Workflow progress",
    step: (current: number, total: number) =>
      zh ? `第 ${current}/${total} 步` : `Step ${current} of ${total}`,
    remaining: (count: number) =>
      zh ? `剩余 ${count} 步` : `${count} steps remaining`,
    next: zh ? "下一步" : "Next",
    paused: zh ? "当前不在预期工具" : "Workflow paused on another tool",
    returnTo: (name: string) => (zh ? `返回 ${name}` : `Return to ${name}`),
    sendTo: (name: string) => (zh ? `发送到 ${name}` : `Send to ${name}`),
    finish: zh ? "完成工作流" : "Finish workflow",
    finished: zh ? "工作流已完成" : "Workflow finished",
    cancel: zh ? "结束工作流" : "End workflow",
    generate: zh
      ? "请先在当前工具生成文本结果。"
      : "Generate a text result in the current tool first.",
  };
}

export type WorkflowRunCopy = ReturnType<typeof workflowRunCopy>;
