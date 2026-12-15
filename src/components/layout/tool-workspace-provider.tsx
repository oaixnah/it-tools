"use client";

import {
  ArrowRight,
  BriefcaseBusiness,
  CheckCircle2,
  ChevronDown,
  Save,
  Search,
  Trash2,
  Workflow,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { Locale } from "@/lib/i18n/config";
import {
  getTool,
  getRelatedTools,
  getToolHref,
  toolCategories,
  toolRegistry,
  type RegisteredTool,
  type ToolSlug,
} from "@/lib/tools/registry";
import {
  areWorkspacePortsCompatible,
  fileHandoffMatchesPort,
  getToolHandoffKind,
  isFreshToolFileHandoff,
  isFreshToolHandoff,
  isFreshToolTextHandoff,
  mediaTypeMatches,
  workspaceHandoffLifetimeMs,
  type ToolFileHandoff,
  type ToolHandoff,
  type ToolTextHandoff,
} from "@/lib/workspace/handoff";
import {
  getSavedWorkflowRunCurrentConnection,
  getSavedWorkflowRunCurrentStep,
  getSavedWorkflowRunNextStep,
} from "@/lib/workspace/saved-workflow-run";
import {
  createWorkspaceDataStore,
  getSessionWorkspaceDataStore,
  type WorkspaceDataStore,
  type WorkspaceDraft,
  type WorkspacePreset,
} from "@/lib/workspace/workspace-data-storage";
import { searchTools } from "@/lib/tools/search";
import { cn } from "@/lib/utils";
import { useWorkspace } from "./workspace-provider";
import { useOptionalSavedWorkflowRun } from "./saved-workflow-run-provider";

const channelName = "it-tools-workspace-data-v1";
const storageSignalKey = "it-tools-workspace-data-signal-v1";
const handoffSourceGraceMs = 30_000;
export {
  isFreshToolFileHandoff,
  isFreshToolTextHandoff,
  type ToolFileHandoff,
  type ToolTextHandoff,
};

interface HandoffContextValue {
  handoff: ToolHandoff | null;
  setHandoff: (handoff: ToolHandoff | null) => void;
}

const HandoffContext = React.createContext<HandoffContextValue | null>(null);

export function ToolHandoffProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [handoff, setHandoffState] = React.useState<ToolHandoff | null>(null);
  const setHandoff = React.useCallback((next: ToolHandoff | null) => {
    setHandoffState(isFreshToolHandoff(next) ? next : null);
  }, []);
  React.useEffect(() => {
    if (!handoff) return;
    const remaining =
      workspaceHandoffLifetimeMs - (Date.now() - handoff.createdAt);
    const timer = window.setTimeout(
      () =>
        setHandoffState((current) => (current === handoff ? null : current)),
      Math.max(0, remaining),
    );
    return () => window.clearTimeout(timer);
  }, [handoff]);
  return (
    <HandoffContext.Provider value={{ handoff, setHandoff }}>
      {children}
    </HandoffContext.Provider>
  );
}

export function useToolHandoffSender() {
  const context = React.useContext(HandoffContext);
  if (!context) {
    throw new Error("useToolHandoffSender requires ToolHandoffProvider");
  }
  return context.setHandoff;
}

interface RegisteredTextField {
  id: string;
  readOnly: boolean;
  persistable?: boolean;
  value: string;
  apply: (value: string) => void;
}

export interface ToolWorkspaceFile {
  blob: Blob;
  fileName: string;
  mediaType: string;
}

interface RegisteredFileField {
  id: string;
  portId: string;
  readOnly: boolean;
  value: ToolWorkspaceFile | null;
  apply: (file: File) => void;
}

export interface ToolPresetAdapter {
  kind: string;
  version: number;
  capture: () => unknown;
  apply: (state: unknown) => boolean;
}

export interface ToolWorkspaceAdapter {
  version: 1;
  captureDraft: () => string | null;
  restoreDraft: (text: string) => boolean;
  capturePreset: () => {
    kind: string;
    adapterVersion: number;
    state: unknown;
  } | null;
  applyPreset: (preset: WorkspacePreset) => boolean;
  getTransferOutput: () => ToolHandoff | null;
  applyHandoff: (handoff: ToolHandoff) => boolean;
}

interface ToolWorkspaceContextValue {
  registerTextField: (field: RegisteredTextField) => () => void;
  updateTextField: (id: string, value: string) => void;
  registerFileField: (field: RegisteredFileField) => () => void;
  updateFileField: (id: string, value: ToolWorkspaceFile | null) => void;
  registerPresetAdapter: (adapter: ToolPresetAdapter) => () => void;
  openWorkspace: () => void;
  openLabel: string;
}

const ToolWorkspaceContext =
  React.createContext<ToolWorkspaceContextValue | null>(null);

const detachedWorkspaceContext: ToolWorkspaceContextValue = {
  registerTextField: () => () => {},
  updateTextField: () => {},
  registerFileField: () => () => {},
  updateFileField: () => {},
  registerPresetAdapter: () => () => {},
  openWorkspace: () => {},
  openLabel: "Open continuous workspace",
};

interface ToolWorkflowActionContextValue {
  hasTransferOutput: boolean;
  sendNext: () => void;
  navigateToTool: (toolSlug: ToolSlug) => void;
}

