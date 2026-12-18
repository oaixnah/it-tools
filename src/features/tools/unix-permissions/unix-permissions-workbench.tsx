"use client";

import { Clipboard, Download, Eraser, Play, TriangleAlert } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { useToolExecutionHistory } from "@/components/layout/tool-history-provider";
import {
  useToolPresetAdapter,
  useToolTextOutput,
} from "@/components/layout/tool-workspace-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { WorkspaceInput } from "@/features/tools/workspace-fields";
import { formatLocalizedCopy } from "@/lib/i18n/copy";
import type { Locale } from "@/lib/i18n/config";
import {
  unixPermissionsCopyFor,
  unixPermissionsErrorCopyFor,
} from "@/lib/i18n/tool-copy/unix-permissions";
import {
  calculateUnixPermissions,
  maximumUnixModeLength,
  maximumUnixPermissionExpressionLength,
} from "@/lib/tools/unix-permissions/transform";
import type {
  UnixPermissionsRequest,
  UnixPermissionsResult,
} from "@/lib/tools/unix-permissions/types";
import type { ToolError } from "@/lib/tools/types";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { copyText, downloadText } from "../text/text-tool-shared";
import { ToolErrorAlert } from "../tool-feedback-shared";

type UnixPermissionMode = UnixPermissionsRequest["mode"];

interface UnixPermissionSettings {
  mode: UnixPermissionMode;
}

interface UnixPermissionInputs {
  input: string;
  base: string;
  expression: string;
}

interface UnixPermissionWorkbenchState {
  settings: UnixPermissionSettings;
  inputs: UnixPermissionInputs;
}

const modes: UnixPermissionMode[] = ["convert", "apply"];
const defaultSettings: UnixPermissionSettings = { mode: "convert" };

function emptyInputs(): UnixPermissionInputs {
  return { input: "", base: "", expression: "" };
}

function isSettings(value: unknown): value is UnixPermissionSettings {
  if (!value || typeof value !== "object") return false;
  return modes.includes(
    (value as Partial<UnixPermissionSettings>).mode as UnixPermissionMode,
  );
}

function isInputs(value: unknown): value is UnixPermissionInputs {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<UnixPermissionInputs>;
  return (
    typeof candidate.input === "string" &&
    typeof candidate.base === "string" &&
    typeof candidate.expression === "string"
  );
}

function requestFor(
  state: UnixPermissionWorkbenchState,
): UnixPermissionsRequest {
  return state.settings.mode === "convert"
    ? { mode: "convert", input: state.inputs.input }
    : {
        mode: "apply",
        base: state.inputs.base,
        expression: state.inputs.expression,
      };
}

function formatReport(
  request: UnixPermissionsRequest,
  result: UnixPermissionsResult,
) {
  return [
    `Mode: ${request.mode}`,
    ...(request.mode === "convert"
      ? [`Input: ${request.input.trim()}`]
      : [
          `Base: ${request.base.trim()}`,
          `Expression: ${request.expression.trim()}`,
        ]),
    `Octal: ${result.octal}`,
    `Symbolic: ${result.symbolic}`,
    `Command: ${result.chmod}`,
  ].join("\n");
}

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  const errors = unixPermissionsErrorCopyFor(locale);
  const field =
    error.path === "base"
      ? errors.fieldBase
      : error.path?.startsWith("expression")
        ? errors.fieldExpression
        : errors.fieldMode;
  if (error.code === "EMPTY_INPUT") {
    return formatLocalizedCopy(errors.emptyInput, { field });
  }
  if (error.code === "LIMIT_EXCEEDED") {
    return error.path?.startsWith("expression")
      ? formatLocalizedCopy(errors.limitExpression, {
          maximum: maximumUnixPermissionExpressionLength,
        })
      : formatLocalizedCopy(errors.limitMode, {
          maximum: maximumUnixModeLength,
        });
  }
  if (error.code === "INVALID_EXPRESSION") return errors.invalidExpression;
  if (error.code === "UNSUPPORTED_VALUE") return errors.unsupportedValue;
  return errors.invalidMode;
}

