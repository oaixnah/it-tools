"use client";

export {
  isFreshToolFileHandoff,
  isFreshToolTextHandoff,
  type ToolFileHandoff,
  type ToolTextHandoff,
} from "@/lib/workspace/handoff";
export {
  ToolHandoffProvider,
  useToolHandoffSender,
} from "./tool-workspace/handoff-provider";
export { ToolWorkspaceProvider } from "./tool-workspace/provider";
export type {
  ToolPresetAdapter,
  ToolWorkspaceAdapter,
  ToolWorkspaceFile,
} from "./tool-workspace/types";
export { ToolWorkflowRunBar } from "./tool-workspace/workflow-run-bar";
export { ToolWorkspaceButton } from "./tool-workspace/workspace-button";
export {
  useToolFileInput,
  useToolFileOutput,
  useToolPresetAdapter,
  useToolTextOutput,
  useToolWorkspaceTextField,
} from "./tool-workspace/hooks";
