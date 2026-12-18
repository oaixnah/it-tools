"use client";

import {
  ArrowLeftRight,
  Clipboard,
  Download,
  Eraser,
  Play,
  TriangleAlert,
} from "lucide-react";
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
  unitConverterCopyFor,
  unitConverterErrorCopyFor,
  unitConverterUnitNamesFor,
  type UnitConverterUnitNames,
} from "@/lib/i18n/tool-copy/unit-converter";
import {
  convertUnit,
  maximumUnitInputLength,
  unitCatalog,
  unitConversionSignificantDigits,
} from "@/lib/tools/unit-converter/transform";
import type {
  UnitCategory,
  UnitConversionRequest,
  UnitConversionResult,
  UnitIdByCategory,
} from "@/lib/tools/unit-converter/types";
import type { ToolError } from "@/lib/tools/types";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { copyText, downloadText } from "../text/text-tool-shared";
import { ToolErrorAlert } from "../tool-feedback-shared";

type AnyUnitId = UnitIdByCategory[UnitCategory];

interface UnitSettings {
  category: UnitCategory;
  fromUnit: AnyUnitId;
  toUnit: AnyUnitId;
}

interface UnitWorkbenchState {
  settings: UnitSettings;
  input: string;
}

const categories = Object.keys(unitCatalog) as UnitCategory[];
const categoryDefaults: Record<UnitCategory, UnitSettings> = {
  length: {
    category: "length",
    fromUnit: "meter",
    toUnit: "foot",
  },
  area: {
    category: "area",
    fromUnit: "square-meter",
    toUnit: "square-foot",
  },
  mass: {
    category: "mass",
    fromUnit: "kilogram",
    toUnit: "pound",
  },
  temperature: {
    category: "temperature",
    fromUnit: "celsius",
    toUnit: "fahrenheit",
  },
  speed: {
    category: "speed",
    fromUnit: "kilometer-per-hour",
    toUnit: "mile-per-hour",
  },
  pressure: {
    category: "pressure",
    fromUnit: "kilopascal",
    toUnit: "pound-per-square-inch",
  },
  energy: {
    category: "energy",
    fromUnit: "kilowatt-hour",
    toUnit: "kilojoule",
  },
  "data-capacity": {
    category: "data-capacity",
    fromUnit: "megabyte",
    toUnit: "mebibyte",
  },
};

function unitName(id: AnyUnitId, unitNames: UnitConverterUnitNames) {
  return unitNames[id];
}

function unitSymbol(category: UnitCategory, id: AnyUnitId) {
  return unitCatalog[category].find((definition) => definition.id === id)
    ?.symbol;
}

function unitLabel(
  category: UnitCategory,
  id: AnyUnitId,
  unitNames: UnitConverterUnitNames,
) {
  const symbol = unitSymbol(category, id);
  const name = unitName(id, unitNames);
  return symbol ? `${name} (${symbol})` : name;
}

function isSettings(value: unknown): value is UnitSettings {
  if (!value || typeof value !== "object") return false;
  const next = value as Partial<UnitSettings>;
  if (!categories.includes(next.category as UnitCategory)) return false;
  const category = next.category as UnitCategory;
  const ids = unitCatalog[category].map(({ id }) => id);
  return (
    typeof next.fromUnit === "string" &&
    typeof next.toUnit === "string" &&
    ids.includes(next.fromUnit as never) &&
    ids.includes(next.toUnit as never)
  );
}

function requestFor(state: UnitWorkbenchState): UnitConversionRequest {
  return {
    category: state.settings.category,
    value: state.input,
    fromUnit: state.settings.fromUnit,
    toUnit: state.settings.toUnit,
  } as UnitConversionRequest;
}

function formatReport(result: UnitConversionResult) {
  const fromSymbol = unitSymbol(result.category, result.fromUnit);
  const toSymbol = unitSymbol(result.category, result.toUnit);
  return [
    `Category: ${result.category}`,
    `Input: ${result.inputValue}${fromSymbol ? ` ${fromSymbol}` : ""}`,
    `Output: ${result.convertedValue}${toSymbol ? ` ${toSymbol}` : ""}`,
  ].join("\n");
}

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  const errors = unitConverterErrorCopyFor(locale);
  if (error.code === "EMPTY_INPUT") return errors.emptyInput;
  if (error.code === "LIMIT_EXCEEDED") {
    return formatLocalizedCopy(errors.limitExceeded, {
      maximum: maximumUnitInputLength,
    });
  }
  if (error.path === "category") return errors.unsupportedCategory;
  if (error.path === "fromUnit") return errors.invalidFromUnit;
  if (error.path === "toUnit") return errors.invalidToUnit;
  return errors.invalidInput;
}

