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
import {
  WorkspaceCodeEditor as CodeEditor,
  WorkspaceInput,
} from "@/features/tools/workspace-fields";
import type { Locale } from "@/lib/i18n/config";
import {
  calculateMath,
  mathResultSignificantDigits,
  maximumAverageValueCount,
  maximumCombinatoricsN,
  maximumMathDecimalInputLength,
} from "@/lib/tools/math-calculator/transform";
import type {
  MathCalculatorRequest,
  MathCalculatorResult,
} from "@/lib/tools/math-calculator/types";
import type { ToolError } from "@/lib/tools/types";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { getCodeLanguage } from "../data-format/editor-language";
import { getEditorHistoryControls } from "../editor-history";
import { copyText, downloadText } from "../text/text-tool-shared";

type CalculatorMode = MathCalculatorRequest["mode"];
type CalculatorOperation = MathCalculatorRequest["operation"];
type InputKey =
  | "percentage"
  | "value"
  | "part"
  | "whole"
  | "original"
  | "current"
  | "left"
  | "right"
  | "targetLeft"
  | "values"
  | "n"
  | "r";

interface CalculatorSettings {
  mode: CalculatorMode;
  operation: CalculatorOperation;
}

type CalculatorInputs = Record<InputKey, string>;

interface CalculatorWorkbenchState {
  settings: CalculatorSettings;
  inputs: CalculatorInputs;
}

interface InputDefinition {
  key: InputKey;
  label: string;
  placeholder: string;
  multiline?: boolean;
}

const modes: CalculatorMode[] = [
  "percentage",
  "ratio",
  "average",
  "combinatorics",
];

const operationsByMode = {
  percentage: ["percentage-of", "what-percentage", "percentage-change"],
  ratio: ["simplify", "solve"],
  average: ["arithmetic-mean"],
  combinatorics: ["factorial", "permutation", "combination"],
} as const satisfies Record<CalculatorMode, readonly CalculatorOperation[]>;

const defaultSettings = {
  percentage: { mode: "percentage", operation: "percentage-of" },
  ratio: { mode: "ratio", operation: "simplify" },
  average: { mode: "average", operation: "arithmetic-mean" },
  combinatorics: { mode: "combinatorics", operation: "combination" },
} as const satisfies Record<CalculatorMode, CalculatorSettings>;

