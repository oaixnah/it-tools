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
  evaluateSemVer,
  maximumSemVerInputLength,
  maximumSemVerRangeLength,
} from "@/lib/tools/semver/transform";
import type { SemVerRequest, SemVerResult } from "@/lib/tools/semver/types";
import type { ToolError } from "@/lib/tools/types";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { copyText, downloadText } from "../text/text-tool-shared";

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

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    mode: zh ? "操作模式" : "Operation mode",
    modes: {
      compare: zh ? "比较版本" : "Compare versions",
      range: zh ? "测试版本范围" : "Test version range",
    } satisfies Record<SemVerMode, string>,
    run: zh ? "运行" : "Run",
    clear: zh ? "清空" : "Clear",
    inputs: zh ? "SemVer 输入" : "SemVer input",
    result: zh ? "求值结果" : "Evaluation result",
    left: zh ? "左侧版本" : "Left version",
    right: zh ? "右侧版本" : "Right version",
    version: zh ? "待测试版本" : "Version to test",
    range: zh ? "版本范围" : "Version range",
    versionPlaceholder: zh
      ? "例如 1.2.3-beta.1+build.5"
      : "For example, 1.2.3-beta.1+build.5",
    rangePlaceholder: zh
      ? "例如 ^1.2.3 || ~2.0.0"
      : "For example, ^1.2.3 || ~2.0.0",
    normalizedLeft: zh ? "规范左侧版本" : "Normalized left version",
    normalizedRight: zh ? "规范右侧版本" : "Normalized right version",
    relationship: zh ? "优先级关系" : "Precedence relationship",
    comparison: zh ? "比较值" : "Comparison value",
    normalizedVersion: zh ? "规范版本" : "Normalized version",
    satisfies: zh ? "是否满足范围" : "Satisfies range",
    matchedAlternative: zh ? "匹配分支" : "Matched alternative",
    yes: zh ? "是" : "Yes",
    no: zh ? "否" : "No",
    none: zh ? "无" : "None",
    emptyResult: zh
      ? "输入严格 SemVer 并运行后，将在这里显示比较或范围结果。"
      : "Enter strict SemVer values and choose Run to see comparison or range results.",
    notice: zh
      ? "所有求值都在本地完成。版本必须符合 SemVer 2.0 严格格式；范围支持比较符、AND、||、连字符、~、^、部分版本和通配符。预发布版本仅匹配同核心版本的显式预发布比较符。"
      : "All evaluation stays local. Versions must use strict SemVer 2.0 syntax. Ranges support comparators, AND, ||, hyphens, ~, ^, partial versions, and wildcards. Prereleases only match explicit prerelease comparators with the same core version.",
    copy: zh ? "复制" : "Copy",
    copyReport: zh ? "复制完整报告" : "Copy full report",
    downloadReport: zh ? "下载报告" : "Download report",
    downloaded: zh ? "已开始下载" : "Download started",
    copyFailed: zh ? "复制失败" : "Copy failed",
  };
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
  const field =
    error.path === "left"
      ? "左侧版本"
      : error.path === "right"
        ? "右侧版本"
        : error.path === "version"
          ? "待测试版本"
          : error.path === "range"
            ? "版本范围"
            : "操作模式";

  if (error.code === "EMPTY_INPUT") return `请输入${field}。`;
  if (error.code === "LIMIT_EXCEEDED") {
    return error.path === "range"
      ? `版本范围最多 ${maximumSemVerRangeLength} 个字符。`
      : `语义化版本最多 ${maximumSemVerInputLength} 个字符。`;
  }
  if (error.code === "UNSUPPORTED_VALUE") return "所选操作模式不受支持。";
  if (error.path === "range") {
    return "版本范围无效；请使用受支持的比较符、AND、||、连字符、~、^、部分版本或通配符。";
  }
  return `${field}无效；请输入包含主版本、次版本和修订号的严格 SemVer 2.0 版本。`;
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
  const copy = copyFor(locale);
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
    try {
      await copyText(value, locale);
    } catch {
      toast.error(copy.copyFailed);
    }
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
