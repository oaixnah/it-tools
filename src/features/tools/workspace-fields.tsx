"use client";

import * as React from "react";

import { CodeEditor, type CodeEditorProps } from "@/components/ui/code-editor";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToolWorkspaceTextField } from "@/components/layout/tool-workspace-provider";

export function WorkspaceCodeEditor({
  workspacePersistenceDisabled = false,
  ...props
}: CodeEditorProps & { workspacePersistenceDisabled?: boolean }) {
  const id = React.useId();
  const onChangeRef = React.useRef(props.onChange);
  onChangeRef.current = props.onChange;
  const apply = React.useCallback((value: string) => {
    onChangeRef.current?.(value);
  }, []);
  useToolWorkspaceTextField({
    id,
    readOnly: props.readOnly ?? false,
    persistable: !workspacePersistenceDisabled,
    value: props.value,
    apply,
  });
  return <CodeEditor {...props} />;
}

export function WorkspaceTextarea({
  workspacePersistenceDisabled = false,
  value,
  readOnly,
  onChange,
  ...props
}: React.ComponentProps<"textarea"> & {
  workspacePersistenceDisabled?: boolean;
}) {
  const id = React.useId();
  const onChangeRef = React.useRef(onChange);
  onChangeRef.current = onChange;
  const apply = React.useCallback((next: string) => {
    onChangeRef.current?.({
      target: { value: next },
      currentTarget: { value: next },
    } as React.ChangeEvent<HTMLTextAreaElement>);
  }, []);
  useToolWorkspaceTextField({
    id,
    readOnly: readOnly ?? false,
    persistable: !workspacePersistenceDisabled,
    value: typeof value === "string" ? value : String(value ?? ""),
    apply,
  });
  return (
    <Textarea
      {...props}
      value={value}
      readOnly={readOnly}
      onChange={onChange}
    />
  );
}

export function WorkspaceInput({
  workspacePersistenceDisabled = false,
  value,
  readOnly,
  onChange,
  ...props
}: React.ComponentProps<typeof Input> & {
  workspacePersistenceDisabled?: boolean;
}) {
  const id = React.useId();
  const onChangeRef = React.useRef(onChange);
  onChangeRef.current = onChange;
  const apply = React.useCallback((next: string) => {
    onChangeRef.current?.({
      target: { value: next },
      currentTarget: { value: next },
    } as React.ChangeEvent<HTMLInputElement>);
  }, []);
  useToolWorkspaceTextField({
    id,
    readOnly: readOnly ?? false,
    persistable: !workspacePersistenceDisabled,
    value: typeof value === "string" ? value : String(value ?? ""),
    apply,
  });
  return (
    <Input {...props} value={value} readOnly={readOnly} onChange={onChange} />
  );
}
