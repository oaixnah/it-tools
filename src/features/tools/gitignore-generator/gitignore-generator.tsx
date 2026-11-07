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
import { WorkspaceCodeEditor as CodeEditor } from "@/features/tools/workspace-fields";
import type { Locale } from "@/lib/i18n/config";
import {
  generateGitignore,
  gitignorePresetIds,
  type GeneratedGitignore,
  type GitignorePresetId,
} from "@/lib/tools/project-config/gitignore";
import type { ToolError } from "@/lib/tools/types";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { getCodeLanguage } from "../data-format/editor-language";
import { getEditorHistoryControls } from "../editor-history";
import { copyText, downloadText } from "../text/text-tool-shared";

interface GitignoreState {
  presets: GitignorePresetId[];
  includeComments: boolean;
  customPatterns: string;
}

const defaultState: GitignoreState = {
  presets: ["node"],
  includeComments: true,
  customPatterns: "",
};

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    generate: zh ? "生成 .gitignore" : "Generate .gitignore",
    sample: zh ? "载入示例" : "Load sample",
    reset: zh ? "重置" : "Reset",
    templates: zh ? "内置模板" : "Built-in templates",
    custom: zh ? "自定义规则" : "Custom patterns",
    customHelp: zh
      ? "每行一条，逐字保留；最多 500 行、每行 512 字节、总计 64 KiB。"
      : "One per line, preserved exactly. Up to 500 lines, 512 bytes per line, and 64 KiB total.",
    comments: zh ? "包含模板分区注释" : "Include template section comments",
    output: zh ? "生成的 .gitignore" : "Generated .gitignore",
    empty: zh
      ? "选择模板或输入自定义规则后生成。"
      : "Choose templates or enter custom patterns, then generate.",
    privacy: zh
      ? "全部处理在当前浏览器中完成，不扫描项目目录，也不访问远程模板服务。历史仅在你开启后保存。"
      : "Everything runs in this browser. No project directory is scanned and no remote template service is contacted. History is saved only if you enable it.",
    copy: zh ? "复制" : "Copy",
    download: zh ? "下载 .gitignore" : "Download .gitignore",
    copied: zh ? "已复制" : "Copied",
    downloaded: zh ? "已开始下载" : "Download started",
    downloadNote: zh
      ? "部分浏览器会移除隐藏文件名前导点；如保存为 gitignore，请重命名为 .gitignore。"
      : "Some browsers remove a hidden filename's leading dot. If saved as gitignore, rename it to .gitignore.",
    copyFailed: zh ? "复制失败" : "Copy failed",
    patterns: zh ? "规则" : "patterns",
    duplicates: zh ? "去重" : "duplicates removed",
    labels: {
      node: "Node.js",
      python: "Python",
      java: "Java",
      go: "Go",
      rust: "Rust",
      macos: "macOS",
      windows: "Windows",
      jetbrains: "JetBrains",
      vscode: "VS Code",
    } as Record<GitignorePresetId, string>,
  };
}

function validState(value: unknown): value is GitignoreState {
  if (!value || typeof value !== "object") return false;
  const state = value as Partial<GitignoreState>;
  return (
    Array.isArray(state.presets) &&
    state.presets.every((preset) => gitignorePresetIds.includes(preset)) &&
    typeof state.includeComments === "boolean" &&
    typeof state.customPatterns === "string"
  );
}

function errorFor(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  if (error.path?.startsWith("customPatterns"))
    return "自定义规则包含非法内容或超过资源上限。";
  if (error.path?.startsWith("presets"))
    return "请至少选择一个受支持模板或输入自定义规则。";
  return "无法生成 .gitignore，请检查配置。";
}