function ResultField({
  label,
  value,
  copyLabel,
  onCopy,
}: {
  label: string;
  value: string;
  copyLabel: string;
  onCopy: () => void;
}) {
  const id = React.useId();
  return (
    <div className="rounded-md border p-3">
      <div className="mb-2 flex items-center gap-2">
        <label htmlFor={id} className="mr-auto text-xs font-semibold">
          {label}
        </label>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          aria-label={`${copyLabel} ${label}`}
          onClick={onCopy}
        >
          <Clipboard />
          {copyLabel}
        </Button>
      </div>
      <Input
        id={id}
        aria-label={label}
        readOnly
        value={value}
        className="font-mono text-xs"
      />
    </div>
  );
}

export function UnixPermissionsWorkbench({ locale }: { locale: Locale }) {
  const copy = unixPermissionsCopyFor(locale);
  const [settings, setSettings] =
    React.useState<UnixPermissionSettings>(defaultSettings);
  const [inputs, setInputs] = React.useState<UnixPermissionInputs>(emptyInputs);
  const [result, setResult] = React.useState<UnixPermissionsResult | null>(
    null,
  );
  const [error, setError] = React.useState<string | null>(null);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  const request = requestFor({ settings, inputs });
  const report = result ? formatReport(request, result) : "";
  useToolTextOutput(report);

  const clearResult = React.useCallback(() => {
    setResult(null);
    setError(null);
  }, []);

  const applySettings = React.useCallback(
    (value: unknown) => {
      if (!isSettings(value)) return false;
      setSettings(value);
      setInputs(emptyInputs());
      clearResult();
      return true;
    },
    [clearResult],
  );

  useToolPresetAdapter({
    kind: "unix-permissions",
    version: 1,
    capture: () => settings,
    apply: applySettings,
  });

  const execute = React.useCallback(
    (state: UnixPermissionWorkbenchState) =>
      calculateUnixPermissions(requestFor(state)),
    [],
  );

  React.useEffect(
    () =>
      registerRestore({
        kind: "unix-permissions",
        hasContent: () =>
          Object.values(inputs).some((value) => value.length > 0) ||
          Boolean(result),
        restore: (snapshot: ToolHistorySnapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "unix-permissions" ||
            !snapshot.state ||
            typeof snapshot.state !== "object"
          ) {
            return;
          }
          const state = snapshot.state as Partial<UnixPermissionWorkbenchState>;
          if (!isSettings(state.settings) || !isInputs(state.inputs)) return;
          const restoredState = {
            settings: state.settings,
            inputs: state.inputs,
          };
          const restored = execute(restoredState);
          setSettings(state.settings);
          setInputs(state.inputs);
          setResult(restored.ok ? restored.value : null);
          setError(restored.ok ? null : localizedError(restored.error, locale));
        },
      }),
    [execute, inputs, locale, registerRestore, result],
  );

  function changeMode(mode: UnixPermissionMode) {
    setSettings({ mode });
    setInputs(emptyInputs());
    clearResult();
  }

  function updateInput(key: keyof UnixPermissionInputs, value: string) {
    if (inputs[key] === value) return;
    setInputs((current) => ({ ...current, [key]: value }));
    clearResult();
  }

  function run() {
    const state = { settings, inputs };
    const nextRequest = requestFor(state);
    const startedAt = Date.now();
    const next = calculateUnixPermissions(nextRequest);
    if (!next.ok) {
      setResult(null);
      setError(localizedError(next.error, locale));
      return;
    }
    setResult(next.value);
    setError(null);
    void recordSuccess({
      action: settings.mode,
      startedAt,
      input: nextRequest,
      output: next.value,
      detail: `${next.value.octal} · ${next.value.symbolic}`,
      snapshot: {
        version: 1,
        kind: "unix-permissions",
        state,
      },
    });
  }

  function clear() {
    setInputs(emptyInputs());
    clearResult();
  }

  async function copyValue(value: string) {
    await copyText(value, locale);
  }

  function downloadReport() {
    downloadText(report, "unix-permissions-report.txt");
    toast.success(copy.downloaded);
  }

  const hasInput =
    settings.mode === "convert"
      ? Boolean(inputs.input.trim())
      : Boolean(inputs.base.trim() || inputs.expression.trim());

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-muted/20 flex flex-wrap items-end gap-3 border-b p-3 text-sm">
        <label className="flex min-w-64 flex-1 flex-col gap-1">
          <span className="text-xs font-medium">{copy.mode}</span>
          <Select
            value={settings.mode}
            onValueChange={(value) => changeMode(value as UnixPermissionMode)}
          >
            <SelectTrigger
              aria-label={copy.mode}
              controlSize="sm"
              className="w-full"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {modes.map((mode) => (
                <SelectItem key={mode} value={mode}>
                  {copy.modes[mode]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>

        <div className="flex gap-2">
          <Button type="button" size="sm" disabled={!hasInput} onClick={run}>
            <Play />
            {copy.run}
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={clear}>
            <Eraser />
            {copy.clear}
          </Button>
        </div>
      </div>

      <p className="flex items-start gap-2 border-b px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
        <TriangleAlert className="mt-0.5 size-4 shrink-0" />
        {copy.notice}
      </p>

      <div className="grid flex-1 lg:grid-cols-2 lg:divide-x">
        <section className="flex min-h-72 flex-col gap-4 p-3">
          <h2 className="text-xs font-semibold">{copy.inputs}</h2>
          {settings.mode === "convert" ? (
            <label className="flex flex-col gap-2">
              <span className="text-xs font-semibold">{copy.input}</span>
              <WorkspaceInput
                aria-label={copy.input}
                value={inputs.input}
                maxLength={maximumUnixModeLength}
                placeholder={copy.inputPlaceholder}
                className="font-mono"
                onChange={(event) => updateInput("input", event.target.value)}
              />
            </label>
          ) : (
            <div className="grid gap-4">
              <label className="flex flex-col gap-2">
                <span className="text-xs font-semibold">{copy.base}</span>
                <WorkspaceInput
                  aria-label={copy.base}
                  value={inputs.base}
                  maxLength={maximumUnixModeLength}
                  placeholder={copy.inputPlaceholder}
                  className="font-mono"
                  onChange={(event) => updateInput("base", event.target.value)}
                />
              </label>
              <label className="flex flex-col gap-2">
                <span className="text-xs font-semibold">{copy.expression}</span>
                <WorkspaceInput
                  aria-label={copy.expression}
                  value={inputs.expression}
                  maxLength={maximumUnixPermissionExpressionLength}
                  placeholder={copy.expressionPlaceholder}
                  className="font-mono"
                  onChange={(event) =>
                    updateInput("expression", event.target.value)
                  }
                />
              </label>
            </div>
          )}
          {error ? (
            <ToolErrorAlert variant="banner">{error}</ToolErrorAlert>
          ) : null}
        </section>

        <section className="flex min-h-72 flex-col gap-4 p-3">
          <h2 className="text-xs font-semibold">{copy.result}</h2>
          {result ? (
            <>
              <div className="grid gap-3">
                <ResultField
                  label={copy.octal}
                  value={result.octal}
                  copyLabel={copy.copy}
                  onCopy={() => void copyValue(result.octal)}
                />
                <ResultField
                  label={copy.symbolic}
                  value={result.symbolic}
                  copyLabel={copy.copy}
                  onCopy={() => void copyValue(result.symbolic)}
                />
                <ResultField
                  label={copy.command}
                  value={result.chmod}
                  copyLabel={copy.copy}
                  onCopy={() => void copyValue(result.chmod)}
                />
              </div>
              <div className="mt-auto flex flex-wrap gap-2 border-t pt-3">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void copyValue(report)}
                >
                  <Clipboard />
                  {copy.copyReport}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={downloadReport}
                >
                  <Download />
                  {copy.downloadReport}
                </Button>
              </div>
            </>
          ) : (
            <p className="text-muted-foreground text-sm">{copy.emptyResult}</p>
          )}
        </section>
      </div>
    </div>
  );
}
