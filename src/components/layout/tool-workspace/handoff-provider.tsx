"use client";

import * as React from "react";

import {
  isFreshToolHandoff,
  workspaceHandoffLifetimeMs,
  type ToolHandoff,
} from "@/lib/workspace/handoff";

interface HandoffContextValue {
  handoff: ToolHandoff | null;
  setHandoff: (handoff: ToolHandoff | null) => void;
}

export const HandoffContext = React.createContext<HandoffContextValue | null>(
  null,
);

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
