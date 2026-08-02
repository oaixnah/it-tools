"use client";

import {
  Clipboard,
  Download,
  Eraser,
  FileJson,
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
import {
  WorkspaceInput,
  WorkspaceTextarea,
} from "@/features/tools/workspace-fields";
import type { Locale } from "@/lib/i18n/config";
import { generateWebAppManifest } from "@/lib/tools/web-app-manifest/transform";
import type {
  GeneratedWebAppManifest,
  WebAppManifestDirection,
  WebAppManifestDisplay,
  WebAppManifestOrientation,
  WebAppManifestRequest,
} from "@/lib/tools/web-app-manifest/types";
import type { ToolError } from "@/lib/tools/types";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { copyText, downloadText } from "../text/text-tool-shared";

type ManifestFields = Pick<
  WebAppManifestRequest,
  "name" | "shortName" | "description" | "id" | "startUrl" | "scope"
>;

type ManifestSettings = Pick<
  WebAppManifestRequest,
  | "display"
  | "orientation"
  | "direction"
  | "language"
  | "themeColor"
  | "backgroundColor"
  | "includeStandardIcons"
>;

interface ManifestState {
  fields: ManifestFields;
  settings: ManifestSettings;
}

const defaultFields: ManifestFields = {
  name: "",
  shortName: "",
  description: "",
  id: "/",
  startUrl: "/",
  scope: "/",
};

const defaultSettings: ManifestSettings = {
  display: "standalone",
  orientation: "any",
  direction: "auto",
  language: "",
  themeColor: "#111827",
  backgroundColor: "#FFFFFF",
  includeStandardIcons: true,
};

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    generate: zh ? "生成 Manifest" : "Generate manifest",
    sample: zh ? "载入示例" : "Load sample",
    reset: zh ? "重置" : "Reset",
    input: zh ? "应用信息" : "Application details",
    output: zh ? "生成的 Manifest" : "Generated manifest",
    name: zh ? "应用名称" : "Application name",
    shortName: zh ? "短名称" : "Short name",
    description: zh ? "描述（可选）" : "Description (optional)",
    id: zh ? "应用 ID 路径" : "Application ID path",
    startUrl: zh ? "启动 URL" : "Start URL",
    scope: zh ? "作用域" : "Scope",
    display: zh ? "显示模式" : "Display mode",
    orientation: zh ? "屏幕方向" : "Orientation",
    direction: zh ? "文字方向" : "Text direction",
    language: zh ? "语言标签（可选）" : "Language tag (optional)",
    themeColor: zh ? "主题颜色" : "Theme color",
    backgroundColor: zh ? "背景颜色" : "Background color",
    icons: zh ? "包含标准图标声明" : "Include standard icon declarations",
    iconNote: zh
      ? "固定引用 /icons/icon-192.png、icon-512.png 和 icon-maskable-512.png；本工具不生成图片。"
      : "References /icons/icon-192.png, icon-512.png, and icon-maskable-512.png; this tool does not create the images.",
    privacy: zh
      ? "全部处理在当前浏览器中完成；不访问填写的路径，也不发出网络请求。"
      : "Everything runs in this browser. Entered paths are never visited and no network request is made.",
    empty: zh
      ? "填写应用信息并生成后，将在这里显示确定性的 JSON。"
      : "Enter application details and generate to see deterministic JSON here.",
    link: zh ? "HTML 引用" : "HTML link",
    iconCount: zh ? "图标声明" : "Icon declarations",
    copy: zh ? "复制 JSON" : "Copy JSON",
    download: zh ? "下载 Manifest" : "Download manifest",
    copied: zh ? "已复制" : "Copied",
    downloaded: zh ? "已开始下载" : "Download started",
    copyFailed: zh ? "复制失败" : "Copy failed",
    invalid: zh
      ? "请检查标出的 Manifest 字段。"
      : "Check the highlighted manifest field.",
    options: {
      standalone: zh ? "独立应用" : "Standalone",
      "minimal-ui": zh ? "最小浏览器控件" : "Minimal UI",
      fullscreen: zh ? "全屏" : "Fullscreen",
      browser: zh ? "浏览器" : "Browser",
      any: zh ? "任意" : "Any",
      portrait: zh ? "纵向" : "Portrait",
      landscape: zh ? "横向" : "Landscape",
      auto: zh ? "自动" : "Auto",
      ltr: zh ? "从左到右" : "Left to right",
      rtl: zh ? "从右到左" : "Right to left",
    },
  };
}