function createEmptyInputs(): CalculatorInputs {
  return {
    percentage: "",
    value: "",
    part: "",
    whole: "",
    original: "",
    current: "",
    left: "",
    right: "",
    targetLeft: "",
    values: "",
    n: "",
    r: "",
  };
}

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    mode: zh ? "计算类别" : "Calculation category",
    operation: zh ? "计算方式" : "Operation",
    calculate: zh ? "计算" : "Calculate",
    clear: zh ? "清空" : "Clear",
    inputs: zh ? "输入" : "Inputs",
    result: zh ? "计算结果" : "Calculation result",
    emptyResult: zh
      ? "填写数值并点击计算后，将在这里显示结果。"
      : "Enter values and choose Calculate to see the result.",
    precisionNotice: zh
      ? `有限数值在本地使用 IEEE-754 计算并最多显示 ${mathResultSignificantDigits} 位有效数字；排列组合使用精确整数，n 最大为 ${maximumCombinatoricsN.toLocaleString("en-US")}。`
      : `Finite values use local IEEE-754 arithmetic and up to ${mathResultSignificantDigits} significant digits. Combinatorics use exact integers with n up to ${maximumCombinatoricsN.toLocaleString("en-US")}.`,
    copyResult: zh ? "复制结果" : "Copy result",
    copyReport: zh ? "复制完整报告" : "Copy full report",
    downloadReport: zh ? "下载报告" : "Download report",
    downloaded: zh ? "已开始下载" : "Download started",
    copyFailed: zh ? "复制失败" : "Copy failed",
    modes: {
      percentage: zh ? "百分比" : "Percentage",
      ratio: zh ? "比例" : "Ratio",
      average: zh ? "平均数" : "Average",
      combinatorics: zh ? "排列组合" : "Combinatorics",
    } satisfies Record<CalculatorMode, string>,
    operations: {
      "percentage-of": zh ? "求某数的百分比" : "Percentage of a value",
      "what-percentage": zh ? "求占比" : "What percentage",
      "percentage-change": zh ? "求变化率" : "Percentage change",
      simplify: zh ? "化简比例" : "Simplify ratio",
      solve: zh ? "按比例求未知数" : "Solve proportion",
      "arithmetic-mean": zh ? "算术平均数" : "Arithmetic mean",
      factorial: zh ? "阶乘" : "Factorial",
      permutation: zh ? "排列" : "Permutation",
      combination: zh ? "组合" : "Combination",
    } satisfies Record<CalculatorOperation, string>,
    labels: {
      percentage: zh ? "百分比" : "Percentage",
      value: zh ? "数值" : "Value",
      part: zh ? "部分" : "Part",
      whole: zh ? "总体" : "Whole",
      original: zh ? "原始值" : "Original value",
      current: zh ? "当前值" : "Current value",
      left: zh ? "比例左项" : "Left ratio term",
      right: zh ? "比例右项" : "Right ratio term",
      targetLeft: zh ? "目标左项" : "Target left term",
      values: zh ? "数值列表" : "Value list",
      n: "n",
      r: "r",
      primaryResult: zh ? "结果" : "Result",
      simplifiedRatio: zh ? "最简比例" : "Simplified ratio",
      count: zh ? "数量" : "Count",
      sum: zh ? "总和" : "Sum",
      mean: zh ? "平均数" : "Mean",
    },
    placeholders: {
      decimal: zh ? "例如 12.5 或 2e3" : "For example, 12.5 or 2e3",
      positive: zh ? "输入大于 0 的数值" : "Enter a value greater than 0",
      integer: zh ? "输入非负整数" : "Enter a non-negative integer",
      values: zh
        ? `使用空格、逗号或换行分隔，最多 ${maximumAverageValueCount} 项`
        : `Separate up to ${maximumAverageValueCount} values with spaces, commas, or new lines`,
    },
  };
}

function isSettings(value: unknown): value is CalculatorSettings {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<CalculatorSettings>;
  return (
    modes.includes(candidate.mode as CalculatorMode) &&
    typeof candidate.operation === "string" &&
    operationsByMode[candidate.mode as CalculatorMode].includes(
      candidate.operation as never,
    )
  );
}

function isInputs(value: unknown): value is CalculatorInputs {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<CalculatorInputs>;
  return Object.keys(createEmptyInputs()).every(
    (key) => typeof candidate[key as InputKey] === "string",
  );
}

function parseAverageValues(value: string) {
  return value
    .trim()
    .split(/[\s,;]+/u)
    .filter(Boolean);
}

function requestFor({
  settings,
  inputs,
}: CalculatorWorkbenchState): MathCalculatorRequest {
  if (settings.mode === "percentage") {
    if (settings.operation === "percentage-of") {
      return {
        mode: "percentage",
        operation: "percentage-of",
        percentage: inputs.percentage,
        value: inputs.value,
      };
    }
    if (settings.operation === "what-percentage") {
      return {
        mode: "percentage",
        operation: "what-percentage",
        part: inputs.part,
        whole: inputs.whole,
      };
    }
    return {
      mode: "percentage",
      operation: "percentage-change",
      original: inputs.original,
      current: inputs.current,
    };
  }
  if (settings.mode === "ratio") {
    return settings.operation === "simplify"
      ? {
          mode: "ratio",
          operation: "simplify",
          left: inputs.left,
          right: inputs.right,
        }
      : {
          mode: "ratio",
          operation: "solve",
          left: inputs.left,
          right: inputs.right,
          targetLeft: inputs.targetLeft,
        };
  }
  if (settings.mode === "average") {
    return {
      mode: "average",
      operation: "arithmetic-mean",
      values: parseAverageValues(inputs.values),
    };
  }
  return settings.operation === "factorial"
    ? {
        mode: "combinatorics",
        operation: "factorial",
        n: inputs.n,
      }
    : {
        mode: "combinatorics",
        operation:
          settings.operation === "permutation" ? "permutation" : "combination",
        n: inputs.n,
        r: inputs.r,
      };
}

