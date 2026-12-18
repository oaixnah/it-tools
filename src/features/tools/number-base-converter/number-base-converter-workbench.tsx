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
  numberBaseConverterCopyFor,
  numberBaseConverterErrorCopyFor,
  type NumberBaseConverterCopy,
} from "@/lib/i18n/tool-copy/number-base-converter";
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
import { ToolErrorAlert } from "../tool-feedback-shared";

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

function operationLabel(
  operation: BitwiseOperation,
  copy: NumberBaseConverterCopy,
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

function modeLabel(mode: Mode, copy: NumberBaseConverterCopy) {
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
  const errors = numberBaseConverterErrorCopyFor(locale);
  const field =
    error.path === "right"
      ? errors.fieldRight
      : error.path === "shiftAmount"
        ? errors.fieldShiftAmount
        : error.path?.startsWith("outputRadices")
          ? errors.fieldOutputRadices
          : error.path === "bits"
            ? errors.fieldBits
            : error.path === "value"
              ? errors.fieldValue
              : errors.fieldInput;
  if (error.code === "EMPTY_INPUT") {
    return formatLocalizedCopy(errors.emptyInput, { field });
  }
  if (error.code === "LIMIT_EXCEEDED") {
    return error.path === "input"
      ? formatLocalizedCopy(errors.limitInput, {
          maximum: maximumIntegerBitLength,
        })
      : formatLocalizedCopy(errors.limitField, { field });
  }
  if (error.code === "UNSUPPORTED_VALUE") {
    return formatLocalizedCopy(errors.unsupportedField, { field });
  }
  return formatLocalizedCopy(errors.invalidField, { field });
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
  const copy = numberBaseConverterCopyFor(locale);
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
    await copyText(value, locale);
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
                formatLocalizedCopy(copy.radixLabel, {
                  radix: conversion.radix,
                }),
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
        {formatLocalizedCopy(copy.explicitNotice, {
          maximum: maximumIntegerBitLength,
        })}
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
            <ToolErrorAlert as="div" variant="block">
              {error}
            </ToolErrorAlert>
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
