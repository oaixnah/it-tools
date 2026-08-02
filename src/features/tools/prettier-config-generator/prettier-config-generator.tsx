"use client";
import {
  Clipboard,
  Download,
  Eraser,
  FileJson2,
  Play,
  ShieldCheck,
} from "lucide-react";
import * as React from "react";
import { toast } from "sonner";
import { useToolExecutionHistory } from "@/components/layout/tool-history-provider";
import {
  useToolPresetAdapter,
  useToolTextOutput,
} from "@/components/layout/tool-workspace-provider";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { compactCheckboxLabelClasses } from "@/components/ui/control-size";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Locale } from "@/lib/i18n/config";
import {
  generatePrettierConfig,
  prettierOverrideIds,
  type GeneratedPrettierConfig,
  type PrettierConfigFormat,
  type PrettierConfigRequest,
  type PrettierOverrideId,
} from "@/lib/tools/project-config/prettier";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { copyText, downloadText } from "../text/text-tool-shared";

type State = Omit<PrettierConfigRequest, "version">;
const defaults: State = {
  format: "json",
  printWidth: 80,
  tabWidth: 2,
  useTabs: false,
  semi: true,
  singleQuote: false,
  trailingComma: "all",
  bracketSpacing: true,
  arrowParens: "always",
  endOfLine: "lf",
  overrides: [],
};
function valid(value: unknown): value is State {
  if (!value || typeof value !== "object") return false;
  const state = value as Partial<State>;
  return (
    ["json", "mjs"].includes(state.format ?? "") &&
    [80, 100, 120].includes(state.printWidth ?? 0) &&
    [2, 4, 8].includes(state.tabWidth ?? 0) &&
    ["none", "es5", "all"].includes(state.trailingComma ?? "") &&
    ["always", "avoid"].includes(state.arrowParens ?? "") &&
    ["lf", "crlf", "auto"].includes(state.endOfLine ?? "") &&
    ["useTabs", "semi", "singleQuote", "bracketSpacing"].every(
      (key) => typeof state[key as keyof State] === "boolean",
    ) &&
    Array.isArray(state.overrides) &&
    state.overrides.every((id) => prettierOverrideIds.includes(id))
  );
}
function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    generate: zh ? "生成 Prettier 配置" : "Generate Prettier config",
    sample: zh ? "载入示例" : "Load sample",
    reset: zh ? "重置" : "Reset",
    settings: zh ? "核心选项" : "Core options",
    output: zh ? "生成的 Prettier 配置" : "Generated Prettier config",
    format: zh ? "输出格式" : "Output format",
    printWidth: zh ? "打印宽度" : "Print width",
    tabWidth: zh ? "Tab 宽度" : "Tab width",
    trailing: zh ? "尾随逗号" : "Trailing comma",
    arrow: zh ? "箭头函数括号" : "Arrow parentheses",
    eol: zh ? "换行符" : "End of line",
    useTabs: zh ? "使用 Tab 缩进" : "Use tabs",
    semi: zh ? "添加分号" : "Semicolons",
    quote: zh ? "优先单引号" : "Prefer single quotes",
    spacing: zh ? "对象括号空格" : "Bracket spacing",
    overrides: zh ? "文件覆盖" : "File overrides",
    privacy: zh
      ? "只生成 Prettier 核心配置；不读取依赖、不下载插件，也不执行格式化。"
      : "Generates core Prettier configuration only. Dependencies are not read, plugins are not downloaded, and formatting is not executed.",
    empty: zh
      ? "调整选项并生成配置。"
      : "Adjust options and generate a config.",
    copy: zh ? "复制" : "Copy",
    download: zh ? "下载" : "Download",
    copied: zh ? "已复制" : "Copied",
    downloaded: zh ? "已开始下载" : "Download started",
    copyFailed: zh ? "复制失败" : "Copy failed",
    labels: {
      markdown: "Markdown",
      json: "JSON/JSONC",
      yaml: "YAML",
    } as Record<PrettierOverrideId, string>,
  };
}

