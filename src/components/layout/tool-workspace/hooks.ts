"use client";

import * as React from "react";

import { detachedWorkspaceContext, ToolWorkspaceContext } from "./contexts";
import type {
  RegisteredFileField,
  RegisteredTextField,
  ToolPresetAdapter,
  ToolWorkspaceFile,
} from "./types";

export function useToolWorkspaceTextField(field: RegisteredTextField) {
  const context =
    React.useContext(ToolWorkspaceContext) ?? detachedWorkspaceContext;
  React.useEffect(
    () => context.registerTextField(field),
    [context, field.id, field.readOnly, field.persistable, field.apply],
  );
  React.useEffect(
    () => context.updateTextField(field.id, field.value),
    [context, field.id, field.value],
  );
}

function useToolWorkspaceFileField(field: RegisteredFileField) {
  const context =
    React.useContext(ToolWorkspaceContext) ?? detachedWorkspaceContext;
  React.useEffect(
    () => context.registerFileField(field),
    [context, field.id, field.portId, field.readOnly, field.apply],
  );
  React.useEffect(
    () => context.updateFileField(field.id, field.value),
    [context, field.id, field.value],
  );
}

export function useToolPresetAdapter(adapter: ToolPresetAdapter) {
  const context =
    React.useContext(ToolWorkspaceContext) ?? detachedWorkspaceContext;
  const adapterRef = React.useRef(adapter);
  adapterRef.current = adapter;
  React.useEffect(
    () =>
      context.registerPresetAdapter({
        kind: adapter.kind,
        version: adapter.version,
        capture: () => adapterRef.current.capture(),
        apply: (state) => adapterRef.current.apply(state),
      }),
    [adapter.kind, adapter.version, context],
  );
}

export function useToolTextOutput(value: string) {
  const id = React.useId();
  const apply = React.useCallback(() => {}, []);
  useToolWorkspaceTextField({
    id,
    readOnly: true,
    persistable: false,
    value,
    apply,
  });
}

export function useToolFileInput(
  value: File | null,
  apply: (file: File) => void,
  portId = "primary-file",
) {
  const id = React.useId();
  const applyRef = React.useRef(apply);
  applyRef.current = apply;
  const stableApply = React.useCallback(
    (file: File) => applyRef.current(file),
    [],
  );
  const workspaceValue = React.useMemo<ToolWorkspaceFile | null>(
    () =>
      value
        ? {
            blob: value,
            fileName: value.name,
            mediaType: value.type || "application/octet-stream",
          }
        : null,
    [value],
  );
  useToolWorkspaceFileField({
    id,
    portId,
    readOnly: false,
    value: workspaceValue,
    apply: stableApply,
  });
}

export function useToolFileOutput(
  value: ToolWorkspaceFile | null,
  portId = "primary-file-output",
) {
  const id = React.useId();
  const apply = React.useCallback(() => {}, []);
  const workspaceValue = React.useMemo<ToolWorkspaceFile | null>(
    () =>
      value
        ? {
            blob: value.blob,
            fileName: value.fileName,
            mediaType: value.mediaType,
          }
        : null,
    [value?.blob, value?.fileName, value?.mediaType],
  );
  useToolWorkspaceFileField({
    id,
    portId,
    readOnly: true,
    value: workspaceValue,
    apply,
  });
}
