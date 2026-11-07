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
  editorConfigOverrideIds,
  generateEditorConfig,
  type EditorConfigCharset,
  type EditorConfigEndOfLine,
  type EditorConfigIndentSize,
  type EditorConfigIndentStyle,
  type EditorConfigOverrideId,
  type EditorConfigRequest,
  type GeneratedEditorConfig,
} from "@/lib/tools/project-config/editorconfig";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { copyText, downloadText } from "../text/text-tool-shared";

type State = Omit<EditorConfigRequest, "version">;
const defaults: State = {
  root: true,
  charset: "utf-8",
  endOfLine: "lf",
  insertFinalNewline: true,
  trimTrailingWhitespace: true,
  indentStyle: "space",
  indentSize: 2,
  overrides: ["markdown", "makefile", "yaml", "json"],
};

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    generate: zh ? "生成 .editorconfig" : "Generate .editorconfig",
    sample: zh ? "载入示例" : "Load sample",
    reset: zh ? "重置" : "Reset",
    settings: zh ? "通用设置" : "Common settings",
    overrides: zh ? "文件覆盖段" : "File override sections",
    output: zh ? "生成的 .editorconfig" : "Generated .editorconfig",
    root: zh ? "声明为根配置" : "Declare as root config",
    charset: zh ? "字符集" : "Charset",
    eol: zh ? "换行符" : "End of line",
    indentStyle: zh ? "缩进风格" : "Indent style",
    indentSize: zh ? "缩进宽度" : "Indent size",
    finalNewline: zh ? "插入末尾换行" : "Insert final newline",
    trim: zh ? "移除行尾空白" : "Trim trailing whitespace",
    privacy: zh
      ? "全部处理在当前浏览器中完成，不扫描目录、不读取项目文件，也不访问网络。历史与草稿默认关闭。"
      : "Everything runs in this browser. No directories or project files are scanned and no network is accessed. History and drafts are off by default.",
    empty: zh
      ? "调整配置并生成确定性的 EditorConfig。"
      : "Adjust the settings and generate deterministic EditorConfig.",
    copy: zh ? "复制" : "Copy",
    download: zh ? "下载 .editorconfig" : "Download .editorconfig",
    copied: zh ? "已复制" : "Copied",
    downloaded: zh ? "已开始下载" : "Download started",
    copyFailed: zh ? "复制失败" : "Copy failed",
    note: zh
      ? "部分浏览器会保存为 editorconfig；请重命名为 .editorconfig。"
      : "Some browsers save this as editorconfig; rename it to .editorconfig.",
    overrideLabels: {
      markdown: "Markdown",
      makefile: "Makefile",
      yaml: "YAML",
      json: "JSON",
      python: "Python",
      go: "Go",
    } as Record<EditorConfigOverrideId, string>,
  };
}

function validState(value: unknown): value is State {
  if (!value || typeof value !== "object") return false;
  const state = value as Partial<State>;
  return (
    typeof state.root === "boolean" &&
    ["utf-8", "utf-8-bom", "latin1", "utf-16be", "utf-16le"].includes(
      state.charset ?? "",
    ) &&
    ["lf", "crlf", "cr"].includes(state.endOfLine ?? "") &&
    typeof state.insertFinalNewline === "boolean" &&
    typeof state.trimTrailingWhitespace === "boolean" &&
    ["space", "tab"].includes(state.indentStyle ?? "") &&
    [2, 4, 8].includes(state.indentSize ?? 0) &&
    Array.isArray(state.overrides) &&
    state.overrides.every((value) => editorConfigOverrideIds.includes(value))
  );
}

