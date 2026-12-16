import type { Locale } from "@/lib/i18n/config";

import type { RegisteredTool } from "./catalog";
import { toolPrivacyVariants } from "./catalog/privacy";
import type { ToolSensitivity } from "./types";

function getSensitivityValue(sensitivity: ToolSensitivity, zh: boolean) {
  if (sensitivity === "normal") return zh ? "普通" : "Normal";
  if (sensitivity === "personal") return zh ? "个人" : "Personal";
  return zh ? "机密" : "Secret";
}

export function getToolPrivacyCopy(tool: RegisteredTool, locale: Locale) {
  const zh = locale === "zh";
  const supportsMemoryFileHandoff = tool.workspace.ports.some(
    (port) => port.kind === "file",
  );
  const workspaceDisabled =
    ("persistence" in tool.workspace &&
      tool.workspace.persistence === "disabled") ||
    Object.hasOwn(toolPrivacyVariants, tool.slug);
  return {
    badge: zh ? "本地处理" : "Local processing",
    title: zh ? "隐私与数据处理" : "Privacy & data handling",
    processingLabel: zh ? "处理位置" : "Processing",
    processingValue: zh ? "仅在此浏览器中" : "Only in this browser",
    sensitivityLabel: zh ? "敏感级别" : "Sensitivity",
    sensitivityValue: getSensitivityValue(tool.sensitivity, zh),
    retentionLabel: zh ? "服务器保留" : "Server retention",
    retentionValue:
      tool.privacy.retention === "none"
        ? zh
          ? "不保留"
          : "None"
        : tool.privacy.retention === "session"
          ? zh
            ? "会话期间"
            : "For the session"
          : zh
            ? "账户内"
            : "In your account",
    workspace: workspaceDisabled
      ? supportsMemoryFileHandoff
        ? zh
          ? "此工具不提供草稿、预设或执行历史；兼容文件仅可在当前应用内存中传递，10 分钟后失效，不会上传或写入本地存储。"
          : "Drafts, presets, and execution history are unavailable. Compatible files can be handed off only through current app memory, expire after 10 minutes, and are never uploaded or written to local storage."
        : zh
          ? "此工具不提供草稿、预设或执行历史；安全输出只保留在当前页面内存中，不会上传至服务器。"
          : "Drafts, presets, and execution history are unavailable for this tool. Sensitive output stays only in the current page memory and is never uploaded."
      : zh
        ? "执行历史默认关闭。只有在你为此工具明确开启后，浏览器才会在本地保存可恢复快照；不会上传至服务器。"
        : "Execution history is off by default. Restorable snapshots are saved locally only after you explicitly enable it for this tool; nothing is uploaded.",
  };
}
