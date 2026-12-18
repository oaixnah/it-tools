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
  networkCalculatorCopyFor,
  networkCalculatorErrorCopyFor,
  networkCalculatorUnitNamesFor,
  type NetworkCalculatorCopy,
  type NetworkCalculatorUnitNames,
} from "@/lib/i18n/tool-copy/network-calculator";
import {
  calculateNetwork,
  maximumNetworkInputLength,
  networkResultSignificantDigits,
  networkUnitCatalog,
} from "@/lib/tools/network-calculator/transform";
import type {
  BandwidthUnitId,
  DataSizeUnitId,
  DurationUnitId,
  NetworkCalculatorRequest,
  NetworkCalculatorResult,
} from "@/lib/tools/network-calculator/types";
import type { ToolError } from "@/lib/tools/types";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { copyText, downloadText } from "../text/text-tool-shared";
import { ToolErrorAlert } from "../tool-feedback-shared";

type NetworkMode = NetworkCalculatorRequest["mode"];
type InputKey =
  "dataSize" | "bandwidth" | "duration" | "availabilityPercentage" | "period";
type UnitField =
  "dataSizeUnit" | "bandwidthUnit" | "durationUnit" | "periodUnit";
type UnitId = DataSizeUnitId | BandwidthUnitId | DurationUnitId;

interface NetworkSettings {
  mode: NetworkMode;
  dataSizeUnit: DataSizeUnitId;
  bandwidthUnit: BandwidthUnitId;
  durationUnit: DurationUnitId;
  periodUnit: DurationUnitId;
}

type NetworkInputs = Record<InputKey, string>;

interface NetworkWorkbenchState {
  settings: NetworkSettings;
  inputs: NetworkInputs;
}

interface InputDefinition {
  key: InputKey;
  label: string;
  placeholder: string;
  unitField?: UnitField;
  unitLabel?: string;
  unitKind?: keyof typeof networkUnitCatalog;
}

const modes: NetworkMode[] = ["bandwidth", "download-time", "storage", "sla"];

const defaultSettings = {
  bandwidth: {
    mode: "bandwidth",
    dataSizeUnit: "gigabyte",
    bandwidthUnit: "gigabit-per-second",
    durationUnit: "second",
    periodUnit: "day",
  },
  "download-time": {
    mode: "download-time",
    dataSizeUnit: "gibibyte",
    bandwidthUnit: "megabit-per-second",
    durationUnit: "second",
    periodUnit: "day",
  },
  storage: {
    mode: "storage",
    dataSizeUnit: "gigabyte",
    bandwidthUnit: "megabit-per-second",
    durationUnit: "hour",
    periodUnit: "day",
  },
  sla: {
    mode: "sla",
    dataSizeUnit: "gigabyte",
    bandwidthUnit: "megabit-per-second",
    durationUnit: "minute",
    periodUnit: "day",
  },
} as const satisfies Record<NetworkMode, NetworkSettings>;

function createEmptyInputs(): NetworkInputs {
  return {
    dataSize: "",
    bandwidth: "",
    duration: "",
    availabilityPercentage: "",
    period: "",
  };
}

function unitName(id: UnitId, unitNames: NetworkCalculatorUnitNames) {
  return unitNames[id];
}

function unitDefinition(id: UnitId) {
  return Object.values(networkUnitCatalog)
    .flat()
    .find((definition) => definition.id === id);
}

function unitSymbol(id: UnitId) {
  return unitDefinition(id)?.symbol ?? id;
}

function unitLabel(id: UnitId, unitNames: NetworkCalculatorUnitNames) {
  return `${unitName(id, unitNames)} (${unitSymbol(id)})`;
}

function isSettings(value: unknown): value is NetworkSettings {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<NetworkSettings>;
  return (
    modes.includes(candidate.mode as NetworkMode) &&
    networkUnitCatalog.dataSize.some(
      ({ id }) => id === candidate.dataSizeUnit,
    ) &&
    networkUnitCatalog.bandwidth.some(
      ({ id }) => id === candidate.bandwidthUnit,
    ) &&
    networkUnitCatalog.duration.some(
      ({ id }) => id === candidate.durationUnit,
    ) &&
    networkUnitCatalog.duration.some(({ id }) => id === candidate.periodUnit)
  );
}

function isInputs(value: unknown): value is NetworkInputs {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<NetworkInputs>;
  return Object.keys(createEmptyInputs()).every(
    (key) => typeof candidate[key as InputKey] === "string",
  );
}

