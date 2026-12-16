import type { ToolSlug } from "@/lib/tools/registry";
import type { ToolHandoff } from "@/lib/workspace/handoff";
import type { WorkspacePreset } from "@/lib/workspace/workspace-data-storage";

export interface RegisteredTextField {
  id: string;
  readOnly: boolean;
  persistable?: boolean;
  value: string;
  apply: (value: string) => void;
}

export interface ToolWorkspaceFile {
  blob: Blob;
  fileName: string;
  mediaType: string;
}

export interface RegisteredFileField {
  id: string;
  portId: string;
  readOnly: boolean;
  value: ToolWorkspaceFile | null;
  apply: (file: File) => void;
}

export interface ToolPresetAdapter {
  kind: string;
  version: number;
  capture: () => unknown;
  apply: (state: unknown) => boolean;
}

export interface ToolWorkspaceAdapter {
  version: 1;
  captureDraft: () => string | null;
  restoreDraft: (text: string) => boolean;
  capturePreset: () => {
    kind: string;
    adapterVersion: number;
    state: unknown;
  } | null;
  applyPreset: (preset: WorkspacePreset) => boolean;
  getTransferOutput: () => ToolHandoff | null;
  applyHandoff: (handoff: ToolHandoff) => boolean;
}

export interface ToolWorkspaceContextValue {
  registerTextField: (field: RegisteredTextField) => () => void;
  updateTextField: (id: string, value: string) => void;
  registerFileField: (field: RegisteredFileField) => () => void;
  updateFileField: (id: string, value: ToolWorkspaceFile | null) => void;
  registerPresetAdapter: (adapter: ToolPresetAdapter) => () => void;
  openWorkspace: () => void;
  openLabel: string;
}

export interface ToolWorkflowActionContextValue {
  hasTransferOutput: boolean;
  sendNext: () => void;
  navigateToTool: (toolSlug: ToolSlug) => void;
}
