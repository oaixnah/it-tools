"use client";

import { usePathname } from "next/navigation";
import * as React from "react";

import {
  advanceSavedWorkflowRun,
  createSavedWorkflowRun,
  createSavedWorkflowRunLaunchHash,
  parseSavedWorkflowRunLaunchHash,
  savedWorkflowRunLaunchPrefix,
  type SavedWorkflowRun,
} from "@/lib/workspace/saved-workflow-run";
import type { SavedWorkflow } from "@/lib/workspace/saved-workflows";

interface SavedWorkflowRunContextValue {
  run: SavedWorkflowRun | null;
  startRun: (workflow: SavedWorkflow) => string | null;
  advanceRun: () => void;
  finishRun: () => void;
}

const SavedWorkflowRunContext =
  React.createContext<SavedWorkflowRunContextValue | null>(null);

export function SavedWorkflowRunProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [run, setRun] = React.useState<SavedWorkflowRun | null>(null);

  React.useEffect(() => {
    const hash = window.location.hash;
    if (!hash.startsWith(savedWorkflowRunLaunchPrefix)) return;
    const launched = parseSavedWorkflowRunLaunchHash(hash);
    if (launched?.ok) setRun((current) => current ?? launched.value);
    window.history.replaceState(
      window.history.state,
      "",
      `${window.location.pathname}${window.location.search}`,
    );
  }, [pathname]);

  const startRun = React.useCallback((workflow: SavedWorkflow) => {
    const created = createSavedWorkflowRun(workflow);
    if (!created.ok) return null;
    setRun(created.value);
    return createSavedWorkflowRunLaunchHash(workflow);
  }, []);

  const advanceRun = React.useCallback(() => {
    setRun((current) =>
      current ? (advanceSavedWorkflowRun(current) ?? current) : null,
    );
  }, []);

  const finishRun = React.useCallback(() => setRun(null), []);

  const value = React.useMemo(
    () => ({ run, startRun, advanceRun, finishRun }),
    [advanceRun, finishRun, run, startRun],
  );

  return (
    <SavedWorkflowRunContext.Provider value={value}>
      {children}
    </SavedWorkflowRunContext.Provider>
  );
}

export function useSavedWorkflowRun() {
  const context = React.useContext(SavedWorkflowRunContext);
  if (!context)
    throw new Error("useSavedWorkflowRun requires SavedWorkflowRunProvider");
  return context;
}

export function useOptionalSavedWorkflowRun() {
  return React.useContext(SavedWorkflowRunContext);
}
