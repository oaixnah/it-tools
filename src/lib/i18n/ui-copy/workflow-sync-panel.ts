import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface WorkflowSyncPanelCopy {
  title: string;
  description: string;
  pro: string;
  loading: string;
  account: string;
  accountBody: string;
  openAccount: string;
  learnPro: string;
  proRequired: string;
  proRequiredBody: string;
  unavailable: string;
  unavailableBody: string;
  durableRequired: string;
  enable: string;
  enableBody: string;
  recoveryTitle: string;
  recoveryWarning: string;
  copy: string;
  download: string;
  confirmLabel: string;
  confirm: string;
  cancel: string;
  recoveryNeeded: string;
  recoveryBody: string;
  recover: string;
  invalidRecovery: string;
  setupFailed: string;
  remoteInconsistent: string;
  readOnlySetup: string;
  retry: string;
  active: string;
  readWrite: string;
  readOnly: string;
  syncNow: string;
  syncing: string;
  synced: string;
  offline: string;
  syncFailed: string;
  lastSync: string;
  never: string;
  conflictTitle: string;
  conflictBody: string;
  localVersion: string;
  remoteVersion: string;
  deleted: string;
  keepLocal: string;
  keepRemote: string;
  saveCopy: string;
  copySuffix: string;
}

type WorkflowSyncPanelCopyBundle = {
  ui: WorkflowSyncPanelCopy;
};

const zh: WorkflowSyncPanelCopyBundle = {
  ui: {
    title: "端到端加密同步",
    description:
      "仅同步已保存工作流配置的 AES-GCM 密文；工具输入、结果、文件、恢复码、草稿、预设和历史不会上传。",
    pro: "Pro",
    loading: "正在检查同步状态…",
    account: "登录后查看同步权益",
    accountBody: "本地工作流继续无需账号；只有你主动开启后才会连接同步服务。",
    openAccount: "打开账号页",
    learnPro: "了解 Pro 方案",
    proRequired: "Pro 提供加密工作流同步",
    proRequiredBody:
      "免费版仍可在每台设备保存最多 50 条本地工作流；升级只增加主动开启的跨设备端到端加密同步。",
    unavailable: "同步服务尚未开放",
    unavailableBody:
      "本地工作流不受影响。当前部署尚未授予读取权益或同步服务暂不可用。",
    durableRequired:
      "浏览器未提供可靠的 IndexedDB，因此不会保存同步密钥或启用云端同步。",
    enable: "开启加密同步",
    enableBody:
      "将在此设备生成不可导出的 256 位密钥。恢复码只显示一次，维护者无法找回。",
    recoveryTitle: "保存恢复码并完整确认",
    recoveryWarning:
      "请复制或下载后，把完整恢复码重新输入下方。不要把它发送给维护者；遗失恢复码且没有已授权设备时，旧密文无法恢复。",
    copy: "复制恢复码",
    download: "下载恢复码",
    confirmLabel: "完整重新输入恢复码",
    confirm: "确认并启用",
    cancel: "取消",
    recoveryNeeded: "输入恢复码连接此设备",
    recoveryBody:
      "只有成功解密并验证云端校验制品后，密钥才会保存到此设备。不会读取剪贴板。",
    recover: "验证并连接",
    invalidRecovery: "恢复码不正确，或无法解密校验制品。",
    setupFailed: "暂时无法完成同步启用；恢复码仍只在当前页面内存中。",
    remoteInconsistent:
      "发现旧密文但没有校验制品；为避免分裂密钥，已停止启用。",
    readOnlySetup:
      "当前权益仅允许读取已有密文；没有现有加密资料时，不能在此设备新建同步密钥。",
    retry: "重试",
    active: "此设备已连接",
    readWrite: "读取与写入",
    readOnly: "仅可读取",
    syncNow: "立即同步",
    syncing: "正在同步密文…",
    synced: "同步完成",
    offline: "当前离线；本地编辑继续可用，联网后再同步。",
    syncFailed: "同步未完成，本地数据保持不变。请稍后重试。",
    lastSync: "上次同步",
    never: "尚未完成",
    conflictTitle: "需要选择保留版本",
    conflictBody:
      "本地和远端在上次同步后都发生了变化。不会静默合并或最后写入覆盖。",
    localVersion: "本地版本",
    remoteVersion: "远端版本",
    deleted: "已删除",
    keepLocal: "保留本地",
    keepRemote: "保留远端",
    saveCopy: "本地另存副本",
    copySuffix: "冲突副本",
  },
};

