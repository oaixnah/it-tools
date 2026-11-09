"use client";

import { Clock3, History, RotateCcw, Trash2 } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import type { Locale } from "@/lib/i18n/config";
import type { RegisteredTool } from "@/lib/tools/registry";
import type { ToolExecutionEvent } from "@/lib/tools/types";
import { getHistoryPolicy } from "@/lib/workspace/history-policy";
import {
  createHistoryStore,
  getSessionHistoryStore,
  type HistoryStore,
  type ToolHistoryRecord,
  type ToolHistorySnapshot,
} from "@/lib/workspace/history-storage";

const channelName = "it-tools-history-v1";

interface RestoreAdapter {
  kind: string;
  hasContent: () => boolean;
  restore: (snapshot: ToolHistorySnapshot) => void;
}

interface RecordExecutionInput<Input, Output> {
  action: string;
  startedAt: number;
  input: Input;
  output: Output;
  snapshot: ToolHistorySnapshot;
  detail: string;
}

interface ToolHistoryContextValue {
  available: boolean;
  enabled: boolean;
  records: ToolHistoryRecord[];
  persistent: boolean;
  ready: boolean;
  openDrawer: () => void;
  openLabel: string;
  recordSuccess: <Input, Output>(
    value: RecordExecutionInput<Input, Output>,
  ) => Promise<void>;
  registerRestore: (adapter: RestoreAdapter) => () => void;
}

const ToolHistoryContext = React.createContext<ToolHistoryContextValue | null>(
  null,
);

const detachedHistoryContext: ToolHistoryContextValue = {
  available: false,
  enabled: false,
  records: [],
  persistent: false,
  ready: true,
  openDrawer: () => {},
  openLabel: "Execution history",
  recordSuccess: async () => {},
  registerRestore: () => () => {},
};

function randomId() {
  return (
    globalThis.crypto?.randomUUID?.() ??
    `${Date.now()}-${Math.random().toString(16).slice(2)}`
  );
}

