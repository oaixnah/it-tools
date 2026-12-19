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
import { formatLocalizedCopy } from "@/lib/i18n/copy";
import { semverCopyFor, semverErrorCopyFor } from "@/lib/i18n/tool-copy/semver";
import {
  evaluateSemVer,
  maximumSemVerInputLength,
  maximumSemVerRangeLength,
} from "@/lib/tools/semver/transform";
import type { SemVerRequest, SemVerResult } from "@/lib/tools/semver/types";
import type { ToolError } from "@/lib/tools/types";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { copyText, downloadText } from "../text/text-tool-shared";
import { ToolErrorAlert } from "../tool-feedback-shared";

type SemVerMode = SemVerRequest["mode"];

interface SemVerSettings {
  mode: SemVerMode;
}

interface SemVerInputs {
  left: string;
  right: string;
  version: string;
  range: string;
}

interface SemVerWorkbenchState {
  settings: SemVerSettings;
  inputs: SemVerInputs;
}

const modes: SemVerMode[] = ["compare", "range"];
const defaultSettings: SemVerSettings = { mode: "compare" };

function emptyInputs(): SemVerInputs {
  return { left: "", right: "", version: "", range: "" };
}

function isSettings(value: unknown): value is SemVerSettings {
  if (!value || typeof value !== "object") return false;
  return modes.includes((value as Partial<SemVerSettings>).mode as SemVerMode);
}

function isInputs(value: unknown): value is SemVerInputs {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<SemVerInputs>;
  return (
    typeof candidate.left === "string" &&
    typeof candidate.right === "string" &&
    typeof candidate.version === "string" &&
    typeof candidate.range === "string"
  );
}

function requestFor(state: SemVerWorkbenchState): SemVerRequest {
  return state.settings.mode === "compare"
    ? {
        mode: "compare",
        left: state.inputs.left,
        right: state.inputs.right,
      }
    : {
        mode: "range",
        version: state.inputs.version,
        range: state.inputs.range,
      };
}

function comparisonSymbol(comparison: -1 | 0 | 1) {
  return comparison < 0 ? "<" : comparison > 0 ? ">" : "=";
}

function formatReport(request: SemVerRequest, result: SemVerResult) {
  if (request.mode === "compare" && result.mode === "compare") {
    return [
      "Mode: compare",
      `Left: ${result.left.version}`,
      `Right: ${result.right.version}`,
      `Relationship: ${result.left.version} ${comparisonSymbol(result.comparison)} ${result.right.version}`,
      `Comparison: ${result.comparison}`,
    ].join("\n");
  }

  if (request.mode === "range" && result.mode === "range") {
    return [
      "Mode: range",
      `Version: ${result.version.version}`,
      `Range: ${result.range}`,
      `Satisfies: ${result.satisfies ? "yes" : "no"}`,
      `Matched alternative: ${
        result.matchedAlternative === null
          ? "none"
          : result.matchedAlternative + 1
      }`,
    ].join("\n");
  }

  return "";
}

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  const errors = semverErrorCopyFor(locale);
  const field =
    error.path === "left"
      ? errors.leftLabel
      : error.path === "right"
        ? errors.rightLabel
        : error.path === "version"
          ? errors.versionLabel
          : error.path === "range"
            ? errors.rangeLabel
            : errors.modeLabel;

  if (error.code === "EMPTY_INPUT")
    return formatLocalizedCopy(errors.emptyInput, { field });
  if (error.code === "LIMIT_EXCEEDED") {
    return error.path === "range"
      ? formatLocalizedCopy(errors.rangeLimit, {
          maximum: maximumSemVerRangeLength,
        })
      : formatLocalizedCopy(errors.versionLimit, {
          maximum: maximumSemVerInputLength,
        });
  }
  if (error.code === "UNSUPPORTED_VALUE") return errors.unsupportedMode;
  if (error.path === "range") return errors.invalidRange;
  return formatLocalizedCopy(errors.invalidVersion, { field });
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