function inputLines(request: MathCalculatorRequest): string[] {
  switch (request.mode) {
    case "percentage":
      if (request.operation === "percentage-of") {
        return [
          `Percentage: ${request.percentage.trim()}`,
          `Value: ${request.value.trim()}`,
        ];
      }
      if (request.operation === "what-percentage") {
        return [
          `Part: ${request.part.trim()}`,
          `Whole: ${request.whole.trim()}`,
        ];
      }
      return [
        `Original: ${request.original.trim()}`,
        `Current: ${request.current.trim()}`,
      ];
    case "ratio":
      return [
        `Left: ${request.left.trim()}`,
        `Right: ${request.right.trim()}`,
        ...(request.operation === "solve"
          ? [`Target left: ${request.targetLeft.trim()}`]
          : []),
      ];
    case "average":
      return [`Values: ${request.values.join(", ")}`];
    case "combinatorics":
      return [
        `n: ${request.n.trim()}`,
        ...(request.operation === "factorial"
          ? []
          : [`r: ${request.r.trim()}`]),
      ];
  }
}

function resultLines(result: MathCalculatorResult): string[] {
  if (result.mode === "ratio" && result.operation === "simplify") {
    return [`Result: ${result.left}:${result.right}`];
  }
  if (result.mode === "average") {
    return [
      `Count: ${result.count}`,
      `Sum: ${result.sum}`,
      `Mean: ${result.mean}`,
    ];
  }
  return [`Result: ${result.result}`];
}

function formatReport(
  request: MathCalculatorRequest,
  result: MathCalculatorResult,
) {
  return [
    `Mode: ${request.mode}`,
    `Operation: ${request.operation}`,
    ...inputLines(request),
    ...resultLines(result),
  ].join("\n");
}

function resultText(result: MathCalculatorResult) {
  if (result.mode === "ratio" && result.operation === "simplify") {
    return `${result.left}:${result.right}`;
  }
  if (result.mode === "average") return result.mean;
  return result.result;
}

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  if (error.code === "EMPTY_INPUT") return "请填写所有必需的数值。";
  if (error.code === "LIMIT_EXCEEDED") {
    if (error.path === "values") {
      return `平均数最多接受 ${maximumAverageValueCount} 项。`;
    }
    if (error.path === "n" || error.path === "r") {
      return `排列组合参数不能超过 ${maximumCombinatoricsN.toLocaleString("en-US")}。`;
    }
    return `输入或结果超出允许范围；单个数值最多 ${maximumMathDecimalInputLength} 个字符。`;
  }
  if (error.path === "whole" || error.path === "original") {
    return "除数不能为零。";
  }
  if (error.path === "r") return "r 必须是小于或等于 n 的非负整数。";
  if (
    error.path === "left" ||
    error.path === "right" ||
    error.path === "targetLeft"
  ) {
    return "比例项必须是大于零的有效数值。";
  }
  return "输入格式无效，请检查数值与所选计算方式。";
}

