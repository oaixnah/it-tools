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
  convertNumberBase,
  maximumIntegerBitLength,
} from "@/lib/tools/number-base-converter/transform";
import type {
  BitwiseOperation,
  Ieee754Format,
  NumberBaseBitWidth,
  NumberBaseConverterRequest,
  NumberBaseConverterResult,
} from "@/lib/tools/number-base-converter/types";
import type { ToolError } from "@/lib/tools/types";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { copyText, downloadText } from "../text/text-tool-shared";

type Mode = NumberBaseConverterRequest["mode"];
type IeeeDirection = "encode" | "decode";

interface SafeSettings {
  mode: Mode;
  inputRadix: number;
  outputRadices: string;
  bitWidth: NumberBaseBitWidth;
  operation: BitwiseOperation;
  ieeeDirection: IeeeDirection;
  ieeeFormat: Ieee754Format;
}

interface WorkbenchState {
  settings: SafeSettings;
  input: string;
  right: string;
  shiftAmount: string;
}

const modes: Mode[] = ["integer", "twos-complement", "bitwise", "ieee754"];
const bitWidths: NumberBaseBitWidth[] = [8, 16, 32, 64];
const operations: BitwiseOperation[] = [
  "and",
  "or",
  "xor",
  "not",
  "left-shift",
  "logical-right-shift",
  "arithmetic-right-shift",
];
const defaultSettings: SafeSettings = {
  mode: "integer",
  inputRadix: 10,
  outputRadices: "2, 8, 10, 16",
  bitWidth: 32,
  operation: "and",
  ieeeDirection: "encode",
  ieeeFormat: "binary64",
};

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    mode: zh ? "转换模式" : "Conversion mode",
    integer: zh ? "整数进制" : "Integer bases",
    twosComplement: zh ? "二进制补码" : "Two's complement",
    bitwise: zh ? "位运算" : "Bitwise",
    ieee754: "IEEE-754",
    inputRadix: zh ? "输入基数" : "Input base",
    outputRadices: zh ? "输出基数" : "Output bases",
    outputRadicesPlaceholder: zh
      ? "以逗号分隔，例如 2, 8, 10, 16"
      : "Comma separated, for example 2, 8, 10, 16",
    bitWidth: zh ? "位宽" : "Bit width",
    operation: zh ? "运算" : "Operation",
    direction: zh ? "方向" : "Direction",
    encode: zh ? "十进制编码" : "Encode decimal",
    decode: zh ? "位模式解码" : "Decode bit pattern",
    format: zh ? "浮点格式" : "Floating-point format",
    input: zh ? "输入值" : "Input value",
    left: zh ? "左操作数" : "Left operand",
    right: zh ? "右操作数" : "Right operand",
    shiftAmount: zh ? "移位量" : "Shift amount",
    integerPlaceholder: zh ? "例如 255" : "For example, 255",
    ieeeEncodePlaceholder: zh
      ? "例如 -0、1.5、Infinity 或 NaN"
      : "For example, -0, 1.5, Infinity, or NaN",
    ieeeDecodePlaceholder: zh
      ? "十六进制位模式，例如 3FF0000000000000"
      : "Hex bit pattern, for example 3FF0000000000000",
    hexadecimalBitPattern: zh ? "十六进制位模式" : "Hexadecimal bit pattern",
    convert: zh ? "转换" : "Convert",
    clear: zh ? "清空" : "Clear",
    result: zh ? "转换结果" : "Conversion result",
    emptyResult: zh
      ? "输入数值并点击转换后，将在这里显示规范化结果。"
      : "Enter a value and choose Convert to see normalized results.",
    explicitNotice: zh
      ? `整数基数必须显式指定，最多 ${maximumIntegerBitLength} 位；固定位宽运算会按所选位宽截断。`
      : `Integer bases are explicit and limited to ${maximumIntegerBitLength} bits. Fixed-width operations truncate to the selected width.`,
    copyValue: zh ? "复制" : "Copy",
    copyReport: zh ? "复制完整报告" : "Copy full report",
    downloadReport: zh ? "下载报告" : "Download report",
    downloaded: zh ? "已开始下载" : "Download started",
    copyFailed: zh ? "复制失败" : "Copy failed",
    decimal: zh ? "十进制" : "Decimal",
    bitPattern: zh ? "位模式" : "Bit pattern",
    hexadecimal: zh ? "十六进制" : "Hexadecimal",
    unsignedDecimal: zh ? "无符号十进制" : "Unsigned decimal",
    signedDecimal: zh ? "有符号十进制" : "Signed decimal",
    value: zh ? "表示值" : "Represented value",
    classification: zh ? "分类" : "Classification",
    signBit: zh ? "符号位" : "Sign bit",
    exponentBits: zh ? "指数位" : "Exponent bits",
    fractionBits: zh ? "小数位" : "Fraction bits",
    unbiasedExponent: zh ? "无偏指数" : "Unbiased exponent",
    and: "AND",
    or: "OR",
    xor: "XOR",
    not: "NOT",
    leftShift: zh ? "左移" : "Left shift",
    logicalRightShift: zh ? "逻辑右移" : "Logical right shift",
    arithmeticRightShift: zh ? "算术右移" : "Arithmetic right shift",
  };
}