function requestFor({
  settings,
  inputs,
}: NetworkWorkbenchState): NetworkCalculatorRequest {
  switch (settings.mode) {
    case "bandwidth":
      return {
        mode: "bandwidth",
        dataSize: inputs.dataSize,
        dataSizeUnit: settings.dataSizeUnit,
        duration: inputs.duration,
        durationUnit: settings.durationUnit,
        bandwidthUnit: settings.bandwidthUnit,
      };
    case "download-time":
      return {
        mode: "download-time",
        dataSize: inputs.dataSize,
        dataSizeUnit: settings.dataSizeUnit,
        bandwidth: inputs.bandwidth,
        bandwidthUnit: settings.bandwidthUnit,
        durationUnit: settings.durationUnit,
      };
    case "storage":
      return {
        mode: "storage",
        bandwidth: inputs.bandwidth,
        bandwidthUnit: settings.bandwidthUnit,
        duration: inputs.duration,
        durationUnit: settings.durationUnit,
        dataSizeUnit: settings.dataSizeUnit,
      };
    case "sla":
      return {
        mode: "sla",
        availabilityPercentage: inputs.availabilityPercentage,
        period: inputs.period,
        periodUnit: settings.periodUnit,
        durationUnit: settings.durationUnit,
      };
  }
}

function inputDefinitions(
  settings: NetworkSettings,
  copy: NetworkCalculatorCopy,
): InputDefinition[] {
  switch (settings.mode) {
    case "bandwidth":
      return [
        {
          key: "dataSize",
          label: copy.labels.dataSize,
          placeholder: copy.placeholders.nonnegative,
          unitField: "dataSizeUnit",
          unitLabel: copy.labels.dataSizeUnit,
          unitKind: "dataSize",
        },
        {
          key: "duration",
          label: copy.labels.duration,
          placeholder: copy.placeholders.positive,
          unitField: "durationUnit",
          unitLabel: copy.labels.durationUnit,
          unitKind: "duration",
        },
        {
          key: "bandwidth",
          label: copy.labels.requiredBandwidth,
          placeholder: "",
          unitField: "bandwidthUnit",
          unitLabel: copy.labels.bandwidthUnit,
          unitKind: "bandwidth",
        },
      ];
    case "download-time":
      return [
        {
          key: "dataSize",
          label: copy.labels.dataSize,
          placeholder: copy.placeholders.nonnegative,
          unitField: "dataSizeUnit",
          unitLabel: copy.labels.dataSizeUnit,
          unitKind: "dataSize",
        },
        {
          key: "bandwidth",
          label: copy.labels.bandwidth,
          placeholder: copy.placeholders.positive,
          unitField: "bandwidthUnit",
          unitLabel: copy.labels.bandwidthUnit,
          unitKind: "bandwidth",
        },
        {
          key: "duration",
          label: copy.labels.downloadDuration,
          placeholder: "",
          unitField: "durationUnit",
          unitLabel: copy.labels.durationUnit,
          unitKind: "duration",
        },
      ];
    case "storage":
      return [
        {
          key: "bandwidth",
          label: copy.labels.bandwidth,
          placeholder: copy.placeholders.nonnegative,
          unitField: "bandwidthUnit",
          unitLabel: copy.labels.bandwidthUnit,
          unitKind: "bandwidth",
        },
        {
          key: "duration",
          label: copy.labels.duration,
          placeholder: copy.placeholders.nonnegative,
          unitField: "durationUnit",
          unitLabel: copy.labels.durationUnit,
          unitKind: "duration",
        },
        {
          key: "dataSize",
          label: copy.labels.storageCapacity,
          placeholder: "",
          unitField: "dataSizeUnit",
          unitLabel: copy.labels.dataSizeUnit,
          unitKind: "dataSize",
        },
      ];
    case "sla":
      return [
        {
          key: "availabilityPercentage",
          label: copy.labels.availabilityPercentage,
          placeholder: copy.placeholders.percentage,
        },
        {
          key: "period",
          label: copy.labels.period,
          placeholder: copy.placeholders.positive,
          unitField: "periodUnit",
          unitLabel: copy.labels.periodUnit,
          unitKind: "duration",
        },
        {
          key: "duration",
          label: copy.labels.allowedDowntime,
          placeholder: "",
          unitField: "durationUnit",
          unitLabel: copy.labels.durationUnit,
          unitKind: "duration",
        },
      ];
  }
}

