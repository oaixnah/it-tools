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
import { getHistoryActionLabel } from "@/lib/workspace/history-actions";
import {
  openHistoryTransport,
  publishHistoryChange,
  type CrossTabTransport,
  type ToolSignalMessage,
} from "@/lib/workspace/cross-tab";
import {
  createHistoryStore,
  getSessionHistoryStore,
  type HistoryStore,
  type ToolHistoryRecord,
  type ToolHistorySnapshot,
} from "@/lib/workspace/history-storage";
import { historyCopy } from "./tool-history-copy";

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
  const channelRef = React.useRef<CrossTabTransport<ToolSignalMessage> | null>(
    null,
  );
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
      if (store.persistent) {
        channelRef.current = openHistoryTransport(tool.slug, () => {
          void refresh();
          void store.getSetting(tool.slug).then((next) => {
            enabledRef.current = next?.enabled ?? false;
            setEnabled(enabledRef.current);
          });
        });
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
    publishHistoryChange(channelRef.current, tool.slug);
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
    else {
      adapter.restore(record.snapshot);
      setOpen(false);
    }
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
        <DialogContent
          closeLabel={copy.close}
          className="top-0 right-0 left-auto h-svh w-[min(28rem,100%)] max-w-none translate-x-0 translate-y-0 rounded-none p-0"
        >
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
                            {getHistoryActionLabel(record.action, locale)}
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
        <DialogContent closeLabel={copy.close} className="p-5">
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
        <DialogContent closeLabel={copy.close} className="p-5">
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
        <DialogContent closeLabel={copy.close} className="p-5">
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