export function SemVerWorkbench({ locale }: { locale: Locale }) {
  const copy = semverCopyFor(locale);
  const [settings, setSettings] =
    React.useState<SemVerSettings>(defaultSettings);
  const [inputs, setInputs] = React.useState<SemVerInputs>(emptyInputs);
  const [result, setResult] = React.useState<SemVerResult | null>(null);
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
    kind: "semver",
    version: 1,
    capture: () => settings,
    apply: applySettings,
  });

  const execute = React.useCallback(
    (state: SemVerWorkbenchState) => evaluateSemVer(requestFor(state)),
    [],
  );

  React.useEffect(
    () =>
      registerRestore({
        kind: "semver",
        hasContent: () =>
          Object.values(inputs).some((value) => value.length > 0) ||
          Boolean(result),
        restore: (snapshot: ToolHistorySnapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "semver" ||
            !snapshot.state ||
            typeof snapshot.state !== "object"
          ) {
            return;
          }
          const state = snapshot.state as Partial<SemVerWorkbenchState>;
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

  function changeMode(mode: SemVerMode) {
    setSettings({ mode });
    setInputs(emptyInputs());
    clearResult();
  }

  function updateInput(key: keyof SemVerInputs, value: string) {
    if (inputs[key] === value) return;
    setInputs((current) => ({ ...current, [key]: value }));
    clearResult();
  }

  function run() {
    const state = { settings, inputs };
    const nextRequest = requestFor(state);
    const startedAt = Date.now();
    const next = evaluateSemVer(nextRequest);
    if (!next.ok) {
      setResult(null);
      setError(localizedError(next.error, locale));
      return;
    }
    setResult(next.value);
    setError(null);
    const detail =
      next.value.mode === "compare"
        ? `${next.value.left.version} ${comparisonSymbol(next.value.comparison)} ${next.value.right.version}`
        : `${next.value.version.version} · ${
            next.value.satisfies ? "satisfies" : "does not satisfy"
          }`;
    void recordSuccess({
      action: settings.mode,
      startedAt,
      input: nextRequest,
      output: next.value,
      detail,
      snapshot: {
        version: 1,
        kind: "semver",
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
    downloadText(report, "semver-report.txt");
    toast.success(copy.downloaded);
  }

  const hasInput =
    settings.mode === "compare"
      ? Boolean(inputs.left.trim() || inputs.right.trim())
      : Boolean(inputs.version.trim() || inputs.range.trim());

  const resultFields =
    result?.mode === "compare"
      ? [
          [copy.normalizedLeft, result.left.version],
          [copy.normalizedRight, result.right.version],
          [
            copy.relationship,
            `${result.left.version} ${comparisonSymbol(result.comparison)} ${result.right.version}`,
          ],
          [copy.comparison, String(result.comparison)],
        ]
      : result?.mode === "range"
        ? [
            [copy.normalizedVersion, result.version.version],
            [copy.satisfies, result.satisfies ? copy.yes : copy.no],
            [
              copy.matchedAlternative,
              result.matchedAlternative === null
                ? copy.none
                : String(result.matchedAlternative + 1),
            ],
          ]
        : [];

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-muted/20 flex flex-wrap items-end gap-3 border-b p-3 text-sm">
        <label className="flex min-w-64 flex-1 flex-col gap-1">
          <span className="text-xs font-medium">{copy.mode}</span>
          <Select
            value={settings.mode}
            onValueChange={(value) => changeMode(value as SemVerMode)}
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
          {settings.mode === "compare" ? (
            <div className="grid gap-4">
              <label className="flex flex-col gap-2">
                <span className="text-xs font-semibold">{copy.left}</span>
                <WorkspaceInput
                  aria-label={copy.left}
                  value={inputs.left}
                  maxLength={maximumSemVerInputLength}
                  placeholder={copy.versionPlaceholder}
                  className="font-mono"
                  onChange={(event) => updateInput("left", event.target.value)}
                />
              </label>
              <label className="flex flex-col gap-2">
                <span className="text-xs font-semibold">{copy.right}</span>
                <WorkspaceInput
                  aria-label={copy.right}
                  value={inputs.right}
                  maxLength={maximumSemVerInputLength}
                  placeholder={copy.versionPlaceholder}
                  className="font-mono"
                  onChange={(event) => updateInput("right", event.target.value)}
                />
              </label>
            </div>
          ) : (
            <div className="grid gap-4">
              <label className="flex flex-col gap-2">
                <span className="text-xs font-semibold">{copy.version}</span>
                <WorkspaceInput
                  aria-label={copy.version}
                  value={inputs.version}
                  maxLength={maximumSemVerInputLength}
                  placeholder={copy.versionPlaceholder}
                  className="font-mono"
                  onChange={(event) =>
                    updateInput("version", event.target.value)
                  }
                />
              </label>
              <label className="flex flex-col gap-2">
                <span className="text-xs font-semibold">{copy.range}</span>
                <WorkspaceInput
                  aria-label={copy.range}
                  value={inputs.range}
                  maxLength={maximumSemVerRangeLength}
                  placeholder={copy.rangePlaceholder}
                  className="font-mono"
                  onChange={(event) => updateInput("range", event.target.value)}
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
                {resultFields.map(([label, value]) => (
                  <ResultField
                    key={label}
                    label={label}
                    value={value}
                    copyLabel={copy.copy}
                    onCopy={() => void copyValue(value)}
                  />
                ))}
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