export function UnitConverterWorkbench({ locale }: { locale: Locale }) {
  const copy = unitConverterCopyFor(locale);
  const unitNames = unitConverterUnitNamesFor(locale);
  const [settings, setSettings] = React.useState<UnitSettings>(
    categoryDefaults.length,
  );
  const [input, setInput] = React.useState("");
  const [result, setResult] = React.useState<UnitConversionResult | null>(null);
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
    kind: "unit-converter",
    version: 1,
    capture: () => settings,
    apply: applySettings,
  });

  const execute = React.useCallback(
    (state: UnitWorkbenchState) => convertUnit(requestFor(state)),
    [],
  );

  React.useEffect(
    () =>
      registerRestore({
        kind: "unit-converter",
        hasContent: () => Boolean(input || result),
        restore: (snapshot: ToolHistorySnapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "unit-converter" ||
            !snapshot.state ||
            typeof snapshot.state !== "object"
          ) {
            return;
          }
          const state = snapshot.state as Partial<UnitWorkbenchState>;
          if (!isSettings(state.settings) || typeof state.input !== "string") {
            return;
          }
          const restoredState = {
            settings: state.settings,
            input: state.input,
          };
          const restored = execute(restoredState);
          setSettings(state.settings);
          setInput(state.input);
          setResult(restored.ok ? restored.value : null);
          setError(restored.ok ? null : localizedError(restored.error, locale));
        },
      }),
    [execute, input, locale, registerRestore, result],
  );

  function updateCategory(category: UnitCategory) {
    setSettings(categoryDefaults[category]);
    clearResult();
  }

  function updateUnit(field: "fromUnit" | "toUnit", value: string) {
    setSettings((current) => ({ ...current, [field]: value }));
    clearResult();
  }

  function swapUnits() {
    setSettings((current) => ({
      ...current,
      fromUnit: current.toUnit,
      toUnit: current.fromUnit,
    }));
    clearResult();
  }

  function run() {
    const state = { settings, input };
    const request = requestFor(state);
    const startedAt = Date.now();
    const next = convertUnit(request);
    if (!next.ok) {
      setResult(null);
      setError(localizedError(next.error, locale));
      return;
    }
    setResult(next.value);
    setError(null);
    const detail = formatReport(next.value).split("\n").slice(1).join(" = ");
    void recordSuccess({
      action: settings.category,
      startedAt,
      input: request,
      output: next.value,
      detail,
      snapshot: {
        version: 1,
        kind: "unit-converter",
        state,
      },
    });
  }

  function clear() {
    setInput("");
    clearResult();
  }

  async function copyValue(value: string) {
    await copyText(value, locale);
  }

  function downloadReport() {
    downloadText(report, "unit-converter-report.txt");
    toast.success(copy.downloaded);
  }

  const definitions = unitCatalog[settings.category];
  const fromSymbol = unitSymbol(settings.category, settings.fromUnit);
  const toSymbol = unitSymbol(settings.category, settings.toUnit);

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-muted/20 flex flex-wrap items-end gap-3 border-b p-3 text-sm">
        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium">{copy.category}</span>
          <Select
            value={settings.category}
            onValueChange={(value) => updateCategory(value as UnitCategory)}
          >
            <SelectTrigger
              aria-label={copy.category}
              controlSize="sm"
              className="w-44"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {categories.map((category) => (
                <SelectItem key={category} value={category}>
                  {copy.categories[category]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>

        <label className="flex min-w-48 flex-1 flex-col gap-1">
          <span className="text-xs font-medium">{copy.fromUnit}</span>
          <Select
            value={settings.fromUnit}
            onValueChange={(value) => updateUnit("fromUnit", value)}
          >
            <SelectTrigger
              aria-label={copy.fromUnit}
              controlSize="sm"
              className="w-full"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {definitions.map((definition) => (
                <SelectItem key={definition.id} value={definition.id}>
                  {unitLabel(settings.category, definition.id, unitNames)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>

        <Button
          type="button"
          size="icon"
          variant="ghost"
          aria-label={copy.swap}
          onClick={swapUnits}
        >
          <ArrowLeftRight />
        </Button>

        <label className="flex min-w-48 flex-1 flex-col gap-1">
          <span className="text-xs font-medium">{copy.toUnit}</span>
          <Select
            value={settings.toUnit}
            onValueChange={(value) => updateUnit("toUnit", value)}
          >
            <SelectTrigger
              aria-label={copy.toUnit}
              controlSize="sm"
              className="w-full"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {definitions.map((definition) => (
                <SelectItem key={definition.id} value={definition.id}>
                  {unitLabel(settings.category, definition.id, unitNames)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>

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
        {formatLocalizedCopy(copy.precisionNotice, {
          digits: unitConversionSignificantDigits,
        })}
      </p>

      <div className="grid flex-1 lg:grid-cols-2 lg:divide-x">
        <section className="flex min-h-72 flex-col gap-4 p-3">
          <label className="flex flex-col gap-2">
            <span className="text-xs font-semibold">{copy.input}</span>
            <WorkspaceInput
              aria-label={copy.input}
              value={input}
              placeholder={copy.inputPlaceholder}
              className="font-mono"
              onChange={(event) => {
                const next = event.target.value;
                setInput(next);
                if (next !== input) clearResult();
              }}
            />
          </label>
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
              onClick={() => void copyValue(result?.convertedValue ?? "")}
            >
              <Clipboard />
              {copy.copyValue}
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
              <p className="text-muted-foreground text-sm">
                {result.inputValue} {fromSymbol} = {result.convertedValue}{" "}
                {toSymbol}
              </p>
              <label className="flex flex-col gap-2">
                <span className="text-xs font-semibold">
                  {copy.convertedValue}
                </span>
                <Input
                  aria-label={copy.convertedValue}
                  readOnly
                  value={result.convertedValue}
                  className="font-mono"
                />
              </label>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
