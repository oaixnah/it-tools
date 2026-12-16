import {
  parseWorkspaceState,
  workspaceStorageKey,
  type WorkspaceState,
} from "./storage";

export const workspaceDataChannelName = "it-tools-workspace-data-v1";
export const workspaceDataSignalKey = "it-tools-workspace-data-signal-v1";
export const historyChannelName = "it-tools-history-v1";

export interface ToolSignalMessage {
  toolSlug: string;
}

export interface CrossTabTransport<Message> {
  postMessage: (message: Message) => void;
  close: () => void;
}

function randomId() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
}

export function openToolSignalTransport(
  channelName: string,
  toolSlug: string,
  onSignal: () => void,
): CrossTabTransport<ToolSignalMessage> | null {
  if (typeof BroadcastChannel === "undefined") return null;
  const channel = new BroadcastChannel(channelName);
  channel.onmessage = (event) => {
    const message = event.data as { toolSlug?: unknown } | null | undefined;
    if (message?.toolSlug === toolSlug) onSignal();
  };
  return {
    postMessage: (message) => channel.postMessage(message),
    close: () => channel.close(),
  };
}

export function openWorkspaceDataTransport(
  toolSlug: string,
  onSignal: () => void,
) {
  return openToolSignalTransport(workspaceDataChannelName, toolSlug, onSignal);
}

export function openHistoryTransport(toolSlug: string, onSignal: () => void) {
  return openToolSignalTransport(historyChannelName, toolSlug, onSignal);
}

export function publishWorkspaceDataChange(
  transport: CrossTabTransport<ToolSignalMessage> | null,
  toolSlug: string,
) {
  transport?.postMessage({ toolSlug });
  try {
    window.localStorage.setItem(
      workspaceDataSignalKey,
      JSON.stringify({ toolSlug, nonce: randomId() }),
    );
  } catch {
    // BroadcastChannel or the in-memory state still handles local updates.
  }
}

export function publishHistoryChange(
  transport: CrossTabTransport<ToolSignalMessage> | null,
  toolSlug: string,
) {
  transport?.postMessage({ toolSlug });
}

export function subscribeWorkspaceDataSignal(
  toolSlug: string,
  onSignal: () => void,
) {
  function handleStorage(event: StorageEvent) {
    if (event.key !== workspaceDataSignalKey || !event.newValue) return;
    try {
      const signal = JSON.parse(event.newValue) as { toolSlug?: unknown };
      if (signal.toolSlug === toolSlug) onSignal();
    } catch {
      // Ignore malformed coordination signals; they never contain tool data.
    }
  }
  window.addEventListener("storage", handleStorage);
  return () => window.removeEventListener("storage", handleStorage);
}

export function subscribeWorkspaceStateStorage(
  onState: (state: WorkspaceState) => void,
) {
  function handleStorage(event: StorageEvent) {
    if (event.key === workspaceStorageKey) {
      onState(parseWorkspaceState(event.newValue));
    }
  }
  window.addEventListener("storage", handleStorage);
  return () => window.removeEventListener("storage", handleStorage);
}

export function readWorkspaceStateStorage() {
  return parseWorkspaceState(window.localStorage.getItem(workspaceStorageKey));
}

export function writeWorkspaceStateStorage(state: WorkspaceState) {
  try {
    window.localStorage.setItem(workspaceStorageKey, JSON.stringify(state));
  } catch {
    // The updated state remains available for the current session.
  }
}
