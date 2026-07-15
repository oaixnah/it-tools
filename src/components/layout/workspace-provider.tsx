"use client";

import * as React from "react";

import type { ToolSlug } from "@/lib/tools/registry";
import {
  createEmptyWorkspaceState,
  parseWorkspaceState,
  recordWorkspaceVisit,
  toggleWorkspaceFavorite,
  workspaceStorageKey,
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
      setState(
        parseWorkspaceState(window.localStorage.getItem(workspaceStorageKey)),
      );
    } catch {
      // Keep an in-memory workspace when storage is unavailable.
    }
    setReady(true);
  }, []);

  React.useEffect(() => {
    function handleStorage(event: StorageEvent) {
      if (event.key === workspaceStorageKey) {
        setState(parseWorkspaceState(event.newValue));
      }
    }

    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  const updateState = React.useCallback(
    (update: (current: WorkspaceState) => WorkspaceState) => {
      setState((current) => {
        const next = update(current);
        try {
          window.localStorage.setItem(
            workspaceStorageKey,
            JSON.stringify(next),
          );
        } catch {
          // The updated state remains available for the current session.
        }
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