const ToolWorkflowActionContext =
  React.createContext<ToolWorkflowActionContextValue | null>(null);

function randomId() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
}

function workspaceCopy(locale: Locale) {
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

export function ToolWorkspaceProvider({
  tool,
  locale,
  children,
}: {
  tool: RegisteredTool;
  locale: Locale;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const { state: workspaceState } = useWorkspace();
  const workflowRunContext = useOptionalSavedWorkflowRun();
  const handoffContext = React.useContext(HandoffContext);
  if (!handoffContext)
    throw new Error("ToolWorkspaceProvider requires ToolHandoffProvider");
  const copy = workspaceCopy(locale);
  const persistenceEnabled =
    !("persistence" in tool.workspace) ||
    tool.workspace.persistence !== "disabled";
  const fieldsRef = React.useRef(new Map<string, RegisteredTextField>());
  const fileFieldsRef = React.useRef(new Map<string, RegisteredFileField>());
  const presetAdapterRef = React.useRef<ToolPresetAdapter | null>(null);
  const storeRef = React.useRef<WorkspaceDataStore | null>(null);
  const channelRef = React.useRef<BroadcastChannel | null>(null);
  const hydratedDraftRef = React.useRef(false);
  const suppressedDraftTextRef = React.useRef<string | null>(null);
  const [revision, setRevision] = React.useState(0);
  const [ready, setReady] = React.useState(false);
  const [persistent, setPersistent] = React.useState(false);
  const [draftEnabled, setDraftEnabledState] = React.useState(false);
  const [draft, setDraft] = React.useState<WorkspaceDraft | undefined>();
  const [presets, setPresets] = React.useState<WorkspacePreset[]>([]);
  const [open, setOpen] = React.useState(false);
  const [confirmEnable, setConfirmEnable] = React.useState(false);
  const [confirmOverwrite, setConfirmOverwrite] = React.useState(false);
  const [presetName, setPresetName] = React.useState("");
  const [activeTab, setActiveTab] = React.useState<
    "continue" | "draft" | "preset"
  >("continue");
  const [targetQuery, setTargetQuery] = React.useState("");
  const [allTargetsOpen, setAllTargetsOpen] = React.useState(false);

  const primaryInput = [...fieldsRef.current.values()].find(
    (field) => !field.readOnly,
  );
  const primaryOutput = [...fieldsRef.current.values()].find(
    (field) => field.readOnly && field.value.length > 0,
  );
  const primaryFileInput = [...fileFieldsRef.current.values()].find(
    (field) => !field.readOnly,
  );
  const primaryFileOutput = [...fileFieldsRef.current.values()].find(
    (field) => field.readOnly && field.value,
  );

  const refresh = React.useCallback(async () => {
    const store = storeRef.current;
    if (!store) return;
    const [nextDraft, nextSetting, nextPresets] = await Promise.all([
      store.getDraft(tool.slug),
      store.getSetting(tool.slug),
      store.listPresets(tool.slug),
    ]);
    setDraft(nextDraft);
    setDraftEnabledState(nextSetting?.enabled ?? false);
    setPresets(nextPresets);
  }, [tool.slug]);

  React.useEffect(() => {
    let active = true;
    void (async () => {
      const store =
        tool.sensitivity === "secret"
          ? getSessionWorkspaceDataStore()
          : await createWorkspaceDataStore();
      if (!active) {
        store.close();
        return;
      }
      storeRef.current = store;
      setPersistent(store.persistent && tool.sensitivity !== "secret");
      await refresh();
      if (active) setReady(true);
      if (store.persistent && typeof BroadcastChannel !== "undefined") {
        const channel = new BroadcastChannel(channelName);
        channel.onmessage = (event) => {
          if (event.data?.toolSlug === tool.slug) void refresh();
        };
        channelRef.current = channel;
      }
    })();
    return () => {
      active = false;
      channelRef.current?.close();
      channelRef.current = null;
      if (storeRef.current?.persistent) storeRef.current.close();
      storeRef.current = null;
    };
  }, [refresh, tool.sensitivity, tool.slug]);

  React.useEffect(() => {
    function handleStorage(event: StorageEvent) {
      if (event.key !== storageSignalKey || !event.newValue) return;
      try {
        const signal = JSON.parse(event.newValue) as { toolSlug?: unknown };
        if (signal.toolSlug === tool.slug) void refresh();
      } catch {
        // Ignore malformed coordination signals; they never contain tool data.
      }
    }
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, [refresh, tool.slug]);

  const broadcast = React.useCallback(() => {
    channelRef.current?.postMessage({ toolSlug: tool.slug });
    try {
      window.localStorage.setItem(
        storageSignalKey,
        JSON.stringify({ toolSlug: tool.slug, nonce: randomId() }),
      );
    } catch {
      // BroadcastChannel or the in-memory state still handles local updates.
    }
  }, [tool.slug]);

  const registerTextField = React.useCallback((field: RegisteredTextField) => {
    fieldsRef.current.set(field.id, field);
    setRevision((value) => value + 1);
    return () => {
      fieldsRef.current.delete(field.id);
      setRevision((value) => value + 1);
    };
  }, []);

  const updateTextField = React.useCallback((id: string, value: string) => {
    const field = fieldsRef.current.get(id);
    if (field) field.value = value;
    setRevision((current) => current + 1);
  }, []);

  const registerFileField = React.useCallback((field: RegisteredFileField) => {
    fileFieldsRef.current.set(field.id, field);
    setRevision((value) => value + 1);
    return () => {
      fileFieldsRef.current.delete(field.id);
      setRevision((value) => value + 1);
    };
  }, []);

  const updateFileField = React.useCallback(
    (id: string, value: ToolWorkspaceFile | null) => {
      const field = fileFieldsRef.current.get(id);
      if (field) field.value = value;
      setRevision((current) => current + 1);
    },
    [],
  );

  const registerPresetAdapter = React.useCallback(
    (adapter: ToolPresetAdapter) => {
      presetAdapterRef.current = adapter;
      setRevision((value) => value + 1);
      return () => {
        if (presetAdapterRef.current === adapter)
          presetAdapterRef.current = null;
        setRevision((value) => value + 1);
      };
    },
    [],
  );

  const adapter = React.useMemo<ToolWorkspaceAdapter>(
    () => ({
      version: 1,
      captureDraft: () =>
        primaryInput && primaryInput.persistable !== false
          ? primaryInput.value
          : null,
      restoreDraft: (text) => {
        if (!primaryInput || primaryInput.persistable === false) return false;
        primaryInput.apply(text);
        return true;
      },
      capturePreset: () => {
        const preset = presetAdapterRef.current;
        return preset
          ? {
              kind: preset.kind,
              adapterVersion: preset.version,
              state: preset.capture(),
            }
          : null;
      },
      applyPreset: (preset) => {
        const current = presetAdapterRef.current;
        return Boolean(
          current &&
          current.kind === preset.kind &&
          current.version === preset.adapterVersion &&
          current.apply(preset.state),
        );
      },
      getTransferOutput: () => {
        if (primaryFileOutput?.value) {
          const value = primaryFileOutput.value;
          const outputPort = tool.workspace.ports.find(
            (port) =>
              port.id === primaryFileOutput.portId &&
              port.direction === "output" &&
              port.kind === "file",
          );
          if (
            !outputPort ||
            (outputPort.maxBytes !== undefined &&
              value.blob.size > outputPort.maxBytes) ||
            !(outputPort.mediaTypes ?? []).some((mediaType) =>
              mediaTypeMatches(mediaType, value.mediaType),
            )
          ) {
            return null;
          }
          const file = new File([value.blob], value.fileName, {
            type: value.mediaType,
            lastModified: Date.now(),
          });
          return {
            version: 1,
            kind: "file",
            sourceTool: tool.slug,
            outputPortId: outputPort.id,
            file,
            mediaType: value.mediaType,
            createdAt: Date.now(),
          };
        }
        return primaryOutput
          ? {
              version: 1,
              sourceTool: tool.slug,
              outputPortId: "primary-text-output",
              text: primaryOutput.value,
              format: tool.workspace.ports.find(
                (port) => port.direction === "output" && port.kind === "text",
              )?.format,
              createdAt: Date.now(),
            }
          : null;
      },
      applyHandoff: (value) => {
        if (isFreshToolTextHandoff(value)) {
          if (!primaryInput) return false;
          primaryInput.apply(value.text);
          return true;
        }
        if (isFreshToolFileHandoff(value)) {
          const inputPort = tool.workspace.ports.find(
            (port) =>
              port.id === primaryFileInput?.portId &&
              port.direction === "input" &&
              port.kind === "file",
          );
          if (
            !primaryFileInput ||
            !inputPort ||
            !fileHandoffMatchesPort(value, inputPort)
          ) {
            return false;
          }
          primaryFileInput.apply(value.file);
          return true;
        }
        return false;
      },
    }),
    [
      primaryFileInput,
      primaryFileOutput,
      primaryInput,
      primaryOutput,
      revision,
      tool.slug,
      tool.workspace.ports,
    ],
  );

  const pendingHandoff = handoffContext.handoff;
  const pendingTextHandoff = Boolean(
    pendingHandoff &&
    pendingHandoff.sourceTool !== tool.slug &&
    isFreshToolHandoff(pendingHandoff) &&
    getToolHandoffKind(pendingHandoff) === "text" &&
    primaryInput,
  );

  React.useEffect(() => {
    if (!ready || !draftEnabled || !primaryInput) return;
    if (hydratedDraftRef.current) return;
    if (pendingTextHandoff) return;
    hydratedDraftRef.current = true;
    if (primaryInput.persistable === false) return;
    if (primaryInput.value.length > 0) return;
    if (!draft || draft.adapterVersion !== adapter.version) return;
    adapter.restoreDraft(draft.text);
  }, [adapter, draft, draftEnabled, pendingTextHandoff, primaryInput, ready]);

  React.useEffect(() => {
    if (
      !ready ||
      !draftEnabled ||
      !primaryInput ||
      primaryInput.persistable === false
    )
      return;
    const text = primaryInput.value;
    if (suppressedDraftTextRef.current === text) return;
    suppressedDraftTextRef.current = null;
    if (draft?.text === text) return;
    const timer = window.setTimeout(() => {
      if (suppressedDraftTextRef.current === text) return;
      void storeRef.current
        ?.writeDraft({
          toolSlug: tool.slug,
          adapterVersion: adapter.version,
          text,
          updatedAt: Date.now(),
        })
        .then((result) => {
          if (!result?.ok) {
            if (result?.reason === "too-large") toast.error(copy.tooLarge);
            return;
          }
          setDraft(result.draft);
          broadcast();
        });
    }, 600);
    return () => window.clearTimeout(timer);
  }, [
    adapter.version,
    broadcast,
    copy.tooLarge,
    draft?.text,
    draftEnabled,
    primaryInput?.value,
    ready,
    revision,
    tool.slug,
  ]);

  function markWorkflowHandoffAccepted(value: ToolHandoff) {
    const run = workflowRunContext?.run;
    if (!workflowRunContext || !run) return;
    const current = getSavedWorkflowRunCurrentStep(run);
    const next = getSavedWorkflowRunNextStep(run);
    const connection = getSavedWorkflowRunCurrentConnection(run);
    if (
      current?.toolSlug !== value.sourceTool ||
      next?.toolSlug !== tool.slug ||
      value.outputPortId !== connection?.outputPortId
    ) {
      return;
    }
    workflowRunContext.advanceRun();
  }

  function acceptHandoff(value: ToolHandoff) {
    const kind = getToolHandoffKind(value);
    if (!adapter.applyHandoff(value)) {
      toast.error(copy.incompatible);
      handoffContext!.setHandoff(null);
      setConfirmOverwrite(false);
      return false;
    }
    if (kind === "text") hydratedDraftRef.current = true;
    handoffContext!.setHandoff(null);
    setConfirmOverwrite(false);
    markWorkflowHandoffAccepted(value);
    return true;
  }

  React.useEffect(() => {
    if (!pendingHandoff) {
      setConfirmOverwrite(false);
      return;
    }
    if (!ready) return;
    if (pendingHandoff.sourceTool === tool.slug) {
      const elapsed = Date.now() - pendingHandoff.createdAt;
      if (elapsed >= handoffSourceGraceMs) {
        handoffContext.setHandoff(null);
        return;
      }
      const timer = window.setTimeout(
        () => handoffContext.setHandoff(null),
        handoffSourceGraceMs - elapsed,
      );
      return () => window.clearTimeout(timer);
    }
    if (!isFreshToolHandoff(pendingHandoff)) {
      handoffContext.setHandoff(null);
      return;
    }
    const kind = getToolHandoffKind(pendingHandoff);
    const target = kind === "file" ? primaryFileInput : primaryInput;
    if (!target) return;
    const occupied =
      kind === "file"
        ? Boolean(primaryFileInput?.value)
        : Boolean(primaryInput?.value.length);
    if (!occupied) {
      acceptHandoff(pendingHandoff);
    } else {
      setConfirmOverwrite(true);
    }
  }, [
    adapter,
    copy.incompatible,
    handoffContext,
    pendingHandoff,
    primaryFileInput,
    primaryInput,
    ready,
    tool.slug,
  ]);

  async function setDraftEnabled(enabled: boolean) {
    await storeRef.current?.setSetting({ toolSlug: tool.slug, enabled });
    setDraftEnabledState(enabled);
    broadcast();
  }

  async function deleteDraft() {
    suppressedDraftTextRef.current = primaryInput?.value ?? null;
    await storeRef.current?.deleteDraft(tool.slug);
    setDraft(undefined);
    broadcast();
  }

  async function savePreset() {
    const captured = adapter.capturePreset();
    if (!captured || !storeRef.current) return;
    const normalized = presetName.trim();
    const existing = presets.find(
      (item) => item.name.toLowerCase() === normalized.toLowerCase(),
    );
    const result = await storeRef.current.writePreset({
      id: existing?.id ?? randomId(),
      toolSlug: tool.slug,
      name: normalized,
      kind: captured.kind,
      adapterVersion: captured.adapterVersion,
      state: captured.state,
      updatedAt: Date.now(),
    });
    if (!result.ok) {
      toast.error(copy.presetError);
      return;
    }
    setPresetName("");
    await refresh();
    broadcast();
  }

  async function removePreset(id: string) {
    await storeRef.current?.removePreset(id);
    await refresh();
    broadcast();
  }

  function navigateToTool(target: ToolSlug) {
    const href = getToolHref(locale, target);
    if (document.querySelector("[data-offline-tool-shell]")) {
      window.history.pushState({}, "", href);
      window.dispatchEvent(new PopStateEvent("popstate"));
      return;
    }
    router.push(href);
  }

  function sendTo(target: ToolSlug) {
    const value = adapter.getTransferOutput();
    if (!value) {
      toast.error(copy.noOutput);
      return;
    }
    handoffContext!.setHandoff(value);
    setOpen(false);
    navigateToTool(target);
  }

  const activeOutputPort = primaryFileOutput?.value
    ? tool.workspace.ports.find(
        (port) =>
          port.id === primaryFileOutput.portId &&
          port.direction === "output" &&
          port.kind === "file",
      )
    : primaryOutput
      ? tool.workspace.ports.find(
          (port) => port.direction === "output" && port.kind === "text",
        )
      : undefined;
  const hasTransferOutput = Boolean(activeOutputPort);
  const activeRun = workflowRunContext?.run ?? null;
  const workflowCurrentStep = activeRun
    ? getSavedWorkflowRunCurrentStep(activeRun)
    : null;
  const workflowNextStep = activeRun
    ? getSavedWorkflowRunNextStep(activeRun)
    : null;
  const workflowConnection = activeRun
    ? getSavedWorkflowRunCurrentConnection(activeRun)
    : null;
  const hasWorkflowTransferOutput = Boolean(
    workflowCurrentStep?.toolSlug === tool.slug &&
    workflowNextStep &&
    primaryOutput &&
    activeOutputPort?.kind === "text" &&
    activeOutputPort.id === workflowConnection?.outputPortId,
  );

  function sendWorkflowNext() {
    if (
      !workflowRunContext ||
      !activeRun ||
      workflowCurrentStep?.toolSlug !== tool.slug ||
      !workflowNextStep ||
      !workflowConnection
    ) {
      return;
    }
    const value = adapter.getTransferOutput();
    if (
      !value ||
      !isFreshToolTextHandoff(value) ||
      value.outputPortId !== workflowConnection.outputPortId
    ) {
      toast.error(copy.noOutput);
      return;
    }
    handoffContext!.setHandoff(value);
    navigateToTool(workflowNextStep.toolSlug);
  }
  const compatibleTargets = toolRegistry.filter(
    (candidate) =>
      candidate.slug !== tool.slug &&
      Boolean(activeOutputPort) &&
      candidate.workspace.ports.some(
        (port) =>
          port.primary &&
          areWorkspacePortsCompatible(activeOutputPort!, port) &&
          (!primaryFileOutput?.value ||
            port.kind !== "file" ||
            port.maxBytes === undefined ||
            primaryFileOutput.value.blob.size <= port.maxBytes),
      ),
  );
  const compatibleSlugs = new Set(
    compatibleTargets.map((target) => target.slug),
  );
  const recommendedTargets = getRelatedTools(tool).filter((target) =>
    compatibleSlugs.has(target.slug),
  );
  const recommendedSlugs = new Set(
    recommendedTargets.map((target) => target.slug),
  );
  const recentTargets = workspaceState.recent
    .map((item) =>
      toolRegistry.find((candidate) => candidate.slug === item.slug),
    )
    .filter((candidate): candidate is RegisteredTool =>
      Boolean(
        candidate &&
        compatibleSlugs.has(candidate.slug) &&
        !recommendedSlugs.has(candidate.slug),
      ),
    )
    .slice(0, 6);
  const filteredTargets = targetQuery.trim()
    ? searchTools(targetQuery, locale).filter((target) =>
        compatibleSlugs.has(target.slug),
      )
    : [];

  const openWorkspace = React.useCallback(() => {
    setTargetQuery("");
    setAllTargetsOpen(false);
    setActiveTab(
      hasTransferOutput
        ? "continue"
        : persistenceEnabled
          ? "draft"
          : "continue",
    );
    setOpen(true);
  }, [hasTransferOutput, persistenceEnabled]);

  const context = React.useMemo(
    () => ({
      registerTextField,
      updateTextField,
      registerFileField,
      updateFileField,
      registerPresetAdapter,
      openWorkspace,
      openLabel: copy.open,
    }),
    [
      copy.open,
      openWorkspace,
      registerFileField,
      registerPresetAdapter,
      registerTextField,
      updateFileField,
      updateTextField,
    ],
  );

  const workflowActionContext = {
    hasTransferOutput: hasWorkflowTransferOutput,
    sendNext: sendWorkflowNext,
    navigateToTool,
  };

  return (
    <ToolWorkspaceContext.Provider value={context}>
      <ToolWorkflowActionContext.Provider value={workflowActionContext}>
        {children}
      </ToolWorkflowActionContext.Provider>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          closeLabel={copy.close}
          className="max-h-[min(42rem,90svh)] overflow-y-auto p-5 sm:max-w-xl"
        >
          <DialogTitle className="flex items-center gap-2">
            <BriefcaseBusiness className="size-4" />
            {copy.title}
          </DialogTitle>
          <DialogDescription>
            {persistenceEnabled ? copy.description : copy.transferDescription}
          </DialogDescription>

          <div
            className="mt-4 grid grid-cols-3 rounded-md border p-1"
            role="tablist"
            aria-label={copy.title}
          >
            <Button
              role="tab"
              aria-selected={activeTab === "continue"}
              variant={activeTab === "continue" ? "secondary" : "ghost"}
              size="sm"
              onClick={() => setActiveTab("continue")}
            >
              {copy.continueTab}
            </Button>
            {persistenceEnabled ? (
              <>
                <Button
                  role="tab"
                  aria-selected={activeTab === "draft"}
                  variant={activeTab === "draft" ? "secondary" : "ghost"}
                  size="sm"
                  onClick={() => setActiveTab("draft")}
                >
                  {copy.draftTab}
                </Button>
                <Button
                  role="tab"
                  aria-selected={activeTab === "preset"}
                  variant={activeTab === "preset" ? "secondary" : "ghost"}
                  size="sm"
                  onClick={() => setActiveTab("preset")}
                >
                  {copy.presetTab}
                </Button>
              </>
            ) : null}
          </div>

          {persistenceEnabled && activeTab === "draft" ? (
            <section className="mt-3 rounded-md border p-3" role="tabpanel">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-sm font-medium">{copy.draft}</h3>
                  <p className="text-muted-foreground mt-1 text-xs">
                    {draftEnabled ? copy.draftOn : copy.draftOff} ·{" "}
                    {persistent ? copy.local : copy.session}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant={draftEnabled ? "outline" : "default"}
                  disabled={!ready || !primaryInput}
                  onClick={() => {
                    if (draftEnabled) void setDraftEnabled(false);
                    else if (tool.sensitivity === "normal")
                      void setDraftEnabled(true);
                    else setConfirmEnable(true);
                  }}
                >
                  {draftEnabled ? copy.disableDraft : copy.enableDraft}
                </Button>
              </div>
              {draft ? (
                <Button
                  className="mt-3"
                  size="sm"
                  variant="ghost"
                  onClick={() => void deleteDraft()}
                >
                  <Trash2 />
                  {copy.deleteDraft}
                </Button>
              ) : null}
            </section>
          ) : null}

          {persistenceEnabled && activeTab === "preset" ? (
            <section className="mt-3 rounded-md border p-3" role="tabpanel">
              <h3 className="text-sm font-medium">{copy.preset}</h3>
              {presetAdapterRef.current ? (
                <>
                  <div className="mt-3 flex gap-2">
                    <Input
                      value={presetName}
                      maxLength={60}
                      placeholder={copy.presetName}
                      onChange={(event) => setPresetName(event.target.value)}
                    />
                    <Button
                      size="sm"
                      disabled={!presetName.trim()}
                      onClick={() => void savePreset()}
                    >
                      <Save />
                      {copy.savePreset}
                    </Button>
                  </div>
                  <ul className="mt-3 space-y-2">
                    {presets.map((preset) => (
                      <li
                        key={preset.id}
                        className="bg-muted/40 flex items-center justify-between gap-2 rounded-md px-2 py-1.5 text-xs"
                      >
                        <span className="truncate">{preset.name}</span>
                        <div className="flex gap-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              if (!adapter.applyPreset(preset))
                                toast.error(copy.incompatible);
                            }}
                          >
                            {copy.applyPreset}
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="size-7"
                            aria-label={copy.removePreset}
                            onClick={() => void removePreset(preset.id)}
                          >
                            <Trash2 />
                          </Button>
                        </div>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <p className="text-muted-foreground mt-2 text-xs">
                  {copy.noPreset}
                </p>
              )}
            </section>
          ) : null}

          {activeTab === "continue" ? (
            <section className="mt-3 rounded-md border p-3" role="tabpanel">
              <h3 className="text-sm font-medium">
                {activeOutputPort?.kind === "file" ? copy.sendFile : copy.send}
              </h3>
              {!hasTransferOutput ? (
                <p className="text-muted-foreground mt-2 text-xs">
                  {copy.noOutput}
                </p>
              ) : null}
              {primaryFileOutput?.value ? (
                <div className="bg-muted/40 mt-3 rounded-md border px-3 py-2">
                  <p className="text-muted-foreground text-[10px] font-semibold tracking-wide uppercase">
                    {copy.fileSummary}
                  </p>
                  <p className="mt-1 truncate font-mono text-xs">
                    {primaryFileOutput.value.fileName}
                  </p>
                  <p className="text-muted-foreground mt-1 text-[11px]">
                    {primaryFileOutput.value.mediaType} ·{" "}
                    {primaryFileOutput.value.blob.size.toLocaleString(
                      locale === "zh" ? "zh-CN" : "en",
                    )}{" "}
                    bytes · {copy.fileMemory}
                  </p>
                </div>
              ) : null}
              <div className="relative mt-3">
                <Search className="text-muted-foreground pointer-events-none absolute top-2.5 left-2.5 size-3.5" />
                <Input
                  value={targetQuery}
                  onChange={(event) => setTargetQuery(event.target.value)}
                  placeholder={copy.searchTarget}
                  aria-label={copy.searchTarget}
                  className="pl-8"
                />
              </div>

              {targetQuery.trim() ? (
                filteredTargets.length > 0 ? (
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {filteredTargets.map((target) => (
                      <Button
                        key={target.slug}
                        variant="outline"
                        size="sm"
                        disabled={!hasTransferOutput}
                        className="justify-between"
                        onClick={() => sendTo(target.slug)}
                      >
                        <span className="truncate">{target.name[locale]}</span>
                        <ArrowRight />
                      </Button>
                    ))}
                  </div>
                ) : (
                  <p className="text-muted-foreground mt-3 text-xs">
                    {copy.noTargets}
                  </p>
                )
              ) : (
                <>
                  {recommendedTargets.length > 0 ? (
                    <div className="mt-3">
                      <h4 className="text-muted-foreground mb-2 text-[10px] font-semibold tracking-wide uppercase">
                        {copy.recommended}
                      </h4>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {recommendedTargets.map((target) => (
                          <Button
                            key={target.slug}
                            variant="outline"
                            size="sm"
                            disabled={!hasTransferOutput}
                            className="justify-between"
                            onClick={() => sendTo(target.slug)}
                          >
                            <span className="truncate">
                              {target.name[locale]}
                            </span>
                            <ArrowRight />
                          </Button>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {recentTargets.length > 0 ? (
                    <div className="mt-4">
                      <h4 className="text-muted-foreground mb-2 text-[10px] font-semibold tracking-wide uppercase">
                        {copy.recent}
                      </h4>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {recentTargets.map((target) => (
                          <Button
                            key={target.slug}
                            variant="outline"
                            size="sm"
                            disabled={!hasTransferOutput}
                            className="justify-between"
                            onClick={() => sendTo(target.slug)}
                          >
                            <span className="truncate">
                              {target.name[locale]}
                            </span>
                            <ArrowRight />
                          </Button>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  <div className="mt-4 rounded-md border">
                    <button
                      type="button"
                      className="hover:bg-accent/50 flex w-full items-center gap-2 px-2.5 py-2 text-left text-xs font-medium"
                      aria-expanded={allTargetsOpen}
                      onClick={() => setAllTargetsOpen((current) => !current)}
                    >
                      <ChevronDown
                        className={cn(
                          "size-3.5 -rotate-90 transition-transform",
                          allTargetsOpen && "rotate-0",
                        )}
                      />
                      <span className="flex-1">{copy.allTargets}</span>
                      <span className="text-muted-foreground font-mono text-[10px]">
                        {compatibleTargets.length}
                      </span>
                    </button>
                    {allTargetsOpen ? (
                      <div className="space-y-4 border-t p-2.5">
                        {Object.entries(toolCategories).map(
                          ([category, definition]) => {
                            const targets = compatibleTargets.filter(
                              (candidate) => candidate.category === category,
                            );
                            if (targets.length === 0) return null;
                            return (
                              <div key={category}>
                                <h4 className="text-muted-foreground mb-2 text-[10px] font-semibold tracking-wide uppercase">
                                  {definition.name[locale]}
                                </h4>
                                <div className="grid gap-2 sm:grid-cols-2">
                                  {targets.map((target) => (
                                    <Button
                                      key={target.slug}
                                      variant="outline"
                                      size="sm"
                                      disabled={!hasTransferOutput}
                                      className="justify-between"
                                      onClick={() => sendTo(target.slug)}
                                    >
                                      <span className="truncate">
                                        {target.name[locale]}
                                      </span>
                                      <ArrowRight />
                                    </Button>
                                  ))}
                                </div>
                              </div>
                            );
                          },
                        )}
                      </div>
                    ) : null}
                  </div>
                </>
              )}
            </section>
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog
        open={persistenceEnabled && confirmEnable}
        onOpenChange={setConfirmEnable}
      >
        <DialogContent closeLabel={copy.close} className="p-5">
          <DialogTitle>{copy.confirmTitle}</DialogTitle>
          <DialogDescription className="mt-2">
            {copy.confirmDescription}
          </DialogDescription>
          <div className="mt-5 flex justify-end gap-2">
            <DialogClose asChild>
              <Button variant="outline">{copy.cancel}</Button>
            </DialogClose>
            <Button
              onClick={() => {
                setConfirmEnable(false);
                void setDraftEnabled(true);
              }}
            >
              {copy.confirm}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog
        open={confirmOverwrite}
        onOpenChange={(next) => {
          setConfirmOverwrite(next);
          if (!next) handoffContext!.setHandoff(null);
        }}
      >
        <DialogContent closeLabel={copy.close} className="p-5">
          <DialogTitle>{copy.overwriteTitle}</DialogTitle>
          <DialogDescription className="mt-2">
            {handoffContext.handoff &&
            getToolHandoffKind(handoffContext.handoff) === "file"
              ? copy.overwriteFileDescription
              : copy.overwriteDescription}
          </DialogDescription>
          <div className="mt-5 flex justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setConfirmOverwrite(false);
                handoffContext.setHandoff(null);
              }}
            >
              {copy.discard}
            </Button>
            <Button
              onClick={() => {
                if (handoffContext!.handoff)
                  acceptHandoff(handoffContext!.handoff);
                else setConfirmOverwrite(false);
              }}
            >
              {copy.replace}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </ToolWorkspaceContext.Provider>
  );
}

function workflowRunCopy(locale: Locale) {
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

export function ToolWorkflowRunBar({
  tool,
  locale,
}: {
  tool: RegisteredTool;
  locale: Locale;
}) {
  const runContext = useOptionalSavedWorkflowRun();
  const workflowAction = React.useContext(ToolWorkflowActionContext);
  const run = runContext?.run;
  if (!run || !workflowAction) return null;
  const copy = workflowRunCopy(locale);
  const current = getSavedWorkflowRunCurrentStep(run);
  const next = getSavedWorkflowRunNextStep(run);
  const currentTool = getTool(current.toolSlug)!;
  const nextTool = next ? getTool(next.toolSlug)! : null;
  const isExpectedTool = current.toolSlug === tool.slug;
  const remaining = run.steps.length - current.index - 1;

  return (
    <section
      className="bg-primary/5 flex min-w-0 flex-wrap items-center gap-2 border-b px-3 py-2 sm:px-4"
      aria-label={`${copy.region}: ${run.name}`}
      aria-live="polite"
    >
      <Workflow className="text-primary size-4 shrink-0" />
      <span className="max-w-56 min-w-0 truncate text-xs font-semibold">
        {run.name}
      </span>
      <Badge variant="outline">
        {copy.step(current.index + 1, run.steps.length)}
      </Badge>
      {isExpectedTool ? (
        <span className="text-muted-foreground min-w-0 flex-1 truncate text-[11px]">
          {nextTool
            ? `${copy.next}: ${nextTool.name[locale]} · ${copy.remaining(remaining)}`
            : copy.remaining(0)}
        </span>
      ) : (
        <span className="text-muted-foreground min-w-0 flex-1 truncate text-[11px]">
          {copy.paused}
        </span>
      )}

      {isExpectedTool ? (
        nextTool ? (
          <Button
            size="sm"
            variant="outline"
            disabled={!workflowAction.hasTransferOutput}
            title={workflowAction.hasTransferOutput ? undefined : copy.generate}
            onClick={workflowAction.sendNext}
          >
            <ArrowRight />
            {copy.sendTo(nextTool.name[locale])}
          </Button>
        ) : (
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              runContext.finishRun();
              toast.success(copy.finished);
            }}
          >
            <CheckCircle2 />
            {copy.finish}
          </Button>
        )
      ) : (
        <Button
          size="sm"
          variant="outline"
          onClick={() => workflowAction.navigateToTool(current.toolSlug)}
        >
          <ArrowRight className="rotate-180" />
          {copy.returnTo(currentTool.name[locale])}
        </Button>
      )}
      <Button
        size="icon"
        variant="ghost"
        className="size-8"
        aria-label={copy.cancel}
        onClick={runContext.finishRun}
      >
        <X />
      </Button>
    </section>
  );
}

export function ToolWorkspaceButton({
  labeled = false,
}: {
  labeled?: boolean;
}) {
  const context = React.useContext(ToolWorkspaceContext);
  if (!context) return null;
  return (
    <Button
      type="button"
      variant="ghost"
      size={labeled ? "sm" : "icon"}
      className={labeled ? "w-full justify-start" : "size-8"}
      aria-label={context.openLabel}
      onClick={context.openWorkspace}
    >
      <BriefcaseBusiness />
      {labeled ? context.openLabel : null}
    </Button>
  );
}

export function useToolWorkspaceTextField(field: RegisteredTextField) {
  const context =
    React.useContext(ToolWorkspaceContext) ?? detachedWorkspaceContext;
  React.useEffect(
    () => context.registerTextField(field),
    [context, field.id, field.readOnly, field.persistable, field.apply],
  );
  React.useEffect(
    () => context.updateTextField(field.id, field.value),
    [context, field.id, field.value],
  );
}

function useToolWorkspaceFileField(field: RegisteredFileField) {
  const context =
    React.useContext(ToolWorkspaceContext) ?? detachedWorkspaceContext;
  React.useEffect(
    () => context.registerFileField(field),
    [context, field.id, field.portId, field.readOnly, field.apply],
  );
  React.useEffect(
    () => context.updateFileField(field.id, field.value),
    [context, field.id, field.value],
  );
}

export function useToolPresetAdapter(adapter: ToolPresetAdapter) {
  const context =
    React.useContext(ToolWorkspaceContext) ?? detachedWorkspaceContext;
  const adapterRef = React.useRef(adapter);
  adapterRef.current = adapter;
  React.useEffect(
    () =>
      context.registerPresetAdapter({
        kind: adapter.kind,
        version: adapter.version,
        capture: () => adapterRef.current.capture(),
        apply: (state) => adapterRef.current.apply(state),
      }),
    [adapter.kind, adapter.version, context],
  );
}

export function useToolTextOutput(value: string) {
  const id = React.useId();
  const apply = React.useCallback(() => {}, []);
  useToolWorkspaceTextField({
    id,
    readOnly: true,
    persistable: false,
    value,
    apply,
  });
}

export function useToolFileInput(
  value: File | null,
  apply: (file: File) => void,
  portId = "primary-file",
) {
  const id = React.useId();
  const applyRef = React.useRef(apply);
  applyRef.current = apply;
  const stableApply = React.useCallback(
    (file: File) => applyRef.current(file),
    [],
  );
  const workspaceValue = React.useMemo<ToolWorkspaceFile | null>(
    () =>
      value
        ? {
            blob: value,
            fileName: value.name,
            mediaType: value.type || "application/octet-stream",
          }
        : null,
    [value],
  );
  useToolWorkspaceFileField({
    id,
    portId,
    readOnly: false,
    value: workspaceValue,
    apply: stableApply,
  });
}

export function useToolFileOutput(
  value: ToolWorkspaceFile | null,
  portId = "primary-file-output",
) {
  const id = React.useId();
  const apply = React.useCallback(() => {}, []);
  const workspaceValue = React.useMemo<ToolWorkspaceFile | null>(
    () =>
      value
        ? {
            blob: value.blob,
            fileName: value.fileName,
            mediaType: value.mediaType,
          }
        : null,
    [value?.blob, value?.fileName, value?.mediaType],
  );
  useToolWorkspaceFileField({
    id,
    portId,
    readOnly: true,
    value: workspaceValue,
    apply,
  });
}