function reportLines(
  request: NetworkCalculatorRequest,
  result: NetworkCalculatorResult,
) {
  switch (request.mode) {
    case "bandwidth":
      if (result.mode !== "bandwidth") return [];
      return [
        `Mode: ${request.mode}`,
        `Data size: ${request.dataSize.trim()} ${unitSymbol(request.dataSizeUnit)}`,
        `Duration: ${request.duration.trim()} ${unitSymbol(request.durationUnit)}`,
        `Bandwidth: ${result.bandwidth} ${unitSymbol(result.bandwidthUnit)}`,
      ];
    case "download-time":
      if (result.mode !== "download-time") return [];
      return [
        `Mode: ${request.mode}`,
        `Data size: ${request.dataSize.trim()} ${unitSymbol(request.dataSizeUnit)}`,
        `Bandwidth: ${request.bandwidth.trim()} ${unitSymbol(request.bandwidthUnit)}`,
        `Duration: ${result.duration} ${unitSymbol(result.durationUnit)}`,
      ];
    case "storage":
      if (result.mode !== "storage") return [];
      return [
        `Mode: ${request.mode}`,
        `Bandwidth: ${request.bandwidth.trim()} ${unitSymbol(request.bandwidthUnit)}`,
        `Duration: ${request.duration.trim()} ${unitSymbol(request.durationUnit)}`,
        `Data size: ${result.dataSize} ${unitSymbol(result.dataSizeUnit)}`,
      ];
    case "sla":
      if (result.mode !== "sla") return [];
      return [
        `Mode: ${request.mode}`,
        `Availability: ${request.availabilityPercentage.trim()}%`,
        `Period: ${request.period.trim()} ${unitSymbol(request.periodUnit)}`,
        `Required uptime: ${result.requiredUptime} ${unitSymbol(result.durationUnit)}`,
        `Allowed downtime: ${result.allowedDowntime} ${unitSymbol(result.durationUnit)}`,
      ];
  }
}

function resultLines(result: NetworkCalculatorResult) {
  switch (result.mode) {
    case "bandwidth":
      return [
        `Bandwidth: ${result.bandwidth} ${unitSymbol(result.bandwidthUnit)}`,
      ];
    case "download-time":
      return [
        `Duration: ${result.duration} ${unitSymbol(result.durationUnit)}`,
      ];
    case "storage":
      return [
        `Data size: ${result.dataSize} ${unitSymbol(result.dataSizeUnit)}`,
      ];
    case "sla":
      return [
        `Required uptime: ${result.requiredUptime} ${unitSymbol(result.durationUnit)}`,
        `Allowed downtime: ${result.allowedDowntime} ${unitSymbol(result.durationUnit)}`,
      ];
  }
}

function resultRows(
  result: NetworkCalculatorResult,
  copy: NetworkCalculatorCopy,
) {
  const labels = copy.labels;
  switch (result.mode) {
    case "bandwidth":
      return [
        {
          label: `${labels.requiredBandwidth} (${unitSymbol(result.bandwidthUnit)})`,
          value: result.bandwidth,
        },
      ];
    case "download-time":
      return [
        {
          label: `${labels.downloadDuration} (${unitSymbol(result.durationUnit)})`,
          value: result.duration,
        },
      ];
    case "storage":
      return [
        {
          label: `${labels.storageCapacity} (${unitSymbol(result.dataSizeUnit)})`,
          value: result.dataSize,
        },
      ];
    case "sla":
      return [
        {
          label: `${labels.requiredUptime} (${unitSymbol(result.durationUnit)})`,
          value: result.requiredUptime,
        },
        {
          label: `${labels.allowedDowntime} (${unitSymbol(result.durationUnit)})`,
          value: result.allowedDowntime,
        },
      ];
  }
}

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  const errors = networkCalculatorErrorCopyFor(locale);
  if (error.code === "EMPTY_INPUT") return errors.emptyInput;
  if (error.code === "LIMIT_EXCEEDED") {
    return formatLocalizedCopy(errors.limitExceeded, {
      maximum: maximumNetworkInputLength,
    });
  }
  if (error.path === "availabilityPercentage") {
    return errors.invalidAvailabilityPercentage;
  }
  if (
    error.path === "duration" ||
    error.path === "period" ||
    error.path === "bandwidth"
  ) {
    return errors.invalidDivisor;
  }
  if (error.code === "UNSUPPORTED_VALUE") return errors.unsupportedValue;
  return errors.invalidInput;
}