function operationLabel(
  operation: BitwiseOperation,
  copy: ReturnType<typeof copyFor>,
) {
  const labels: Record<BitwiseOperation, string> = {
    and: copy.and,
    or: copy.or,
    xor: copy.xor,
    not: copy.not,
    "left-shift": copy.leftShift,
    "logical-right-shift": copy.logicalRightShift,
    "arithmetic-right-shift": copy.arithmeticRightShift,
  };
  return labels[operation];
}

function modeLabel(mode: Mode, copy: ReturnType<typeof copyFor>) {
  return {
    integer: copy.integer,
    "twos-complement": copy.twosComplement,
    bitwise: copy.bitwise,
    ieee754: copy.ieee754,
  }[mode];
}

function isSettings(value: unknown): value is SafeSettings {
  if (!value || typeof value !== "object") return false;
  const next = value as Partial<SafeSettings>;
  return (
    modes.includes(next.mode as Mode) &&
    Number.isInteger(next.inputRadix) &&
    Number(next.inputRadix) >= 2 &&
    Number(next.inputRadix) <= 36 &&
    typeof next.outputRadices === "string" &&
    bitWidths.includes(next.bitWidth as NumberBaseBitWidth) &&
    operations.includes(next.operation as BitwiseOperation) &&
    (next.ieeeDirection === "encode" || next.ieeeDirection === "decode") &&
    (next.ieeeFormat === "binary32" || next.ieeeFormat === "binary64")
  );
}

function parseOutputRadices(value: string) {
  if (value.trim() === "") return [];
  return value.split(",").map((part) => {
    const normalized = part.trim();
    return normalized === "" ? Number.NaN : Number(normalized);
  });
}

function numberFromInput(value: string) {
  return value.trim() === "" ? Number.NaN : Number(value);
}

function requestFor(state: WorkbenchState): NumberBaseConverterRequest {
  const { settings, input, right, shiftAmount } = state;
  if (settings.mode === "integer") {
    return {
      mode: "integer",
      input,
      inputRadix: settings.inputRadix,
      outputRadices: parseOutputRadices(settings.outputRadices),
    };
  }
  if (settings.mode === "twos-complement") {
    return {
      mode: "twos-complement",
      input,
      inputRadix: settings.inputRadix,
      bitWidth: settings.bitWidth,
    };
  }
  if (settings.mode === "ieee754") {
    return settings.ieeeDirection === "encode"
      ? {
          mode: "ieee754",
          direction: "encode",
          format: settings.ieeeFormat,
          value: input,
        }
      : {
          mode: "ieee754",
          direction: "decode",
          format: settings.ieeeFormat,
          bits: input,
        };
  }
  if (
    settings.operation === "and" ||
    settings.operation === "or" ||
    settings.operation === "xor"
  ) {
    return {
      mode: "bitwise",
      operation: settings.operation,
      left: input,
      right,
      inputRadix: settings.inputRadix,
      bitWidth: settings.bitWidth,
    };
  }
  if (settings.operation === "not") {
    return {
      mode: "bitwise",
      operation: "not",
      left: input,
      inputRadix: settings.inputRadix,
      bitWidth: settings.bitWidth,
    };
  }
  return {
    mode: "bitwise",
    operation: settings.operation,
    left: input,
    shiftAmount: numberFromInput(shiftAmount),
    inputRadix: settings.inputRadix,
    bitWidth: settings.bitWidth,
  };
}

