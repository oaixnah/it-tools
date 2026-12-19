import type { SavedWorkflow } from "@/lib/workspace/saved-workflows";

export type SavedWorkflowSyncWriteResult =
  | { ok: true; workflow: SavedWorkflow }
  | { ok: false; reason: "invalid" | "limit" | "unavailable" };

export interface SavedWorkflowSyncPort {
  listWorkflows(): Promise<SavedWorkflow[]>;
  writeWorkflow(workflow: SavedWorkflow): Promise<SavedWorkflowSyncWriteResult>;
  removeWorkflow(id: string): Promise<void>;
}
