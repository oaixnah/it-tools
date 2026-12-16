"use client";

import { useRouter } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";

import type { Locale } from "@/lib/i18n/config";
import {
  getRelatedTools,
  getToolHref,
  toolRegistry,
  type RegisteredTool,
  type ToolSlug,
} from "@/lib/tools/registry";
import { searchTools } from "@/lib/tools/search";
import {
  openWorkspaceDataTransport,
  publishWorkspaceDataChange,
  subscribeWorkspaceDataSignal,
  type CrossTabTransport,
  type ToolSignalMessage,
} from "@/lib/workspace/cross-tab";
import {
  areWorkspacePortsCompatible,
  fileHandoffMatchesPort,
  getToolHandoffKind,
  isFreshToolFileHandoff,
  isFreshToolHandoff,
  isFreshToolTextHandoff,
  mediaTypeMatches,
  type ToolHandoff,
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
import { useOptionalSavedWorkflowRun } from "../saved-workflow-run-provider";
import { useWorkspace } from "../workspace-preference-provider";
import { ToolWorkspaceContext, ToolWorkflowActionContext } from "./contexts";
import { workspaceCopy } from "./copy";
import { HandoffContext } from "./handoff-provider";
import type {
  RegisteredFileField,
  RegisteredTextField,
  ToolPresetAdapter,
  ToolWorkspaceAdapter,
  ToolWorkspaceFile,
} from "./types";
import {
  EnableDraftDialog,
  ReplaceHandoffDialog,
} from "./workspace-confirm-dialogs";
import { WorkspaceDialog } from "./workspace-dialog";

const handoffSourceGraceMs = 30_000;

function randomId() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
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
  const channelRef = React.useRef<CrossTabTransport<ToolSignalMessage> | null>(
    null,
  );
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
      if (store.persistent) {
        channelRef.current = openWorkspaceDataTransport(tool.slug, () => {
          void refresh();
        });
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

  React.useEffect(
    () =>
      subscribeWorkspaceDataSignal(tool.slug, () => {
        void refresh();
      }),
    [refresh, tool.slug],
  );

  const broadcast = React.useCallback(() => {
    publishWorkspaceDataChange(channelRef.current, tool.slug);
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
      <WorkspaceDialog
        open={open}
        onOpenChange={setOpen}
        copy={copy}
        locale={locale}
        persistenceEnabled={persistenceEnabled}
        activeTab={activeTab}
        onActiveTabChange={setActiveTab}
        ready={ready}
        hasPrimaryInput={Boolean(primaryInput)}
        draftEnabled={draftEnabled}
        persistent={persistent}
        onDraftToggle={() => {
          if (draftEnabled) void setDraftEnabled(false);
          else if (tool.sensitivity === "normal") void setDraftEnabled(true);
          else setConfirmEnable(true);
        }}
        draft={draft}
        onDeleteDraft={() => void deleteDraft()}
        hasPresetAdapter={Boolean(presetAdapterRef.current)}
        presetName={presetName}
        onPresetNameChange={setPresetName}
        onSavePreset={() => void savePreset()}
        presets={presets}
        adapter={adapter}
        onRemovePreset={(id) => void removePreset(id)}
        outputIsFile={activeOutputPort?.kind === "file"}
        hasTransferOutput={hasTransferOutput}
        primaryFileOutput={primaryFileOutput}
        targetQuery={targetQuery}
        onTargetQueryChange={setTargetQuery}
        filteredTargets={filteredTargets}
        recommendedTargets={recommendedTargets}
        recentTargets={recentTargets}
        compatibleTargets={compatibleTargets}
        allTargetsOpen={allTargetsOpen}
        onAllTargetsToggle={() => setAllTargetsOpen((current) => !current)}
        onSendTo={sendTo}
      />
      <EnableDraftDialog
        open={persistenceEnabled && confirmEnable}
        copy={copy}
        onOpenChange={setConfirmEnable}
        onConfirm={() => {
          setConfirmEnable(false);
          void setDraftEnabled(true);
        }}
      />
      <ReplaceHandoffDialog
        open={confirmOverwrite}
        copy={copy}
        isFileHandoff={Boolean(
          handoffContext.handoff &&
          getToolHandoffKind(handoffContext.handoff) === "file",
        )}
        onOpenChange={(next) => {
          setConfirmOverwrite(next);
          if (!next) handoffContext!.setHandoff(null);
        }}
        onDiscard={() => {
          setConfirmOverwrite(false);
          handoffContext.setHandoff(null);
        }}
        onReplace={() => {
          if (handoffContext!.handoff) acceptHandoff(handoffContext!.handoff);
          else setConfirmOverwrite(false);
        }}
      />
    </ToolWorkspaceContext.Provider>
  );
}