function formatReport(result: NumberBaseConverterResult) {
  if (result.mode === "integer") {
    return [
      "Mode: integer",
      `Decimal: ${result.decimal}`,
      ...result.conversions.map(
        (conversion) => `Base ${conversion.radix}: ${conversion.value}`,
      ),
    ].join("\n");
  }
  if (result.mode === "twos-complement" || result.mode === "bitwise") {
    return [
      `Mode: ${result.mode}`,
      ...(result.mode === "bitwise" ? [`Operation: ${result.operation}`] : []),
      `Bit width: ${result.bitWidth}`,
      `Bit pattern: ${result.bitPattern}`,
      `Hexadecimal: ${result.hexadecimal}`,
      `Unsigned decimal: ${result.unsignedDecimal}`,
      `Signed decimal: ${result.signedDecimal}`,
    ].join("\n");
  }
  return [
    "Mode: ieee754",
    `Direction: ${result.direction}`,
    `Format: ${result.format}`,
    `Represented value: ${result.value}`,
    `Classification: ${result.classification}`,
    `Sign bit: ${result.signBit}`,
    `Exponent bits: ${result.exponentBits}`,
    `Fraction bits: ${result.fractionBits}`,
    `Unbiased exponent: ${result.unbiasedExponent ?? "N/A"}`,
    `Bit pattern: ${result.bitPattern}`,
    `Hexadecimal: ${result.hexadecimal}`,
  ].join("\n");
}

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  const field =
    error.path === "right"
      ? "右操作数"
      : error.path === "shiftAmount"
        ? "移位量"
        : error.path?.startsWith("outputRadices")
          ? "输出基数"
          : error.path === "bits"
            ? "十六进制位模式"
            : error.path === "value"
              ? "十进制浮点值"
              : "输入值";
  if (error.code === "EMPTY_INPUT") return `请输入${field}。`;
  if (error.code === "LIMIT_EXCEEDED") {
    return error.path === "input"
      ? `输入值超出所选范围，整数最多为 ${maximumIntegerBitLength} 位。`
      : `${field}超出允许范围。`;
  }
  if (error.code === "UNSUPPORTED_VALUE") return `${field}不受支持。`;
  return `${field}格式无效，请检查当前模式、基数和位宽。`;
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