export function EditorConfigGenerator({ locale }: { locale: Locale }) {
  const copy = copyFor(locale);
  const [state, setState] = React.useState<State>(defaults);
  const [result, setResult] = React.useState<GeneratedEditorConfig | null>(
    null,
  );
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  useToolTextOutput(result?.content ?? "");
  const clear = React.useCallback(() => setResult(null), []);
  useToolPresetAdapter({
    kind: "editorconfig-generator",
    version: 1,
    capture: () => state,
    apply: (value) => {
      if (!validState(value)) return false;
      setState(value);
      clear();
      return true;
    },
  });
  React.useEffect(
    () =>
      registerRestore({
        kind: "editorconfig-generator",
        hasContent: () => Boolean(result),
        restore: (snapshot: ToolHistorySnapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "editorconfig-generator" ||
            !validState(snapshot.state)
          )
            return;
          const generated = generateEditorConfig({
            version: 1,
            ...snapshot.state,
          });
          setState(snapshot.state);
          setResult(generated.ok ? generated.value : null);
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
    const generated = generateEditorConfig({ version: 1, ...state });
    if (!generated.ok) return;
    setResult(generated.value);
    void recordSuccess({
      action: "generate",
      startedAt,
      input: state,
      output: {
        bytes: generated.value.outputBytes,
        overrides: generated.value.overrideCount,
      },
      detail: `${generated.value.overrideCount} overrides · .editorconfig`,
      snapshot: { version: 1, kind: "editorconfig-generator", state },
    });
  }
  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-muted/20 flex flex-wrap gap-2 border-b p-3">
        <Button size="sm" onClick={generate}>
          <Play />
          {copy.generate}
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            setState({
              ...defaults,
              overrides: [...editorConfigOverrideIds],
              indentSize: 4,
            });
            clear();
          }}
        >
          {copy.sample}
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
          {copy.reset}
        </Button>
      </div>
      <p className="flex items-start gap-2 border-b px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" />
        {copy.privacy}
      </p>
      <div className="block lg:grid lg:flex-1 lg:grid-cols-2 lg:divide-x">
        <section className="flex min-h-96 flex-col gap-4 p-3">
          <h2 className="text-xs font-semibold">{copy.settings}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-2 text-xs font-medium">
              <span>{copy.charset}</span>
              <Select
                value={state.charset}
                onValueChange={(value) =>
                  update({ charset: value as EditorConfigCharset })
                }
              >
                <SelectTrigger aria-label={copy.charset} controlSize="sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {["utf-8", "utf-8-bom", "latin1", "utf-16be", "utf-16le"].map(
                    (value) => (
                      <SelectItem key={value} value={value}>
                        {value}
                      </SelectItem>
                    ),
                  )}
                </SelectContent>
              </Select>
            </label>
            <label className="flex flex-col gap-2 text-xs font-medium">
              <span>{copy.eol}</span>
              <Select
                value={state.endOfLine}
                onValueChange={(value) =>
                  update({
                    endOfLine: value as EditorConfigEndOfLine,
                  })
                }
              >
                <SelectTrigger aria-label={copy.eol} controlSize="sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {["lf", "crlf", "cr"].map((value) => (
                    <SelectItem key={value} value={value}>
                      {value}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </label>
            <label className="flex flex-col gap-2 text-xs font-medium">
              <span>{copy.indentStyle}</span>
              <Select
                value={state.indentStyle}
                onValueChange={(value) =>
                  update({
                    indentStyle: value as EditorConfigIndentStyle,
                  })
                }
              >
                <SelectTrigger aria-label={copy.indentStyle} controlSize="sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="space">space</SelectItem>
                  <SelectItem value="tab">tab</SelectItem>
                </SelectContent>
              </Select>
            </label>
            <label className="flex flex-col gap-2 text-xs font-medium">
              <span>{copy.indentSize}</span>
              <Select
                value={String(state.indentSize)}
                onValueChange={(value) =>
                  update({
                    indentSize: Number(value) as EditorConfigIndentSize,
                  })
                }
              >
                <SelectTrigger aria-label={copy.indentSize} controlSize="sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[2, 4, 8].map((value) => (
                    <SelectItem key={value} value={String(value)}>
                      {value}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </label>
          </div>
          {[
            { key: "root", label: copy.root },
            { key: "insertFinalNewline", label: copy.finalNewline },
            { key: "trimTrailingWhitespace", label: copy.trim },
          ].map(({ key, label }) => (
            <label key={key} className={compactCheckboxLabelClasses}>
              <Checkbox
                aria-label={label}
                checked={state[key as "root"]}
                onCheckedChange={(value) => update({ [key]: value === true })}
              />
              {label}
            </label>
          ))}
          <h2 className="text-xs font-semibold">{copy.overrides}</h2>
          <div className="grid gap-2 sm:grid-cols-2">
            {editorConfigOverrideIds.map((id) => (
              <label
                key={id}
                className={`${compactCheckboxLabelClasses} rounded-md border p-2`}
              >
                <Checkbox
                  aria-label={copy.overrideLabels[id]}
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
                {copy.overrideLabels[id]}
              </label>
            ))}
          </div>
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
                {result.overrideCount} {copy.overrides}
              </p>
              <p className="text-muted-foreground text-xs">{copy.note}</p>
              <pre
                data-testid="editorconfig-output"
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