function inputDefinitions(
  settings: CalculatorSettings,
  locale: Locale,
): InputDefinition[] {
  const copy = copyFor(locale);
  const decimal = copy.placeholders.decimal;
  const positive = copy.placeholders.positive;
  if (settings.mode === "percentage") {
    if (settings.operation === "percentage-of") {
      return [
        {
          key: "percentage",
          label: copy.labels.percentage,
          placeholder: decimal,
        },
        { key: "value", label: copy.labels.value, placeholder: decimal },
      ];
    }
    if (settings.operation === "what-percentage") {
      return [
        { key: "part", label: copy.labels.part, placeholder: decimal },
        { key: "whole", label: copy.labels.whole, placeholder: decimal },
      ];
    }
    return [
      { key: "original", label: copy.labels.original, placeholder: decimal },
      { key: "current", label: copy.labels.current, placeholder: decimal },
    ];
  }
  if (settings.mode === "ratio") {
    return [
      { key: "left", label: copy.labels.left, placeholder: positive },
      { key: "right", label: copy.labels.right, placeholder: positive },
      ...(settings.operation === "solve"
        ? [
            {
              key: "targetLeft" as const,
              label: copy.labels.targetLeft,
              placeholder: positive,
            },
          ]
        : []),
    ];
  }
  if (settings.mode === "average") {
    return [
      {
        key: "values",
        label: copy.labels.values,
        placeholder: copy.placeholders.values,
        multiline: true,
      },
    ];
  }
  return [
    {
      key: "n",
      label: copy.labels.n,
      placeholder: copy.placeholders.integer,
    },
    ...(settings.operation === "factorial"
      ? []
      : [
          {
            key: "r" as const,
            label: copy.labels.r,
            placeholder: copy.placeholders.integer,
          },
        ]),
  ];
}

function resultRows(result: MathCalculatorResult, locale: Locale) {
  const labels = copyFor(locale).labels;
  if (result.mode === "ratio" && result.operation === "simplify") {
    return [{ label: labels.simplifiedRatio, value: resultText(result) }];
  }
  if (result.mode === "average") {
    return [
      { label: labels.count, value: result.count },
      { label: labels.sum, value: result.sum },
      { label: labels.mean, value: result.mean },
    ];
  }
  return [{ label: labels.primaryResult, value: result.result }];
}

