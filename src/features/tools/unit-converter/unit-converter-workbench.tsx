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
import type { Locale } from "@/lib/i18n/config";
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

const zhUnitNames: Record<AnyUnitId, string> = {
  millimeter: "毫米",
  centimeter: "厘米",
  meter: "米",
  kilometer: "千米",
  inch: "英寸",
  foot: "英尺",
  mile: "英里",
  "square-centimeter": "平方厘米",
  "square-meter": "平方米",
  "square-kilometer": "平方千米",
  hectare: "公顷",
  "square-foot": "平方英尺",
  acre: "英亩",
  "square-mile": "平方英里",
  milligram: "毫克",
  gram: "克",
  kilogram: "千克",
  "metric-tonne": "公吨",
  ounce: "盎司",
  pound: "磅",
  celsius: "摄氏度",
  fahrenheit: "华氏度",
  kelvin: "开尔文",
  rankine: "兰氏度",
  "meter-per-second": "米每秒",
  "kilometer-per-hour": "千米每小时",
  "mile-per-hour": "英里每小时",
  "foot-per-second": "英尺每秒",
  knot: "节",
  pascal: "帕斯卡",
  kilopascal: "千帕",
  megapascal: "兆帕",
  bar: "巴",
  "pound-per-square-inch": "磅力每平方英寸",
  "standard-atmosphere": "标准大气压",
  torr: "托",
  joule: "焦耳",
  kilojoule: "千焦",
  "watt-hour": "瓦时",
  "kilowatt-hour": "千瓦时",
  calorie: "卡",
  kilocalorie: "千卡",
  bit: "比特",
  byte: "字节",
  kilobit: "千比特",
  kilobyte: "千字节",
  megabit: "兆比特",
  megabyte: "兆字节",
  gigabit: "吉比特",
  gigabyte: "吉字节",
  kibibit: "千二进制比特",
  kibibyte: "千二进制字节",
  mebibit: "兆二进制比特",
  mebibyte: "兆二进制字节",
  gibibit: "吉二进制比特",
  gibibyte: "吉二进制字节",
};

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    category: zh ? "单位类别" : "Unit category",
    fromUnit: zh ? "源单位" : "From unit",
    toUnit: zh ? "目标单位" : "To unit",
    input: zh ? "输入值" : "Input value",
    inputPlaceholder: zh ? "例如 1.5 或 2e3" : "For example, 1.5 or 2e3",
    convert: zh ? "转换" : "Convert",
    clear: zh ? "清空" : "Clear",
    swap: zh ? "交换单位" : "Swap units",
    result: zh ? "转换结果" : "Conversion result",
    convertedValue: zh ? "换算值" : "Converted value",
    emptyResult: zh
      ? "输入十进制数值并点击转换后，将在这里显示换算结果。"
      : "Enter a decimal value and choose Convert to see the result.",
    precisionNotice: zh
      ? `本地使用精确换算系数，结果最多保留 ${unitConversionSignificantDigits} 位有效数字；SI 与 IEC 容量前缀严格区分。`
      : `Exact conversion factors are applied locally. Results use up to ${unitConversionSignificantDigits} significant digits, and SI and IEC data prefixes remain distinct.`,
    copyValue: zh ? "复制换算值" : "Copy converted value",
    copyReport: zh ? "复制完整报告" : "Copy full report",
    downloadReport: zh ? "下载报告" : "Download report",
    downloaded: zh ? "已开始下载" : "Download started",
    copyFailed: zh ? "复制失败" : "Copy failed",
    categories: {
      length: zh ? "长度" : "Length",
      area: zh ? "面积" : "Area",
      mass: zh ? "质量" : "Mass",
      temperature: zh ? "温度" : "Temperature",
      speed: zh ? "速度" : "Speed",
      pressure: zh ? "压力" : "Pressure",
      energy: zh ? "能量" : "Energy",
      "data-capacity": zh ? "数据容量" : "Data capacity",
    } satisfies Record<UnitCategory, string>,
  };
}

function englishUnitName(id: string) {
  return id
    .split("-")
    .map((part) => `${part.charAt(0).toUpperCase()}${part.slice(1)}`)
    .join(" ");
}

function unitName(id: AnyUnitId, locale: Locale) {
  return locale === "zh" ? zhUnitNames[id] : englishUnitName(id);
}

function unitSymbol(category: UnitCategory, id: AnyUnitId) {
  return unitCatalog[category].find((definition) => definition.id === id)
    ?.symbol;
}

function unitLabel(category: UnitCategory, id: AnyUnitId, locale: Locale) {
  const symbol = unitSymbol(category, id);
  return symbol ? `${unitName(id, locale)} (${symbol})` : unitName(id, locale);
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
  if (error.code === "EMPTY_INPUT") return "请输入十进制数值。";
  if (error.code === "LIMIT_EXCEEDED") {
    return `输入超出允许范围，最多 ${maximumUnitInputLength} 个字符。`;
  }
  if (error.path === "category") return "所选单位类别不受支持。";
  if (error.path === "fromUnit") return "源单位不属于当前类别。";
  if (error.path === "toUnit") return "目标单位不属于当前类别。";
  return "输入格式无效，请输入有限十进制数值。";
}

export function UnitConverterWorkbench({ locale }: { locale: Locale }) {
  const copy = copyFor(locale);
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
    try {
      await copyText(value, locale);
    } catch {
      toast.error(copy.copyFailed);
    }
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
                  {unitLabel(settings.category, definition.id, locale)}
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
                  {unitLabel(settings.category, definition.id, locale)}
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
        {copy.precisionNotice}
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