function requestFor(state: ManifestState): WebAppManifestRequest {
  return { version: 1, ...state.fields, ...state.settings };
}

function sampleFor(locale: Locale): ManifestState {
  return {
    fields: {
      name: locale === "zh" ? "本地开发工具" : "Local Developer Tools",
      shortName: locale === "zh" ? "开发工具" : "Dev Tools",
      description:
        locale === "zh"
          ? "隐私优先、离线可用的浏览器工具集。"
          : "Privacy-first browser tools that work offline.",
      id: "/tools/",
      startUrl: "/tools/?source=installed",
      scope: "/tools/",
    },
    settings: {
      ...defaultSettings,
      language: locale === "zh" ? "zh-CN" : "en",
      themeColor: "#2563EB",
    },
  };
}

function isFields(value: unknown): value is ManifestFields {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<ManifestFields>;
  return ["name", "shortName", "description", "id", "startUrl", "scope"].every(
    (key) => typeof candidate[key as keyof ManifestFields] === "string",
  );
}

function isSettings(value: unknown): value is ManifestSettings {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<ManifestSettings>;
  return (
    ["standalone", "minimal-ui", "fullscreen", "browser"].includes(
      candidate.display ?? "",
    ) &&
    ["any", "portrait", "landscape"].includes(candidate.orientation ?? "") &&
    ["auto", "ltr", "rtl"].includes(candidate.direction ?? "") &&
    typeof candidate.language === "string" &&
    typeof candidate.themeColor === "string" &&
    typeof candidate.backgroundColor === "string" &&
    typeof candidate.includeStandardIcons === "boolean"
  );
}

function errorFor(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  const labels: Record<string, string> = {
    name: "应用名称",
    shortName: "短名称",
    description: "描述",
    id: "应用 ID 路径",
    startUrl: "启动 URL",
    scope: "作用域",
    display: "显示模式",
    orientation: "屏幕方向",
    direction: "文字方向",
    language: "语言标签",
    themeColor: "主题颜色",
    backgroundColor: "背景颜色",
  };
  return `${labels[error.path ?? ""] ?? "Manifest"}无效：请使用受支持的值或根相对同源路径。`;
}

function fieldClass() {
  return "flex flex-col gap-2";
}

