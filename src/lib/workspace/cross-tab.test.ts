import { afterEach, describe, expect, it, vi } from "vitest";

import {
  historyChannelName,
  openHistoryTransport,
  openWorkspaceDataTransport,
  publishHistoryChange,
  publishWorkspaceDataChange,
  readWorkspaceStateStorage,
  subscribeWorkspaceDataSignal,
  subscribeWorkspaceStateStorage,
  workspaceDataChannelName,
  workspaceDataSignalKey,
  writeWorkspaceStateStorage,
} from "./cross-tab";
import { workspaceStorageKey, type WorkspaceState } from "./storage";

class FakeBroadcastChannel {
  static instances: FakeBroadcastChannel[] = [];
  onmessage: ((event: MessageEvent) => void) | null = null;
  posted: unknown[] = [];
  closed = false;

  constructor(readonly name: string) {
    FakeBroadcastChannel.instances.push(this);
  }

  postMessage(message: unknown) {
    this.posted.push(message);
  }

  close() {
    this.closed = true;
  }
}

function createWindow(initialStorage: Record<string, string> = {}) {
  const values = new Map(Object.entries(initialStorage));
  const listeners = new Map<string, Set<(event: StorageEvent) => void>>();
  const storage = {
    getItem: vi.fn((key: string) => values.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => {
      values.set(key, String(value));
    }),
  };
  const fakeWindow = {
    localStorage: storage,
    addEventListener: vi.fn(
      (type: string, listener: (event: StorageEvent) => void) => {
        const set = listeners.get(type) ?? new Set();
        set.add(listener);
        listeners.set(type, set);
      },
    ),
    removeEventListener: vi.fn(
      (type: string, listener: (event: StorageEvent) => void) => {
        listeners.get(type)?.delete(listener);
      },
    ),
  };
  return {
    fakeWindow,
    storage,
    dispatch(type: string, event: StorageEvent) {
      for (const listener of listeners.get(type) ?? []) listener(event);
    },
  };
}

const toolSlug = "json-formatter";

afterEach(() => {
  vi.unstubAllGlobals();
  FakeBroadcastChannel.instances = [];
});

describe("workspace cross-tab transports", () => {
  it("opens BroadcastChannel transports with the legacy channel names and filters by tool", () => {
    vi.stubGlobal("BroadcastChannel", FakeBroadcastChannel);
    const onSignal = vi.fn();
    const transport = openWorkspaceDataTransport(toolSlug, onSignal);
    const channel = FakeBroadcastChannel.instances[0];
    expect(channel.name).toBe(workspaceDataChannelName);

    channel.onmessage?.({ data: { toolSlug: "other" } } as MessageEvent);
    channel.onmessage?.({ data: null } as MessageEvent);
    channel.onmessage?.({ data: { toolSlug } } as MessageEvent);
    expect(onSignal).toHaveBeenCalledTimes(1);

    transport?.postMessage({ toolSlug });
    expect(channel.posted).toEqual([{ toolSlug }]);
    transport?.close();
    expect(channel.closed).toBe(true);

    const history = openHistoryTransport(toolSlug, vi.fn());
    expect(FakeBroadcastChannel.instances[1].name).toBe(historyChannelName);
    history?.close();

    vi.stubGlobal("BroadcastChannel", undefined);
    expect(openWorkspaceDataTransport(toolSlug, vi.fn())).toBeNull();
  });

  it("publishes workspace changes over channel and storage signal, swallowing storage failures", () => {
    const { fakeWindow, storage } = createWindow();
    vi.stubGlobal("window", fakeWindow);
    const postMessage = vi.fn();
    const transport = { postMessage, close: vi.fn() };

    publishWorkspaceDataChange(transport, toolSlug);
    expect(postMessage).toHaveBeenCalledWith({ toolSlug });
    const signal = JSON.parse(storage.setItem.mock.calls[0][1]) as Record<
      string,
      unknown
    >;
    expect(storage.setItem.mock.calls[0][0]).toBe(workspaceDataSignalKey);
    expect(Object.keys(signal).sort()).toEqual(["nonce", "toolSlug"]);
    expect(signal.toolSlug).toBe(toolSlug);
    expect(typeof signal.nonce).toBe("string");

    postMessage.mockClear();
    publishHistoryChange(transport, toolSlug);
    expect(postMessage).toHaveBeenCalledWith({ toolSlug });
    expect(storage.setItem).toHaveBeenCalledTimes(1);

    storage.setItem.mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(() => publishWorkspaceDataChange(transport, toolSlug)).not.toThrow();
    expect(postMessage).toHaveBeenCalledTimes(2);
  });

  it("subscribes to matching storage signals and ignores malformed or unrelated ones", () => {
    const { fakeWindow, dispatch } = createWindow();
    vi.stubGlobal("window", fakeWindow);
    const onSignal = vi.fn();
    const unsubscribe = subscribeWorkspaceDataSignal(toolSlug, onSignal);

    dispatch("storage", {
      key: workspaceDataSignalKey,
      newValue: JSON.stringify({ toolSlug, nonce: "a" }),
    } as StorageEvent);
    dispatch("storage", {
      key: workspaceDataSignalKey,
      newValue: JSON.stringify({ toolSlug: "other", nonce: "b" }),
    } as StorageEvent);
    dispatch("storage", {
      key: workspaceDataSignalKey,
      newValue: "{bad",
    } as StorageEvent);
    dispatch("storage", {
      key: workspaceDataSignalKey,
      newValue: "null",
    } as StorageEvent);
    dispatch("storage", {
      key: workspaceDataSignalKey,
      newValue: "",
    } as StorageEvent);
    dispatch("storage", {
      key: "another-key",
      newValue: JSON.stringify({ toolSlug }),
    } as StorageEvent);
    expect(onSignal).toHaveBeenCalledTimes(1);

    unsubscribe();
    expect(fakeWindow.removeEventListener).toHaveBeenCalledTimes(1);
  });

  it("reads, writes, and subscribes to workspace preferences storage", () => {
    const { fakeWindow, dispatch, storage } = createWindow({
      [workspaceStorageKey]: JSON.stringify({
        version: 1,
        favorites: [toolSlug],
        recent: [],
      }),
    });
    vi.stubGlobal("window", fakeWindow);
    expect(readWorkspaceStateStorage()).toEqual({
      version: 1,
      favorites: [toolSlug],
      recent: [],
    });

    const next: WorkspaceState = { version: 1, favorites: [], recent: [] };
    writeWorkspaceStateStorage(next);
    expect(storage.setItem).toHaveBeenCalledWith(
      workspaceStorageKey,
      JSON.stringify(next),
    );
    storage.setItem.mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(() => writeWorkspaceStateStorage(next)).not.toThrow();

    const onState = vi.fn();
    const unsubscribe = subscribeWorkspaceStateStorage(onState);
    dispatch("storage", {
      key: workspaceStorageKey,
      newValue: JSON.stringify(next),
    } as StorageEvent);
    dispatch("storage", {
      key: "other",
      newValue: JSON.stringify(next),
    } as StorageEvent);
    expect(onState).toHaveBeenCalledWith(next);
    expect(onState).toHaveBeenCalledTimes(1);
    unsubscribe();
    expect(fakeWindow.removeEventListener).toHaveBeenCalledTimes(1);
  });
});
