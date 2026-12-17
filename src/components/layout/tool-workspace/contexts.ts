"use client";

import * as React from "react";

import type {
  ToolWorkflowActionContextValue,
  ToolWorkspaceContextValue,
} from "./types";

export const ToolWorkspaceContext =
  React.createContext<ToolWorkspaceContextValue | null>(null);

export const detachedWorkspaceContext: ToolWorkspaceContextValue = {
  registerTextField: () => () => {},
  updateTextField: () => {},
  registerFileField: () => () => {},
  updateFileField: () => {},
  registerPresetAdapter: () => () => {},
  openWorkspace: () => {},
  openLabel: "Open continuous workspace",
};

export const ToolWorkflowActionContext =
  React.createContext<ToolWorkflowActionContextValue | null>(null);
