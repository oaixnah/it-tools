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
import type { Locale } from "@/lib/i18n/config";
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

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    mode: zh ? "操作模式" : "Operation mode",
    modes: {
      convert: zh ? "转换权限模式" : "Convert permission mode",
      apply: zh ? "应用 chmod 表达式" : "Apply chmod expression",
    } satisfies Record<UnixPermissionMode, string>,
    run: zh ? "计算" : "Calculate",
    clear: zh ? "清空" : "Clear",
    inputs: zh ? "权限输入" : "Permission input",
    result: zh ? "规范结果" : "Normalized result",
    input: zh ? "权限模式" : "Permission mode",
    base: zh ? "基础权限模式" : "Base permission mode",
    expression: zh ? "chmod 表达式" : "chmod expression",
    inputPlaceholder: zh
      ? "例如 755、4755 或 rwxr-xr-x"
      : "For example, 755, 4755, or rwxr-xr-x",
    expressionPlaceholder: zh ? "例如 u+x,g-w,o=r" : "For example, u+x,g-w,o=r",
    octal: zh ? "四位八进制" : "Four-digit octal",
    symbolic: zh ? "符号权限" : "Symbolic permissions",
    command: zh ? "chmod 命令" : "chmod command",
    emptyResult: zh
      ? "输入权限并点击计算后，将在这里显示规范结果。"
      : "Enter permissions and choose Calculate to see normalized results.",
    notice: zh
      ? "所有转换都在本地完成。表达式必须显式指定 u、g、o 或 a；支持 +、-、= 与 rwxst，不支持省略主体、X、权限复制或其他 GNU 扩展。"
      : "All conversion stays local. Expressions require an explicit u, g, o, or a target and support +, -, =, and rwxst. Omitted targets, X, permission copying, and other GNU extensions are not supported.",
    copy: zh ? "复制" : "Copy",
    copyReport: zh ? "复制完整报告" : "Copy full report",
    downloadReport: zh ? "下载报告" : "Download report",
    downloaded: zh ? "已开始下载" : "Download started",
    copyFailed: zh ? "复制失败" : "Copy failed",
  };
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
  const field =
    error.path === "base"
      ? "基础权限"
      : error.path?.startsWith("expression")
        ? "chmod 表达式"
        : "权限模式";
  if (error.code === "EMPTY_INPUT") return `请输入${field}。`;
  if (error.code === "LIMIT_EXCEEDED") {
    return error.path?.startsWith("expression")
      ? `chmod 表达式最多 ${maximumUnixPermissionExpressionLength} 个字符。`
      : `权限模式最多 ${maximumUnixModeLength} 个字符。`;
  }
  if (error.code === "INVALID_EXPRESSION") {
    return "chmod 表达式无效；请显式指定 u、g、o 或 a，并仅使用 +、-、= 与 rwxst。";
  }
  if (error.code === "UNSUPPORTED_VALUE") return "所选操作模式不受支持。";
  return "权限模式无效；请输入三/四位八进制或 9 字符符号权限。";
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
  const copy = copyFor(locale);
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
    try {
      await copyText(value, locale);
    } catch {
      toast.error(copy.copyFailed);
    }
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
            <p
              role="alert"
              className="border-destructive/40 bg-destructive/5 text-destructive rounded-md border p-3 text-xs"
            >
              {error}
            </p>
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
