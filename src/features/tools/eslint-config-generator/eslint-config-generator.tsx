"use client";

import {
  Clipboard,
  Download,
  Eraser,
  FileCode2,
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
  eslintIgnoreIds,
  generateEslintConfig,
  type EslintConfigRequest,
  type EslintEnvironment,
  type EslintIgnoreId,
  type EslintLanguage,
  type EslintReactRuntime,
  type EslintRuleProfile,
  type GeneratedEslintConfig,
} from "@/lib/tools/project-config/eslint";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { copyText, downloadText } from "../text/text-tool-shared";

type State = Omit<EslintConfigRequest, "version">;
const defaults: State = {
  language: "javascript",
  environment: "browser",
  profile: "recommended",
  react: false,
  reactRuntime: "automatic",
  ignores: ["dependencies", "build", "coverage"],
};

function valid(value: unknown): value is State {
  if (!value || typeof value !== "object") return false;
  const state = value as Partial<State>;
  return (
    ["javascript", "typescript"].includes(state.language ?? "") &&
    ["browser", "node", "both"].includes(state.environment ?? "") &&
    ["recommended", "strict"].includes(state.profile ?? "") &&
    typeof state.react === "boolean" &&
    ["automatic", "classic"].includes(state.reactRuntime ?? "") &&
    Array.isArray(state.ignores) &&
    state.ignores.every((id) => eslintIgnoreIds.includes(id))
  );
}

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    generate: zh ? "生成 ESLint 配置" : "Generate ESLint config",
    sample: zh ? "载入示例" : "Load sample",
    reset: zh ? "重置" : "Reset",
    settings: zh ? "Flat Config 选项" : "Flat Config options",
    output: zh ? "生成的 ESLint 配置" : "Generated ESLint config",
    language: zh ? "项目语言" : "Project language",
    environment: zh ? "运行环境" : "Runtime environment",
    profile: zh ? "规则策略" : "Rule profile",
    react: zh ? "启用 React" : "Enable React",
    reactRuntime: zh ? "React JSX Runtime" : "React JSX runtime",
    ignores: zh ? "忽略组" : "Ignore groups",
    packages: zh ? "需要的开发依赖" : "Required development packages",
    install: zh ? "复制安装命令" : "Copy install command",
    privacy: zh
      ? "只生成 Flat Config 与安装提示；不扫描依赖、不下载包，也不执行 lint。"
      : "Generates a Flat Config and install hint only. Dependencies are not scanned, packages are not downloaded, and lint is not executed.",
    empty: zh
      ? "调整选项并生成配置。"
      : "Adjust options and generate a config.",
    copy: zh ? "复制配置" : "Copy config",
    download: zh ? "下载" : "Download",
    copied: zh ? "已复制" : "Copied",
    downloaded: zh ? "已开始下载" : "Download started",
    copyFailed: zh ? "复制失败" : "Copy failed",
    labels: {
      dependencies: zh ? "依赖目录" : "Dependencies",
      build: zh ? "构建输出" : "Build outputs",
      coverage: zh ? "覆盖率输出" : "Coverage output",
      generated: zh ? "生成文件" : "Generated files",
    } as Record<EslintIgnoreId, string>,
  };
}

export function EslintConfigGenerator({ locale }: { locale: Locale }) {
  const c = copyFor(locale);
  const [state, setState] = React.useState<State>(defaults);
  const [result, setResult] = React.useState<GeneratedEslintConfig | null>(
    null,
  );
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  useToolTextOutput(result?.content ?? "");
  const clear = React.useCallback(() => setResult(null), []);
  useToolPresetAdapter({
    kind: "eslint-config-generator",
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
        kind: "eslint-config-generator",
        hasContent: () => Boolean(result),
        restore: (snapshot: ToolHistorySnapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "eslint-config-generator" ||
            !valid(snapshot.state)
          )
            return;
          const next = generateEslintConfig({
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
    const next = generateEslintConfig({ version: 1, ...state });
    if (!next.ok) return;
    setResult(next.value);
    void recordSuccess({
      action: "generate",
      startedAt,
      input: state,
      output: {
        bytes: next.value.outputBytes,
        packages: next.value.requiredPackages.length,
      },
      detail: `${next.value.requiredPackages.length} packages · ${next.value.fileName}`,
      snapshot: { version: 1, kind: "eslint-config-generator", state },
    });
  }
  const selects = [
    {
      label: c.language,
      value: state.language,
      values: ["javascript", "typescript"],
      patch: (value: string) => ({ language: value as EslintLanguage }),
    },
    {
      label: c.environment,
      value: state.environment,
      values: ["browser", "node", "both"],
      patch: (value: string) => ({ environment: value as EslintEnvironment }),
    },
    {
      label: c.profile,
      value: state.profile,
      values: ["recommended", "strict"],
      patch: (value: string) => ({ profile: value as EslintRuleProfile }),
    },
    {
      label: c.reactRuntime,
      value: state.reactRuntime,
      values: ["automatic", "classic"],
      patch: (value: string) => ({
        reactRuntime: value as EslintReactRuntime,
      }),
      disabled: !state.react,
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
              language: "typescript",
              environment: "both",
              profile: "strict",
              react: true,
              reactRuntime: "automatic",
              ignores: [...eslintIgnoreIds],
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
                  disabled={item.disabled}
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
          <label className={compactCheckboxLabelClasses}>
            <Checkbox
              aria-label={c.react}
              checked={state.react}
              onCheckedChange={(value) => update({ react: value === true })}
            />
            {c.react}
          </label>
          <h2 className="text-xs font-semibold">{c.ignores}</h2>
          <div className="grid gap-2 sm:grid-cols-2">
            {eslintIgnoreIds.map((id) => (
              <label
                key={id}
                className={`${compactCheckboxLabelClasses} rounded-md border p-2`}
              >
                <Checkbox
                  aria-label={c.labels[id]}
                  checked={state.ignores.includes(id)}
                  onCheckedChange={(value) =>
                    update({
                      ignores:
                        value === true
                          ? [...state.ignores, id]
                          : state.ignores.filter((item) => item !== id),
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
              <FileCode2 className="size-4" />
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
                  "application/javascript",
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
              <div className="rounded-md border p-3 text-xs">
                <p className="font-semibold">{c.packages}</p>
                <code>{result.requiredPackages.join(" · ")}</code>
                <Button
                  size="sm"
                  variant="ghost"
                  className="mt-2"
                  onClick={async () => {
                    try {
                      await copyText(result.installCommand, locale);
                      toast.success(c.copied);
                    } catch {
                      toast.error(c.copyFailed);
                    }
                  }}
                >
                  <Clipboard />
                  {c.install}
                </Button>
              </div>
              <pre
                data-testid="eslint-config-output"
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