export function PrettierConfigGenerator({ locale }: { locale: Locale }) {
  const c = copyFor(locale);
  const [state, setState] = React.useState<State>(defaults);
  const [result, setResult] = React.useState<GeneratedPrettierConfig | null>(
    null,
  );
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  useToolTextOutput(result?.content ?? "");
  const clear = React.useCallback(() => setResult(null), []);
  useToolPresetAdapter({
    kind: "prettier-config-generator",
    version: 1,
    capture: () => state,
    apply: (value) => {
      if (!valid(value)) return false;
      setState(value);
      clear();
      return true;
    },
  });
  React.useEffect(
    () =>
      registerRestore({
        kind: "prettier-config-generator",
        hasContent: () => Boolean(result),
        restore: (snapshot: ToolHistorySnapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "prettier-config-generator" ||
            !valid(snapshot.state)
          )
            return;
          const next = generatePrettierConfig({
            version: 1,
            ...snapshot.state,
          });
          setState(snapshot.state);
          setResult(next.ok ? next.value : null);
        },
      }),
    [registerRestore, result],
  );
  function update(patch: Partial<State>) {
    setState((current) => ({ ...current, ...patch }));
    clear();
  }
  function generate() {
    const startedAt = Date.now();
    const next = generatePrettierConfig({ version: 1, ...state });
    if (!next.ok) return;
    setResult(next.value);
    void recordSuccess({
      action: "generate",
      startedAt,
      input: state,
      output: {
        bytes: next.value.outputBytes,
        overrides: next.value.overrideCount,
      },
      detail: `${next.value.overrideCount} overrides · ${next.value.fileName}`,
      snapshot: { version: 1, kind: "prettier-config-generator", state },
    });
  }
  const selects = [
    {
      label: c.format,
      value: state.format,
      values: ["json", "mjs"],
      patch: (v: string) => ({ format: v as PrettierConfigFormat }),
    },
    {
      label: c.printWidth,
      value: state.printWidth,
      values: [80, 100, 120],
      patch: (v: string) => ({ printWidth: Number(v) as 80 }),
    },
    {
      label: c.tabWidth,
      value: state.tabWidth,
      values: [2, 4, 8],
      patch: (v: string) => ({ tabWidth: Number(v) as 2 }),
    },
    {
      label: c.trailing,
      value: state.trailingComma,
      values: ["none", "es5", "all"],
      patch: (v: string) => ({ trailingComma: v as State["trailingComma"] }),
    },
    {
      label: c.arrow,
      value: state.arrowParens,
      values: ["always", "avoid"],
      patch: (v: string) => ({ arrowParens: v as State["arrowParens"] }),
    },
    {
      label: c.eol,
      value: state.endOfLine,
      values: ["lf", "crlf", "auto"],
      patch: (v: string) => ({ endOfLine: v as State["endOfLine"] }),
    },
  ];
  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-muted/20 flex flex-wrap gap-2 border-b p-3">
        <Button size="sm" onClick={generate}>
          <Play />
          {c.generate}
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            setState({
              ...defaults,
              format: "mjs",
              printWidth: 100,
              singleQuote: true,
              overrides: [...prettierOverrideIds],
            });
            clear();
          }}
        >
          {c.sample}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            setState(defaults);
            clear();
          }}
        >
          <Eraser />
          {c.reset}
        </Button>
      </div>
      <p className="flex items-start gap-2 border-b px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" />
        {c.privacy}
      </p>
      <div className="block lg:grid lg:flex-1 lg:grid-cols-2 lg:divide-x">
        <section className="flex min-h-96 flex-col gap-4 p-3">
          <h2 className="text-xs font-semibold">{c.settings}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {selects.map((item) => (
              <label
                key={item.label}
                className="flex flex-col gap-2 text-xs font-medium"
              >
                <span>{item.label}</span>
                <Select
                  value={String(item.value)}
                  onValueChange={(value) => update(item.patch(value))}
                >
                  <SelectTrigger aria-label={item.label} controlSize="sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {item.values.map((value) => (
                      <SelectItem key={value} value={String(value)}>
                        {value}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </label>
            ))}
          </div>
          {(
            [
              { key: "useTabs", label: c.useTabs },
              { key: "semi", label: c.semi },
              { key: "singleQuote", label: c.quote },
              { key: "bracketSpacing", label: c.spacing },
            ] as const
          ).map(({ key, label }) => (
            <label key={key} className={compactCheckboxLabelClasses}>
              <Checkbox
                aria-label={label}
                checked={state[key]}
                onCheckedChange={(value) => update({ [key]: value === true })}
              />
              {label}
            </label>
          ))}
          <h2 className="text-xs font-semibold">{c.overrides}</h2>
          <div className="grid gap-2 sm:grid-cols-2">
            {prettierOverrideIds.map((id) => (
              <label
                key={id}
                className={`${compactCheckboxLabelClasses} rounded-md border p-2`}
              >
                <Checkbox
                  aria-label={c.labels[id]}
                  checked={state.overrides.includes(id)}
                  onCheckedChange={(value) =>
                    update({
                      overrides:
                        value === true
                          ? [...state.overrides, id]
                          : state.overrides.filter((item) => item !== id),
                    })
                  }
                />
                {c.labels[id]}
              </label>
            ))}
          </div>
        </section>
        <section className="flex min-h-96 flex-col">
          <div className="bg-muted/35 flex min-h-10 items-center gap-2 border-b px-3 py-2">
            <span className="mr-auto flex items-center gap-2 text-xs font-semibold">
              <FileJson2 className="size-4" />
              {c.output}
            </span>
            <Button
              size="sm"
              variant="ghost"
              disabled={!result}
              onClick={async () => {
                if (!result) return;
                try {
                  await copyText(result.content, locale);
                  toast.success(c.copied);
                } catch {
                  toast.error(c.copyFailed);
                }
              }}
            >
              <Clipboard />
              {c.copy}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={!result}
              onClick={() => {
                if (!result) return;
                downloadText(
                  result.content,
                  result.fileName,
                  "application/octet-stream",
                );
                toast.success(c.downloaded);
              }}
            >
              <Download />
              {c.download}
            </Button>
          </div>
          {result ? (
            <div className="flex flex-1 flex-col gap-3 overflow-auto p-3">
              <code>{result.fileName}</code>
              <pre
                data-testid="prettier-config-output"
                className="bg-muted/35 min-h-80 overflow-auto rounded-md border p-3 text-xs"
              >
                <code>{result.content}</code>
              </pre>
            </div>
          ) : (
            <p className="text-muted-foreground m-auto p-6 text-center text-sm">
              {c.empty}
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
