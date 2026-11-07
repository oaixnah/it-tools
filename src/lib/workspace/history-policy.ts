import type { ToolSensitivity } from "@/lib/tools/types";

export type HistoryPersistence = "persistent" | "session";

export interface HistoryPolicy {
  persistence: HistoryPersistence;
  requiresConfirmation: boolean;
}

export function getHistoryPolicy(sensitivity: ToolSensitivity): HistoryPolicy {
  if (sensitivity === "secret") {
    return { persistence: "session", requiresConfirmation: true };
  }
  return {
    persistence: "persistent",
    requiresConfirmation: sensitivity === "personal",
  };
}

export function canPersistHistory(sensitivity: ToolSensitivity) {
  return getHistoryPolicy(sensitivity).persistence === "persistent";
}