export function GitignoreGenerator({ locale }: { locale: Locale }) {
  const copy = copyFor(locale);
  const [state, setState] = React.useState(defaultState);
  const [result, setResult] = React.useState<GeneratedGitignore | null>(null);
  const [error, setError] = React.useState<ToolError | null>(null);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  useToolTextOutput(result?.content ?? "");

  const clearResult = React.useCallback(() => {
    setResult(null);
    setError(null);
  }, []);
  useToolPresetAdapter({
    kind: "gitignore-generator",
    version: 1,
    capture: () => ({
      presets: state.presets,
      includeComments: state.includeComments,
    }),
    apply: (value) => {
      if (!value || typeof value !== "object") return false;
      const candidate = value as Partial<GitignoreState>;
      if (
        !Array.isArray(candidate.presets) ||
        !candidate.presets.every((preset) =>
          gitignorePresetIds.includes(preset),
        ) ||
        typeof candidate.includeComments !== "boolean"
      )
        return false;
      setState((current) => ({
        ...current,
        presets: candidate.presets!,
        includeComments: candidate.includeComments!,
      }));
      clearResult();
      return true;
    },
  });

  React.useEffect(
    () =>
      registerRestore({
        kind: "gitignore-generator",
        hasContent: () => state.customPatterns !== "" || Boolean(result),
        restore: (snapshot: ToolHistorySnapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "gitignore-generator" ||
            !validState(snapshot.state)
          )
            return;
          const generated = generateGitignore({
            version: 1,
            ...snapshot.state,
          });
          setState(snapshot.state);
          setResult(generated.ok ? generated.value : null);
          setError(generated.ok ? null : generated.error);
        },
      }),
    [registerRestore, result, state.customPatterns],
  );

  function update(patch: Partial<GitignoreState>) {
    setState((current) => ({ ...current, ...patch }));
    clearResult();
  }
  function togglePreset(preset: GitignorePresetId, checked: boolean) {
    update({
      presets: checked
        ? [...state.presets, preset]
        : state.presets.filter((value) => value !== preset),
    });
  }
  function generate() {
    const startedAt = Date.now();
    const generated = generateGitignore({ version: 1, ...state });
    if (!generated.ok) {
      setResult(null);
      setError(generated.error);
      return;
    }
    setResult(generated.value);
    setError(null);
    void recordSuccess({
      action: "generate",
      startedAt,
      input: {
        presets: state.presets,
        customPatternCount: generated.value.customPatternCount,
      },
      output: {
        bytes: generated.value.outputBytes,
        patterns: generated.value.patternCount,
      },
      detail: `${generated.value.patternCount} patterns · .gitignore`,
      snapshot: { version: 1, kind: "gitignore-generator", state },
    });
  }
  function loadSample() {
    setState({
      presets: ["node", "macos", "vscode"],
      includeComments: true,
      customPatterns: ".env\n*.pem\nlocal-data/",
    });
    clearResult();
  }
  function reset() {
    setState(defaultState);
    clearResult();
  }

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-muted/20 flex flex-wrap gap-2 border-b p-3">
        <Button size="sm" onClick={generate}>
          <Play />
          {copy.generate}
        </Button>
        <Button size="sm" variant="outline" onClick={loadSample}>
          {copy.sample}
        </Button>
        <Button size="sm" variant="ghost" onClick={reset}>
          <Eraser />
          {copy.reset}
        </Button>
      </div>
      <p className="flex items-start gap-2 border-b px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" />
        {copy.privacy}
      </p>
      <div className="block lg:grid lg:flex-1 lg:grid-cols-2 lg:divide-x">
        <section className="flex min-h-96 flex-col gap-4 p-3">
          <h2 className="text-xs font-semibold">{copy.templates}</h2>
          <div className="grid gap-2 sm:grid-cols-2">
            {gitignorePresetIds.map((preset) => (
              <label
                key={preset}
                className={`${compactCheckboxLabelClasses} rounded-md border p-2`}
              >
                <Checkbox
                  aria-label={copy.labels[preset]}
                  checked={state.presets.includes(preset)}
                  onCheckedChange={(value) =>
                    togglePreset(preset, value === true)
                  }
                />
                <span>{copy.labels[preset]}</span>
              </label>
            ))}
          </div>
          <label className={compactCheckboxLabelClasses}>
            <Checkbox
              aria-label={copy.comments}
              checked={state.includeComments}
              onCheckedChange={(value) =>
                update({ includeComments: value === true })
              }
            />
            {copy.comments}
          </label>
          <div className="flex flex-col gap-2 text-xs font-medium">
            <span id="gitignore-custom-patterns-label">{copy.custom}</span>
            <CodeEditor
              ariaLabelledBy="gitignore-custom-patterns-label"
              value={state.customPatterns}
              language={getCodeLanguage("plain-text")}
              languageName="plain-text"
              onChange={(customPatterns) => update({ customPatterns })}
              className="min-h-40"
              ariaInvalid={error?.path?.startsWith("customPatterns")}
              historyControls={getEditorHistoryControls(locale)}
            />
            <span className="text-muted-foreground font-normal">
              {copy.customHelp}
            </span>
          </div>
          {error ? (
            <p role="alert" className="text-destructive text-sm">
              {errorFor(error, locale)}
            </p>
          ) : null}
        </section>
        <section className="flex min-h-96 flex-col">
          <div className="bg-muted/35 flex min-h-10 items-center gap-2 border-b px-3 py-2">
            <span className="mr-auto flex items-center gap-2 text-xs font-semibold">
              <FileCode2 className="size-4" />
              {copy.output}
            </span>
            <Button
              size="sm"
              variant="ghost"
              disabled={!result}
              onClick={async () => {
                if (!result) return;
                try {
                  await copyText(result.content, locale);
                  toast.success(copy.copied);
                } catch {
                  toast.error(copy.copyFailed);
                }
              }}
            >
              <Clipboard />
              {copy.copy}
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
                toast.success(copy.downloaded);
              }}
            >
              <Download />
              {copy.download}
            </Button>
          </div>
          {result ? (
            <div className="flex flex-1 flex-col gap-3 overflow-auto p-3">
              <p className="text-muted-foreground text-xs">
                {result.patternCount} {copy.patterns} · {result.duplicateCount}{" "}
                {copy.duplicates}
              </p>
              <p className="text-muted-foreground text-xs">
                {copy.downloadNote}
              </p>
              <pre
                data-testid="gitignore-output"
                className="bg-muted/35 min-h-80 overflow-auto rounded-md border p-3 text-xs"
              >
                <code>{result.content}</code>
              </pre>
            </div>
          ) : (
            <p className="text-muted-foreground m-auto max-w-md p-6 text-center text-sm">
              {copy.empty}
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