function historyCopy(locale: Locale) {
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

const actionCopy: Record<string, { zh: string; en: string }> = {
  format: { zh: "格式化", en: "Format" },
  minify: { zh: "压缩", en: "Minify" },
  validate: { zh: "校验", en: "Validate" },
  convert: { zh: "转换", en: "Convert" },
  sort: { zh: "排序键", en: "Sort keys" },
  repair: { zh: "修复", en: "Repair" },
  inspect: { zh: "树形查看", en: "Tree view" },
  query: { zh: "查询", en: "Query" },
  escape: { zh: "转义", en: "Escape" },
  unescape: { zh: "反转义", en: "Unescape" },
  compare: { zh: "比较", en: "Compare" },
  resolve: { zh: "解决冲突", en: "Resolve conflicts" },
  apply: { zh: "应用", en: "Apply" },
  preview: { zh: "预览", en: "Preview" },
  export: { zh: "导出", en: "Export" },
  generate: { zh: "生成", en: "Generate" },
  mock: { zh: "生成 Mock", en: "Generate mock" },
  parse: { zh: "解析", en: "Parse" },
  transform: { zh: "表格转换", en: "Table transform" },
  analyze: { zh: "分析", en: "Analyze" },
  merge: { zh: "合并表格", en: "Merge tables" },
  split: { zh: "拆分表格", en: "Split table" },
  run: { zh: "运行", en: "Run" },
  encode: { zh: "编码", en: "Encode" },
  decode: { zh: "解码", en: "Decode" },
  compress: { zh: "压缩", en: "Compress" },
  decompress: { zh: "解压", en: "Decompress" },
  build: { zh: "构建", en: "Build" },
  hash: { zh: "计算摘要", en: "Calculate digest" },
  "address-inspect": { zh: "检查地址", en: "Inspect address" },
  "subnet-calculate": { zh: "计算子网", en: "Calculate subnet" },
  "range-to-cidrs": { zh: "范围转 CIDR", en: "Convert range to CIDRs" },
  "cidr-to-ip-range": { zh: "CIDR 转范围", en: "Convert CIDR to range" },
  "cidr-membership": { zh: "匹配地址归属", en: "Match address membership" },
  "network-compare": { zh: "比较网络", en: "Compare networks" },
};

export function ToolHistoryProvider({
  tool,
  locale,
  children,
}: {
  tool: RegisteredTool;
  locale: Locale;
  children: React.ReactNode;
}) {
  const policy = getHistoryPolicy(tool.sensitivity);
  const available = tool.capabilities.some(
    (capability) => capability === "history",
  );
  const copy = historyCopy(locale);
  const storeRef = React.useRef<HistoryStore | null>(null);
  const restoreRef = React.useRef<RestoreAdapter | null>(null);
  const channelRef = React.useRef<BroadcastChannel | null>(null);
  const enabledRef = React.useRef(false);
  const generationRef = React.useRef(0);
  const clearedAtRef = React.useRef(0);
  const [ready, setReady] = React.useState(!available);
  const [persistent, setPersistent] = React.useState(false);
  const [enabled, setEnabled] = React.useState(false);
  const [records, setRecords] = React.useState<ToolHistoryRecord[]>([]);
  const [open, setOpen] = React.useState(false);
  const [confirmEnable, setConfirmEnable] = React.useState(false);
  const [confirmDisable, setConfirmDisable] = React.useState(false);
  const [pendingRestore, setPendingRestore] =
    React.useState<ToolHistoryRecord | null>(null);

  const refresh = React.useCallback(async () => {
    const store = storeRef.current;
    if (!store) return;
    setRecords(await store.list(tool.slug));
  }, [tool.slug]);

  React.useEffect(() => {
    if (!available) return;
    let active = true;
    void (async () => {
      const store =
        policy.persistence === "session"
          ? getSessionHistoryStore()
          : await createHistoryStore();
      if (!active) {
        store.close();
        return;
      }
      storeRef.current = store;
      setPersistent(store.persistent && policy.persistence === "persistent");
      const setting = await store.getSetting(tool.slug);
      if (active) {
        enabledRef.current = setting?.enabled ?? false;
        setEnabled(enabledRef.current);
        setRecords(await store.list(tool.slug));
        setReady(true);
      }
      if (store.persistent && typeof BroadcastChannel !== "undefined") {
        const channel = new BroadcastChannel(channelName);
        channel.onmessage = (event) => {
          if (event.data?.toolSlug === tool.slug) {
            void refresh();
            void store.getSetting(tool.slug).then((next) => {
              enabledRef.current = next?.enabled ?? false;
              setEnabled(enabledRef.current);
            });
          }
        };
        channelRef.current = channel;
      }
    })();
    return () => {
      active = false;
      channelRef.current?.close();
      channelRef.current = null;
      storeRef.current?.close();
      storeRef.current = null;
    };
  }, [available, policy.persistence, refresh, tool.slug]);

  const broadcast = React.useCallback(() => {
    channelRef.current?.postMessage({ toolSlug: tool.slug });
  }, [tool.slug]);

  const setHistoryEnabled = React.useCallback(
    async (next: boolean) => {
      const store = storeRef.current;
      if (!store) return;
      if (!next) generationRef.current += 1;
      enabledRef.current = next;
      setEnabled(next);
      await store.setSetting({ toolSlug: tool.slug, enabled: next });
      broadcast();
    },
    [broadcast, tool.slug],
  );

  const recordSuccess = React.useCallback(
    async <Input, Output>(value: RecordExecutionInput<Input, Output>) => {
      const store = storeRef.current;
      if (!enabledRef.current || !store) return;
      if (value.startedAt <= clearedAtRef.current) return;
      const generation = generationRef.current;
      const completedAt = Date.now();
      const event: ToolExecutionEvent<Input, Output> = {
        id: randomId(),
        toolSlug: tool.slug,
        action: value.action,
        status: "succeeded",
        startedAt: value.startedAt,
        completedAt,
        input: value.input,
        output: value.output,
      };
      const result = await store.write({
        id: event.id,
        toolSlug: tool.slug,
        action: event.action,
        completedAt: event.completedAt,
        sensitivity: tool.sensitivity,
        summary: { label: event.action, detail: value.detail },
        snapshot: value.snapshot,
      });
      if (generationRef.current !== generation || !enabledRef.current) {
        if (result.ok) await store.remove(result.record.id);
        return;
      }
      if (!result.ok) {
        toast.error(
          result.reason === "too-large" ? copy.tooLarge : copy.disabled,
        );
        return;
      }
      await refresh();
      broadcast();
    },
    [
      broadcast,
      copy.disabled,
      copy.tooLarge,
      refresh,
      tool.sensitivity,
      tool.slug,
    ],
  );

  const registerRestore = React.useCallback((adapter: RestoreAdapter) => {
    restoreRef.current = adapter;
    return () => {
      if (restoreRef.current === adapter) restoreRef.current = null;
    };
  }, []);

  async function removeRecord(id: string) {
    await storeRef.current?.remove(id);
    await refresh();
    broadcast();
  }

  async function clearRecords() {
    generationRef.current += 1;
    clearedAtRef.current = Date.now();
    await storeRef.current?.clear(tool.slug);
    await refresh();
    broadcast();
  }

  function requestEnable() {
    if (policy.requiresConfirmation) setConfirmEnable(true);
    else void setHistoryEnabled(true);
  }

  function requestRestore(record: ToolHistoryRecord) {
    const adapter = restoreRef.current;
    if (!adapter || adapter.kind !== record.snapshot.kind) {
      toast.error(copy.incompatible);
      return;
    }
    if (adapter.hasContent()) setPendingRestore(record);
    else adapter.restore(record.snapshot);
  }

  const context = React.useMemo<ToolHistoryContextValue>(
    () => ({
      available,
      enabled,
      records,
      persistent,
      ready,
      openDrawer: () => setOpen(true),
      openLabel: copy.open,
      recordSuccess,
      registerRestore,
    }),
    [
      copy.open,
      available,
      enabled,
      persistent,
      ready,
      recordSuccess,
      records,
      registerRestore,
    ],
  );

  return (
    <ToolHistoryContext.Provider value={context}>
      {children}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="top-0 right-0 left-auto h-svh w-[min(28rem,100%)] max-w-none translate-x-0 translate-y-0 rounded-none p-0">
          <div className="flex h-full flex-col">
            <div className="border-b p-4 pr-12">
              <DialogTitle className="flex items-center gap-2 text-sm">
                <History className="size-4" />
                {copy.title}
              </DialogTitle>
              <DialogDescription className="text-muted-foreground mt-1 text-xs leading-5">
                {copy.description}
              </DialogDescription>
            </div>
            <div className="flex items-center justify-between gap-3 border-b p-3">
              <div>
                <p className="text-xs font-medium">
                  {enabled ? copy.enabled : copy.disabled}
                </p>
                <p className="text-muted-foreground mt-0.5 text-[11px]">
                  {persistent ? copy.local : copy.session}
                </p>
              </div>
              <Button
                size="sm"
                variant={enabled ? "outline" : "default"}
                disabled={!ready}
                aria-pressed={enabled}
                onClick={() =>
                  enabled ? setConfirmDisable(true) : requestEnable()
                }
              >
                {enabled ? copy.enabled : copy.enable}
              </Button>
            </div>
            <div className="flex-1 overflow-y-auto p-3">
              {records.length === 0 ? (
                <p className="text-muted-foreground py-12 text-center text-xs">
                  {copy.empty}
                </p>
              ) : (
                <ol className="space-y-2">
                  {records.map((record) => (
                    <li key={record.id} className="rounded-md border p-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-xs font-medium">
                            {actionCopy[record.action]?.[locale] ??
                              record.action}
                          </p>
                          <p className="text-muted-foreground mt-1 text-[11px]">
                            {new Intl.DateTimeFormat(locale, {
                              dateStyle: "short",
                              timeStyle: "medium",
                            }).format(record.completedAt)}
                          </p>
                          <p className="text-muted-foreground mt-1 text-[11px]">
                            {record.summary.detail} ·{" "}
                            {Math.ceil(record.sizeBytes / 1024)} KiB
                          </p>
                        </div>
                        <div className="flex shrink-0 gap-1">
                          <Button
                            size="icon"
                            variant="ghost"
                            className="size-8"
                            aria-label={copy.restore}
                            onClick={() => requestRestore(record)}
                          >
                            <RotateCcw />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="size-8"
                            aria-label={copy.remove}
                            onClick={() => void removeRecord(record.id)}
                          >
                            <Trash2 />
                          </Button>
                        </div>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </div>
            {records.length > 0 ? (
              <div className="border-t p-3">
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full"
                  onClick={() => void clearRecords()}
                >
                  <Trash2 />
                  {copy.clear}
                </Button>
              </div>
            ) : null}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={confirmEnable} onOpenChange={setConfirmEnable}>
        <DialogContent className="p-5">
          <DialogTitle>{copy.enableConfirmTitle}</DialogTitle>
          <DialogDescription className="text-muted-foreground mt-2 text-sm leading-6">
            {copy.enableConfirm}
          </DialogDescription>
          <div className="mt-5 flex justify-end gap-2">
            <DialogClose asChild>
              <Button variant="outline">{copy.cancel}</Button>
            </DialogClose>
            <Button
              onClick={() => {
                setConfirmEnable(false);
                void setHistoryEnabled(true);
              }}
            >
              {copy.confirm}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={confirmDisable} onOpenChange={setConfirmDisable}>
        <DialogContent className="p-5">
          <DialogTitle>{copy.disableTitle}</DialogTitle>
          <DialogDescription className="text-muted-foreground mt-2 text-sm leading-6">
            {copy.disableDescription}
          </DialogDescription>
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <DialogClose asChild>
              <Button variant="ghost">{copy.cancel}</Button>
            </DialogClose>
            <Button
              variant="outline"
              onClick={() => {
                setConfirmDisable(false);
                void setHistoryEnabled(false);
              }}
            >
              {copy.keep}
            </Button>
            <Button
              onClick={() => {
                setConfirmDisable(false);
                void (async () => {
                  await clearRecords();
                  await setHistoryEnabled(false);
                })();
              }}
            >
              {copy.clearAndDisable}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(pendingRestore)}
        onOpenChange={(next) => {
          if (!next) setPendingRestore(null);
        }}
      >
        <DialogContent className="p-5">
          <DialogTitle>{copy.restoreTitle}</DialogTitle>
          <DialogDescription className="text-muted-foreground mt-2 text-sm leading-6">
            {copy.restoreDescription}
          </DialogDescription>
          <div className="mt-5 flex justify-end gap-2">
            <DialogClose asChild>
              <Button variant="outline">{copy.cancel}</Button>
            </DialogClose>
            <Button
              onClick={() => {
                const record = pendingRestore;
                setPendingRestore(null);
                if (
                  record &&
                  restoreRef.current?.kind === record.snapshot.kind
                ) {
                  restoreRef.current.restore(record.snapshot);
                  setOpen(false);
                }
              }}
            >
              {copy.restore}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </ToolHistoryContext.Provider>
  );
}

export function ToolHistoryButton({
  labeled = false,
  onOpen,
}: {
  labeled?: boolean;
  onOpen?: () => void;
}) {
  const history = React.useContext(ToolHistoryContext);
  if (!history?.available) return null;
  return <ToolHistoryButtonInner labeled={labeled} onOpen={onOpen} />;
}

function ToolHistoryButtonInner({
  labeled,
  onOpen,
}: {
  labeled: boolean;
  onOpen?: () => void;
}) {
  const history = React.useContext(ToolHistoryContext)!;
  return (
    <Button
      type="button"
      variant="ghost"
      size={labeled ? "sm" : "icon"}
      className={
        labeled ? "relative w-full justify-start" : "relative ml-auto size-8"
      }
      disabled={!history.ready}
      aria-label={history.openLabel}
      onClick={() => {
        onOpen?.();
        history.openDrawer();
      }}
    >
      <Clock3 />
      {labeled ? history.openLabel : null}
      {history.records.length > 0 ? (
        <span className="bg-primary text-primary-foreground absolute -top-0.5 -right-0.5 min-w-3.5 rounded-full px-1 text-[9px] leading-3.5">
          {history.records.length}
        </span>
      ) : null}
    </Button>
  );
}

export function useToolHistory() {
  const context = React.useContext(ToolHistoryContext);
  return context ?? detachedHistoryContext;
}

export function useToolExecutionHistory() {
  return useToolHistory();
}