export function WebAppManifestGenerator({ locale }: { locale: Locale }) {
  const copy = copyFor(locale);
  const [fields, setFields] = React.useState<ManifestFields>(defaultFields);
  const [settings, setSettings] =
    React.useState<ManifestSettings>(defaultSettings);
  const [result, setResult] = React.useState<GeneratedWebAppManifest | null>(
    null,
  );
  const [error, setError] = React.useState<ToolError | null>(null);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  useToolTextOutput(result?.json ?? "");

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
    kind: "web-app-manifest-generator",
    version: 1,
    capture: () => settings,
    apply: applySettings,
  });

  React.useEffect(
    () =>
      registerRestore({
        kind: "web-app-manifest-generator",
        hasContent: () => fields.name !== "" || Boolean(result),
        restore: (snapshot: ToolHistorySnapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "web-app-manifest-generator" ||
            !snapshot.state ||
            typeof snapshot.state !== "object"
          )
            return;
          const state = snapshot.state as Partial<ManifestState>;
          if (!isFields(state.fields) || !isSettings(state.settings)) return;
          const generated = generateWebAppManifest(
            requestFor({ fields: state.fields, settings: state.settings }),
          );
          setFields(state.fields);
          setSettings(state.settings);
          setResult(generated.ok ? generated.value : null);
          setError(generated.ok ? null : generated.error);
        },
      }),
    [fields.name, registerRestore, result],
  );

  function updateField(key: keyof ManifestFields, value: string) {
    setFields((current) => ({ ...current, [key]: value }));
    clearResult();
  }

  function updateSettings(patch: Partial<ManifestSettings>) {
    setSettings((current) => ({ ...current, ...patch }));
    clearResult();
  }

  function generate() {
    const state = { fields, settings };
    const startedAt = Date.now();
    const generated = generateWebAppManifest(requestFor(state));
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
      input: requestFor(state),
      output: {
        bytes: new TextEncoder().encode(generated.value.json).byteLength,
        icons: generated.value.iconCount,
      },
      detail: `${generated.value.iconCount} icons · manifest.webmanifest`,
      snapshot: {
        version: 1,
        kind: "web-app-manifest-generator",
        state,
      },
    });
  }

  function loadSample() {
    const sample = sampleFor(locale);
    setFields(sample.fields);
    setSettings(sample.settings);
    clearResult();
  }

  function reset() {
    setFields(defaultFields);
    setSettings(defaultSettings);
    clearResult();
  }

  async function copyJson() {
    if (!result) return;
    try {
      await copyText(result.json, locale);
      toast.success(copy.copied);
    } catch {
      toast.error(copy.copyFailed);
    }
  }

  function downloadManifest() {
    if (!result) return;
    downloadText(
      result.json,
      result.fileName,
      "application/manifest+json;charset=utf-8",
    );
    toast.success(copy.downloaded);
  }

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-muted/20 flex flex-wrap gap-2 border-b p-3">
        <Button type="button" size="sm" onClick={generate}>
          <Play />
          {copy.generate}
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={loadSample}>
          {copy.sample}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={reset}>
          <Eraser />
          {copy.reset}
        </Button>
      </div>

      <p className="flex items-start gap-2 border-b px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" />
        {copy.privacy}
      </p>

      <div className="block lg:grid lg:flex-1 lg:grid-cols-2 lg:divide-x">
        <section className="flex min-h-96 flex-col gap-4 p-3">
          <h2 className="text-xs font-semibold">{copy.input}</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className={fieldClass()}>
              <span className="text-xs font-medium">{copy.name}</span>
              <WorkspaceInput
                aria-label={copy.name}
                value={fields.name}
                onChange={(event) => updateField("name", event.target.value)}
                aria-invalid={error?.path === "name"}
              />
            </label>
            <label className={fieldClass()}>
              <span className="text-xs font-medium">{copy.shortName}</span>
              <WorkspaceInput
                aria-label={copy.shortName}
                value={fields.shortName}
                onChange={(event) =>
                  updateField("shortName", event.target.value)
                }
                aria-invalid={error?.path === "shortName"}
              />
            </label>
            <label className={`${fieldClass()} sm:col-span-2`}>
              <span className="text-xs font-medium">{copy.description}</span>
              <WorkspaceTextarea
                aria-label={copy.description}
                value={fields.description}
                onChange={(event) =>
                  updateField("description", event.target.value)
                }
                className="min-h-20 resize-y"
                aria-invalid={error?.path === "description"}
              />
            </label>
            {(["id", "startUrl", "scope"] as const).map((key) => (
              <label key={key} className={fieldClass()}>
                <span className="text-xs font-medium">{copy[key]}</span>
                <WorkspaceInput
                  aria-label={copy[key]}
                  value={fields[key]}
                  onChange={(event) => updateField(key, event.target.value)}
                  spellCheck={false}
                  aria-invalid={error?.path === key}
                />
              </label>
            ))}
            <label className={fieldClass()}>
              <span className="text-xs font-medium">{copy.display}</span>
              <Select
                value={settings.display}
                onValueChange={(value) =>
                  updateSettings({ display: value as WebAppManifestDisplay })
                }
              >
                <SelectTrigger
                  aria-label={copy.display}
                  controlSize="sm"
                  className="w-full"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(
                    [
                      "standalone",
                      "minimal-ui",
                      "fullscreen",
                      "browser",
                    ] as const
                  ).map((value) => (
                    <SelectItem key={value} value={value}>
                      {copy.options[value]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </label>
            <label className={fieldClass()}>
              <span className="text-xs font-medium">{copy.orientation}</span>
              <Select
                value={settings.orientation}
                onValueChange={(value) =>
                  updateSettings({
                    orientation: value as WebAppManifestOrientation,
                  })
                }
              >
                <SelectTrigger
                  aria-label={copy.orientation}
                  controlSize="sm"
                  className="w-full"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(["any", "portrait", "landscape"] as const).map((value) => (
                    <SelectItem key={value} value={value}>
                      {copy.options[value]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </label>
            <label className={fieldClass()}>
              <span className="text-xs font-medium">{copy.direction}</span>
              <Select
                value={settings.direction}
                onValueChange={(value) =>
                  updateSettings({
                    direction: value as WebAppManifestDirection,
                  })
                }
              >
                <SelectTrigger
                  aria-label={copy.direction}
                  controlSize="sm"
                  className="w-full"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(["auto", "ltr", "rtl"] as const).map((value) => (
                    <SelectItem key={value} value={value}>
                      {copy.options[value]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </label>
            <label className={fieldClass()}>
              <span className="text-xs font-medium">{copy.language}</span>
              <WorkspaceInput
                aria-label={copy.language}
                value={settings.language}
                onChange={(event) =>
                  updateSettings({ language: event.target.value })
                }
                placeholder="en-US"
                spellCheck={false}
                aria-invalid={error?.path === "language"}
              />
            </label>
            <label className={fieldClass()}>
              <span className="text-xs font-medium">{copy.themeColor}</span>
              <WorkspaceInput
                aria-label={copy.themeColor}
                value={settings.themeColor}
                onChange={(event) =>
                  updateSettings({ themeColor: event.target.value })
                }
                spellCheck={false}
                aria-invalid={error?.path === "themeColor"}
              />
            </label>
            <label className={fieldClass()}>
              <span className="text-xs font-medium">
                {copy.backgroundColor}
              </span>
              <WorkspaceInput
                aria-label={copy.backgroundColor}
                value={settings.backgroundColor}
                onChange={(event) =>
                  updateSettings({ backgroundColor: event.target.value })
                }
                spellCheck={false}
                aria-invalid={error?.path === "backgroundColor"}
              />
            </label>
          </div>
          <label className={compactCheckboxLabelClasses}>
            <Checkbox
              aria-label={copy.icons}
              checked={settings.includeStandardIcons}
              onCheckedChange={(checked) =>
                updateSettings({ includeStandardIcons: checked === true })
              }
            />
            <span>{copy.icons}</span>
          </label>
          <p className="text-muted-foreground text-xs">{copy.iconNote}</p>
          {error ? (
            <p role="alert" className="text-destructive text-sm">
              {errorFor(error, locale)}
            </p>
          ) : null}
        </section>

        <section className="flex min-h-96 flex-col">
          <div className="bg-muted/35 flex min-h-10 flex-wrap items-center gap-2 border-b px-3 py-2">
            <span className="mr-auto flex items-center gap-2 text-xs font-semibold">
              <FileJson className="size-4" />
              {copy.output}
            </span>
            <Button
              size="sm"
              variant="ghost"
              disabled={!result}
              onClick={() => void copyJson()}
            >
              <Clipboard />
              {copy.copy}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={!result}
              onClick={downloadManifest}
            >
              <Download />
              {copy.download}
            </Button>
          </div>
          {result ? (
            <div className="flex flex-1 flex-col gap-3 overflow-auto p-3">
              <div className="text-muted-foreground flex flex-wrap gap-4 text-xs">
                <span>
                  {copy.iconCount}: {result.iconCount}
                </span>
                <span>
                  {copy.link}: <code>{result.htmlLink}</code>
                </span>
              </div>
              <pre
                data-testid="manifest-output"
                className="bg-muted/35 min-h-80 overflow-auto rounded-md border p-3 text-xs"
              >
                <code>{result.json}</code>
              </pre>
            </div>
          ) : (
            <p className="text-muted-foreground m-auto max-w-md p-6 text-center text-sm">
              {error ? copy.invalid : copy.empty}
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