export function NetworkCalculatorWorkbench({ locale }: { locale: Locale }) {
  const copy = networkCalculatorCopyFor(locale);
  const unitNames = networkCalculatorUnitNamesFor(locale);
  const [settings, setSettings] = React.useState<NetworkSettings>(
    defaultSettings.bandwidth,
  );
  const [inputs, setInputs] = React.useState<NetworkInputs>(createEmptyInputs);
  const [result, setResult] = React.useState<NetworkCalculatorResult | null>(
    null,
  );
  const [error, setError] = React.useState<string | null>(null);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  const request = requestFor({ settings, inputs });
  const report = result ? reportLines(request, result).join("\n") : "";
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
    kind: "network-calculator",
    version: 1,
    capture: () => settings,
    apply: applySettings,
  });

  const execute = React.useCallback(
    (state: NetworkWorkbenchState) => calculateNetwork(requestFor(state)),
    [],
  );

  React.useEffect(
    () =>
      registerRestore({
        kind: "network-calculator",
        hasContent: () =>
          Object.values(inputs).some((value) => value.length > 0) ||
          Boolean(result),
        restore: (snapshot: ToolHistorySnapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "network-calculator" ||
            !snapshot.state ||
            typeof snapshot.state !== "object"
          ) {
            return;
          }
          const state = snapshot.state as Partial<NetworkWorkbenchState>;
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

  function resetMode(mode: NetworkMode) {
    setSettings(defaultSettings[mode]);
    setInputs(createEmptyInputs());
    clearResult();
  }

  function updateInput(key: InputKey, value: string) {
    if (inputs[key] === value) return;
    setInputs((current) => ({ ...current, [key]: value }));
    clearResult();
  }

  function updateUnit(field: UnitField, value: string) {
    setSettings((current) => ({ ...current, [field]: value }));
    clearResult();
  }

  function run() {
    const state = { settings, inputs };
    const nextRequest = requestFor(state);
    const startedAt = Date.now();
    const next = calculateNetwork(nextRequest);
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
      detail: resultLines(next.value).join(" · "),
      snapshot: {
        version: 1,
        kind: "network-calculator",
        state,
      },
    });
  }

  function clear() {
    setInputs(createEmptyInputs());
    clearResult();
  }

  async function copyValue(value: string) {
    await copyText(value, locale);
  }

  function downloadReport() {
    downloadText(report, "network-calculator-report.txt");
    toast.success(copy.downloaded);
  }

  const definitions = inputDefinitions(settings, copy);
  const editableDefinitions = definitions.filter(
    (definition) => definition.placeholder,
  );
  const hasInput = editableDefinitions.some(({ key }) => inputs[key].trim());

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-muted/20 flex flex-wrap items-end gap-3 border-b p-3 text-sm">
        <label className="flex min-w-64 flex-1 flex-col gap-1">
          <span className="text-xs font-medium">{copy.mode}</span>
          <Select
            value={settings.mode}
            onValueChange={(value) => resetMode(value as NetworkMode)}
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
        {formatLocalizedCopy(copy.precisionNotice, {
          digits: networkResultSignificantDigits,
        })}
      </p>

      <div className="grid flex-1 lg:grid-cols-2 lg:divide-x">
        <section className="flex min-h-72 flex-col gap-4 p-3">
          <h2 className="text-xs font-semibold">{copy.inputs}</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {definitions.map((definition) =>
              definition.placeholder ? (
                <label key={definition.key} className="flex flex-col gap-2">
                  <span className="text-xs font-semibold">
                    {definition.label}
                  </span>
                  <WorkspaceInput
                    aria-label={definition.label}
                    value={inputs[definition.key]}
                    placeholder={definition.placeholder}
                    className="font-mono"
                    onChange={(event) =>
                      updateInput(definition.key, event.target.value)
                    }
                  />
                </label>
              ) : null,
            )}
            {definitions.map((definition) => {
              if (
                !definition.unitField ||
                !definition.unitKind ||
                !definition.unitLabel
              ) {
                return null;
              }
              const value = settings[definition.unitField];
              return (
                <label
                  key={`${definition.key}-unit`}
                  className="flex flex-col gap-2"
                >
                  <span className="text-xs font-semibold">
                    {definition.unitLabel}
                  </span>
                  <Select
                    value={value}
                    onValueChange={(next) =>
                      updateUnit(definition.unitField!, next)
                    }
                  >
                    <SelectTrigger
                      aria-label={definition.unitLabel}
                      className="w-full"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {networkUnitCatalog[definition.unitKind].map((unit) => (
                        <SelectItem key={unit.id} value={unit.id}>
                          {unitLabel(unit.id, unitNames)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </label>
              );
            })}
          </div>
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
              onClick={() =>
                void copyValue(result ? resultLines(result).join("\n") : "")
              }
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
              {resultRows(result, copy).map((row) => (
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