export function NumberBaseConverterWorkbench({ locale }: { locale: Locale }) {
  const copy = copyFor(locale);
  const [settings, setSettings] = React.useState<SafeSettings>(defaultSettings);
  const [input, setInput] = React.useState("");
  const [right, setRight] = React.useState("");
  const [shiftAmount, setShiftAmount] = React.useState("");
  const [result, setResult] = React.useState<NumberBaseConverterResult | null>(
    null,
  );
  const [error, setError] = React.useState<string | null>(null);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  const report = result ? formatReport(result) : "";
  useToolTextOutput(report);

  const clearResult = React.useCallback(() => {
    setResult(null);
    setError(null);
  }, []);

  const applySettings = React.useCallback(
    (value: unknown) => {
      if (!isSettings(value)) return false;
      setSettings(value);
      clearResult();
      return true;
    },
    [clearResult],
  );

  useToolPresetAdapter({
    kind: "number-base-converter",
    version: 1,
    capture: () => settings,
    apply: applySettings,
  });

  const execute = React.useCallback(
    (state: WorkbenchState) => convertNumberBase(requestFor(state)),
    [],
  );

  React.useEffect(
    () =>
      registerRestore({
        kind: "number-base-converter",
        hasContent: () => Boolean(input || right || shiftAmount || result),
        restore: (snapshot: ToolHistorySnapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "number-base-converter" ||
            !snapshot.state ||
            typeof snapshot.state !== "object"
          ) {
            return;
          }
          const state = snapshot.state as Partial<WorkbenchState>;
          if (
            !isSettings(state.settings) ||
            typeof state.input !== "string" ||
            typeof state.right !== "string" ||
            typeof state.shiftAmount !== "string"
          ) {
            return;
          }
          const restoredState: WorkbenchState = {
            settings: state.settings,
            input: state.input,
            right: state.right,
            shiftAmount: state.shiftAmount,
          };
          const restored = execute(restoredState);
          setSettings(state.settings);
          setInput(state.input);
          setRight(state.right);
          setShiftAmount(state.shiftAmount);
          setResult(restored.ok ? restored.value : null);
          setError(restored.ok ? null : localizedError(restored.error, locale));
        },
      }),
    [execute, input, locale, registerRestore, result, right, shiftAmount],
  );

  function updateSettings(next: Partial<SafeSettings>) {
    setSettings((current) => ({ ...current, ...next }));
    clearResult();
  }

  function run() {
    const state = { settings, input, right, shiftAmount };
    const request = requestFor(state);
    const startedAt = Date.now();
    const next = convertNumberBase(request);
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
      input: request,
      output: next.value,
      detail: formatReport(next.value).split("\n")[0],
      snapshot: {
        version: 1,
        kind: "number-base-converter",
        state,
      },
    });
  }

  function clear() {
    setInput("");
    setRight("");
    setShiftAmount("");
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
    downloadText(report, "number-base-converter-report.txt");
    toast.success(copy.downloaded);
  }

  const isBinaryOperation =
    settings.operation === "and" ||
    settings.operation === "or" ||
    settings.operation === "xor";
  const isShiftOperation =
    settings.operation === "left-shift" ||
    settings.operation === "logical-right-shift" ||
    settings.operation === "arithmetic-right-shift";
  const inputLabel =
    settings.mode === "bitwise"
      ? copy.left
      : settings.mode === "ieee754"
        ? settings.ieeeDirection === "encode"
          ? copy.value
          : copy.hexadecimalBitPattern
        : copy.input;
  const inputPlaceholder =
    settings.mode === "ieee754"
      ? settings.ieeeDirection === "encode"
        ? copy.ieeeEncodePlaceholder
        : copy.ieeeDecodePlaceholder
      : copy.integerPlaceholder;

  const fields: Array<[string, string]> = result
    ? result.mode === "integer"
      ? [
          [copy.decimal, result.decimal],
          ...result.conversions.map(
            (conversion) =>
              [
                locale === "zh"
                  ? `${conversion.radix} 进制`
                  : `Base ${conversion.radix}`,
                conversion.value,
              ] as [string, string],
          ),
        ]
      : result.mode === "twos-complement" || result.mode === "bitwise"
        ? [
            [copy.bitPattern, result.bitPattern],
            [copy.hexadecimal, result.hexadecimal],
            [copy.unsignedDecimal, result.unsignedDecimal],
            [copy.signedDecimal, result.signedDecimal],
          ]
        : [
            [copy.value, result.value],
            [copy.classification, result.classification],
            [copy.signBit, String(result.signBit)],
            [copy.exponentBits, result.exponentBits],
            [copy.fractionBits, result.fractionBits],
            [
              copy.unbiasedExponent,
              result.unbiasedExponent === null
                ? "N/A"
                : String(result.unbiasedExponent),
            ],
            [copy.bitPattern, result.bitPattern],
            [copy.hexadecimal, result.hexadecimal],
          ]
    : [];

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-muted/20 flex flex-wrap items-end gap-3 border-b p-3 text-sm">
        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium">{copy.mode}</span>
          <Select
            value={settings.mode}
            onValueChange={(value) => updateSettings({ mode: value as Mode })}
          >
            <SelectTrigger
              aria-label={copy.mode}
              controlSize="sm"
              className="w-48"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {modes.map((mode) => (
                <SelectItem key={mode} value={mode}>
                  {modeLabel(mode, copy)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>

        {settings.mode !== "ieee754" ? (
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium">{copy.inputRadix}</span>
            <Input
              aria-label={copy.inputRadix}
              type="number"
              min={2}
              max={36}
              value={settings.inputRadix}
              onChange={(event) =>
                updateSettings({ inputRadix: Number(event.target.value) })
              }
              controlSize="sm"
              className="w-28"
            />
          </label>
        ) : (
          <>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-medium">{copy.direction}</span>
              <Select
                value={settings.ieeeDirection}
                onValueChange={(value) =>
                  updateSettings({ ieeeDirection: value as IeeeDirection })
                }
              >
                <SelectTrigger
                  aria-label={copy.direction}
                  controlSize="sm"
                  className="w-44"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="encode">{copy.encode}</SelectItem>
                  <SelectItem value="decode">{copy.decode}</SelectItem>
                </SelectContent>
              </Select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-medium">{copy.format}</span>
              <Select
                value={settings.ieeeFormat}
                onValueChange={(value) =>
                  updateSettings({ ieeeFormat: value as Ieee754Format })
                }
              >
                <SelectTrigger
                  aria-label={copy.format}
                  controlSize="sm"
                  className="w-32"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="binary32">binary32</SelectItem>
                  <SelectItem value="binary64">binary64</SelectItem>
                </SelectContent>
              </Select>
            </label>
          </>
        )}

        {settings.mode === "integer" ? (
          <label className="flex min-w-60 flex-1 flex-col gap-1">
            <span className="text-xs font-medium">{copy.outputRadices}</span>
            <Input
              aria-label={copy.outputRadices}
              value={settings.outputRadices}
              placeholder={copy.outputRadicesPlaceholder}
              onChange={(event) =>
                updateSettings({ outputRadices: event.target.value })
              }
              controlSize="sm"
            />
          </label>
        ) : null}

        {settings.mode === "twos-complement" || settings.mode === "bitwise" ? (
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium">{copy.bitWidth}</span>
            <Select
              value={String(settings.bitWidth)}
              onValueChange={(value) =>
                updateSettings({
                  bitWidth: Number(value) as NumberBaseBitWidth,
                })
              }
            >
              <SelectTrigger
                aria-label={copy.bitWidth}
                controlSize="sm"
                className="w-28"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {bitWidths.map((width) => (
                  <SelectItem key={width} value={String(width)}>
                    {width}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
        ) : null}

        {settings.mode === "bitwise" ? (
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium">{copy.operation}</span>
            <Select
              value={settings.operation}
              onValueChange={(value) =>
                updateSettings({ operation: value as BitwiseOperation })
              }
            >
              <SelectTrigger
                aria-label={copy.operation}
                controlSize="sm"
                className="w-48"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {operations.map((operation) => (
                  <SelectItem key={operation} value={operation}>
                    {operationLabel(operation, copy)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
        ) : null}

        <div className="flex gap-2">
          <Button
            type="button"
            size="sm"
            disabled={!input.trim()}
            onClick={run}
          >
            <Play />
            {copy.convert}
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={clear}>
            <Eraser />
            {copy.clear}
          </Button>
        </div>
      </div>

      <p className="flex items-start gap-2 border-b px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
        <TriangleAlert className="mt-0.5 size-4 shrink-0" />
        {copy.explicitNotice}
      </p>

      <div className="grid flex-1 lg:grid-cols-2 lg:divide-x">
        <section className="flex min-h-72 flex-col gap-4 p-3">
          <label className="flex flex-col gap-2">
            <span className="text-xs font-semibold">{inputLabel}</span>
            <WorkspaceInput
              aria-label={inputLabel}
              value={input}
              placeholder={inputPlaceholder}
              className="font-mono"
              onChange={(event) => {
                const next = event.target.value;
                setInput(next);
                if (next !== input) clearResult();
              }}
            />
          </label>
          {settings.mode === "bitwise" && isBinaryOperation ? (
            <label className="flex flex-col gap-2">
              <span className="text-xs font-semibold">{copy.right}</span>
              <Input
                aria-label={copy.right}
                value={right}
                className="font-mono"
                onChange={(event) => {
                  setRight(event.target.value);
                  clearResult();
                }}
              />
            </label>
          ) : null}
          {settings.mode === "bitwise" && isShiftOperation ? (
            <label className="flex flex-col gap-2">
              <span className="text-xs font-semibold">{copy.shiftAmount}</span>
              <Input
                aria-label={copy.shiftAmount}
                type="number"
                min={0}
                max={settings.bitWidth - 1}
                value={shiftAmount}
                onChange={(event) => {
                  setShiftAmount(event.target.value);
                  clearResult();
                }}
                controlSize="sm"
              />
            </label>
          ) : null}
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
              {fields.map(([label, value]) => (
                <ResultField
                  key={label}
                  label={label}
                  value={value}
                  copyLabel={copy.copyValue}
                  onCopy={() => void copyValue(value)}
                />
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
