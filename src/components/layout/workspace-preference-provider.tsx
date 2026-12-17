"use client";

import * as React from "react";

import type { ToolSlug } from "@/lib/tools/registry";
import {
  readWorkspaceStateStorage,
  subscribeWorkspaceStateStorage,
  writeWorkspaceStateStorage,
} from "@/lib/workspace/cross-tab";
import {
  createEmptyWorkspaceState,
  recordWorkspaceVisit,
  toggleWorkspaceFavorite,
  type WorkspaceState,
} from "@/lib/workspace/storage";

interface WorkspaceContextValue {
  state: WorkspaceState;
  ready: boolean;
  isFavorite: (slug: ToolSlug) => boolean;
  toggleFavorite: (slug: ToolSlug) => void;
  recordVisit: (slug: ToolSlug) => void;
  clearRecent: () => void;
}

const WorkspaceContext = React.createContext<WorkspaceContextValue | null>(
  null,
);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = React.useState(createEmptyWorkspaceState);
  const [ready, setReady] = React.useState(false);

  React.useEffect(() => {
    try {
      setState(readWorkspaceStateStorage());
    } catch {
      // Keep an in-memory workspace when storage is unavailable.
    }
    setReady(true);
  }, []);

  React.useEffect(() => subscribeWorkspaceStateStorage(setState), []);

  const updateState = React.useCallback(
    (update: (current: WorkspaceState) => WorkspaceState) => {
      setState((current) => {
        const next = update(current);
        writeWorkspaceStateStorage(next);
        return next;
      });
    },
    [],
  );

  const value = React.useMemo<WorkspaceContextValue>(
    () => ({
      state,
      ready,
      isFavorite: (slug) => state.favorites.includes(slug),
      toggleFavorite: (slug) =>
        updateState((current) => toggleWorkspaceFavorite(current, slug)),
      recordVisit: (slug) =>
        updateState((current) =>
          recordWorkspaceVisit(current, slug, Date.now()),
        ),
      clearRecent: () => updateState((current) => ({ ...current, recent: [] })),
    }),
    [ready, state, updateState],
  );

  return (
    <WorkspaceContext.Provider value={value}>
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const context = React.useContext(WorkspaceContext);
  if (!context) {
    throw new Error("useWorkspace must be used within WorkspaceProvider");
  }
  return context;
}
