import type { Locale } from "@/lib/i18n/config";

export function historyCopy(locale: Locale) {
  const zh = locale === "zh";
  return {
    title: zh ? "执行历史" : "Execution history",
    description: zh
      ? "仅保存你明确允许的成功操作，可在本地恢复。"
      : "Only successful operations you explicitly allow are saved and restorable locally.",
    open: zh ? "打开执行历史" : "Open execution history",
    enable: zh ? "开启此工具的历史" : "Enable history for this tool",
    enabled: zh ? "历史已开启" : "History enabled",
    disabled: zh ? "历史已关闭" : "History disabled",
    session: zh ? "仅当前会话" : "Current session only",
    local: zh ? "此浏览器本地存储" : "Stored locally in this browser",
    empty: zh ? "还没有可恢复的执行记录。" : "No restorable executions yet.",
    restore: zh ? "恢复" : "Restore",
    remove: zh ? "删除记录" : "Delete record",
    clear: zh ? "清空全部" : "Clear all",
    tooLarge: zh
      ? "本次结果超过 256 KiB，未保存到历史。"
      : "This result exceeds 256 KiB and was not saved.",
    enableConfirmTitle: zh ? "确认开启历史" : "Confirm history access",
    enableConfirm: zh
      ? "该工具可能处理敏感内容。开启后，成功操作的可恢复快照将保存在此设备上。"
      : "This tool may handle sensitive content. Enabling history stores restorable successful-operation snapshots on this device.",
    confirm: zh ? "确认开启" : "Enable",
    cancel: zh ? "取消" : "Cancel",
    close: zh ? "关闭" : "Close",
    disableTitle: zh ? "关闭执行历史" : "Disable execution history",
    disableDescription: zh
      ? "停止记录新的操作。你可以保留或同时清空已有记录。"
      : "Stop recording new operations. You can keep or clear existing records.",
    keep: zh ? "关闭并保留" : "Disable and keep",
    clearAndDisable: zh ? "关闭并清空" : "Disable and clear",
    restoreTitle: zh ? "覆盖当前工作区？" : "Replace the current workspace?",
    restoreDescription: zh
      ? "恢复会替换当前工具中的输入、参数和输出。"
      : "Restoring replaces the current tool inputs, settings, and output.",
    incompatible: zh
      ? "此记录与当前工具版本不兼容。"
      : "This record is incompatible with the current tool version.",
  };
}

export type HistoryCopy = ReturnType<typeof historyCopy>;