export function MathCalculatorWorkbench({ locale }: { locale: Locale }) {
  const copy = copyFor(locale);
  const [settings, setSettings] = React.useState<CalculatorSettings>(
    defaultSettings.percentage,
  );
  const [inputs, setInputs] =
    React.useState<CalculatorInputs>(createEmptyInputs);
  const [result, setResult] = React.useState<MathCalculatorResult | null>(null);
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
      setInputs(createEmptyInputs());
      clearResult();
      return true;
    },
    [clearResult],
  );

  useToolPresetAdapter({
    kind: "math-calculator",
    version: 1,
    capture: () => settings,
    apply: applySettings,
  });

  const execute = React.useCallback(
    (state: CalculatorWorkbenchState) => calculateMath(requestFor(state)),
    [],
  );

  React.useEffect(
    () =>
      registerRestore({
        kind: "math-calculator",
        hasContent: () =>
          Object.values(inputs).some((value) => value.length > 0) ||
          Boolean(result),
        restore: (snapshot: ToolHistorySnapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "math-calculator" ||
            !snapshot.state ||
            typeof snapshot.state !== "object"
          ) {
            return;
          }
          const state = snapshot.state as Partial<CalculatorWorkbenchState>;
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

  function resetForSettings(next: CalculatorSettings) {
    setSettings(next);
    setInputs(createEmptyInputs());
    clearResult();
  }

  function updateInput(key: InputKey, value: string) {
    if (inputs[key] === value) return;
    setInputs((current) => ({ ...current, [key]: value }));
    clearResult();
  }

  function run() {
    const state = { settings, inputs };
    const nextRequest = requestFor(state);
    const startedAt = Date.now();
    const next = calculateMath(nextRequest);
    if (!next.ok) {
      setResult(null);
      setError(localizedError(next.error, locale));
      return;
    }
    setResult(next.value);
    setError(null);
    void recordSuccess({
      action: settings.operation,
      startedAt,
      input: nextRequest,
      output: next.value,
      detail: resultLines(next.value).join(" · "),
      snapshot: {
        version: 1,
        kind: "math-calculator",
        state,
      },
    });
  }

  function clear() {
    setInputs(createEmptyInputs());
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
    downloadText(report, "math-calculator-report.txt");
    toast.success(copy.downloaded);
  }

  const definitions = inputDefinitions(settings, locale);
  const hasInput = definitions.some(({ key }) => inputs[key].trim());

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-muted/20 flex flex-wrap items-end gap-3 border-b p-3 text-sm">
        <label className="flex min-w-48 flex-1 flex-col gap-1">
          <span className="text-xs font-medium">{copy.mode}</span>
          <Select
            value={settings.mode}
            onValueChange={(value) =>
              resetForSettings(defaultSettings[value as CalculatorMode])
            }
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

        <label className="flex min-w-56 flex-[2] flex-col gap-1">
          <span className="text-xs font-medium">{copy.operation}</span>
          <Select
            value={settings.operation}
            onValueChange={(value) =>
              resetForSettings({
                mode: settings.mode,
                operation: value as CalculatorOperation,
              })
            }
          >
            <SelectTrigger
              aria-label={copy.operation}
              controlSize="sm"
              className="w-full"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {operationsByMode[settings.mode].map((operation) => (
                <SelectItem key={operation} value={operation}>
                  {copy.operations[operation]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>

        <div className="flex gap-2">
          <Button type="button" size="sm" disabled={!hasInput} onClick={run}>
            <Play />
            {copy.calculate}
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={clear}>
            <Eraser />
            {copy.clear}
          </Button>
        </div>
      </div>

      <p className="flex items-start gap-2 border-b px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
        <TriangleAlert className="mt-0.5 size-4 shrink-0" />
        {copy.precisionNotice}
      </p>

      <div className="grid flex-1 lg:grid-cols-2 lg:divide-x">
        <section className="flex min-h-72 flex-col gap-4 p-3">
          <h2 className="text-xs font-semibold">{copy.inputs}</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {definitions.map((definition) => (
              <div
                key={definition.key}
                className={
                  definition.multiline
                    ? "flex flex-col gap-2 sm:col-span-2"
                    : "flex flex-col gap-2"
                }
              >
                <span
                  id={`math-calculator-${definition.key}-label`}
                  className="text-xs font-semibold"
                >
                  {definition.label}
                </span>
                {definition.multiline ? (
                  <CodeEditor
                    ariaLabelledBy={`math-calculator-${definition.key}-label`}
                    value={inputs[definition.key]}
                    placeholder={definition.placeholder}
                    className="min-h-40 font-mono"
                    language={getCodeLanguage("plain-text")}
                    languageName="plain-text"
                    historyControls={getEditorHistoryControls(locale)}
                    onChange={(value) => updateInput(definition.key, value)}
                  />
                ) : (
                  <WorkspaceInput
                    aria-label={definition.label}
                    value={inputs[definition.key]}
                    placeholder={definition.placeholder}
                    className="font-mono"
                    onChange={(event) =>
                      updateInput(definition.key, event.target.value)
                    }
                  />
                )}
              </div>
            ))}
          </div>
          {error ? (
            <div
              role="alert"
              className="border-destructive/40 bg-destructive/10 text-destructive rounded-md border p-3 text-sm"
            >
              {error}
            </div>
          ) : null}
        </section>

        <section className="flex min-h-96 flex-col p-3" aria-live="polite">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <h2 className="mr-auto text-xs font-semibold">{copy.result}</h2>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={!result}
              onClick={() => void copyValue(result ? resultText(result) : "")}
            >
              <Clipboard />
              {copy.copyResult}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={!result}
              onClick={() => void copyValue(report)}
            >
              <Clipboard />
              {copy.copyReport}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={!result}
              onClick={downloadReport}
            >
              <Download />
              {copy.downloadReport}
            </Button>
          </div>
          {!result ? (
            <p className="text-muted-foreground m-auto max-w-md text-center text-sm">
              {copy.emptyResult}
            </p>
          ) : (
            <div className="grid gap-3">
              {resultRows(result, locale).map((row) => (
                <label key={row.label} className="flex flex-col gap-2">
                  <span className="text-xs font-semibold">{row.label}</span>
                  <Input
                    aria-label={row.label}
                    readOnly
                    value={row.value}
                    className="font-mono"
                  />
                </label>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