const en: WorkflowSyncPanelCopyBundle = {
  ui: {
    title: "End-to-end encrypted sync",
    description:
      "Syncs only AES-GCM ciphertext for saved workflow configurations. Tool input, results, files, recovery codes, drafts, presets, and history are never uploaded.",
    pro: "Pro",
    loading: "Checking sync status…",
    account: "Sign in to check sync access",
    accountBody:
      "Local workflows remain account-free. The sync service is contacted only after you opt in.",
    openAccount: "Open account page",
    learnPro: "Learn about Pro",
    proRequired: "Pro adds encrypted workflow sync",
    proRequiredBody:
      "Free still saves up to 50 local workflows on every device. Upgrading only adds opt-in, end-to-end encrypted cross-device sync.",
    unavailable: "Sync is not available yet",
    unavailableBody:
      "Local workflows are unaffected. This deployment has not granted read access or the sync service is unavailable.",
    durableRequired:
      "Reliable IndexedDB is unavailable, so the sync key will not be stored and cloud sync stays disabled.",
    enable: "Enable encrypted sync",
    enableBody:
      "A non-extractable 256-bit key will be generated on this device. Its recovery code is shown once and cannot be recovered by the operator.",
    recoveryTitle: "Save and confirm the recovery code",
    recoveryWarning:
      "Copy or download it, then re-enter the entire code below. Never send it to the operator. Without this code or an authorized device, old ciphertext cannot be recovered.",
    copy: "Copy recovery code",
    download: "Download recovery code",
    confirmLabel: "Re-enter the full recovery code",
    confirm: "Confirm and enable",
    cancel: "Cancel",
    recoveryNeeded: "Enter the recovery code for this device",
    recoveryBody:
      "The key is stored only after this device decrypts and verifies the cloud key-check artifact. The clipboard is never read.",
    recover: "Verify and connect",
    invalidRecovery:
      "The recovery code is incorrect or the key-check artifact could not be decrypted.",
    setupFailed:
      "Sync setup could not be completed. The recovery code remains only in this page's memory.",
    remoteInconsistent:
      "Remote ciphertext exists without a key-check artifact. Setup stopped to prevent a split key.",
    readOnlySetup:
      "Current access can only read existing ciphertext. Without existing encrypted data, this device cannot create a new sync key.",
    retry: "Retry",
    active: "This device is connected",
    readWrite: "Read and write",
    readOnly: "Read only",
    syncNow: "Sync now",
    syncing: "Syncing ciphertext…",
    synced: "Sync complete",
    offline:
      "You are offline. Local editing continues and sync resumes when connected.",
    syncFailed:
      "Sync did not finish. Local data remains unchanged; try again later.",
    lastSync: "Last synced",
    never: "Not completed yet",
    conflictTitle: "Choose which version to keep",
    conflictBody:
      "Both local and remote changed after the last sync. There is no silent merge or last-write-wins overwrite.",
    localVersion: "Local version",
    remoteVersion: "Remote version",
    deleted: "Deleted",
    keepLocal: "Keep local",
    keepRemote: "Keep remote",
    saveCopy: "Save local as copy",
    copySuffix: "conflict copy",
  },
};

export const workflowSyncPanelCopyBundle: LocalizedCopy<WorkflowSyncPanelCopyBundle> =
  {
    zh,
    en,
  };

export function workflowSyncPanelCopyFor(
  locale: Locale,
): WorkflowSyncPanelCopy {
  return localizedCopy(locale, workflowSyncPanelCopyBundle).ui;
}
