"use client";

import {
  Clipboard,
  Download,
  Eraser,
  Eye,
  Play,
  ShieldCheck,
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
import {
  generateMetaTags,
  metaDescriptionRecommendedLength,
  metaTitleRecommendedLength,
} from "@/lib/tools/seo-metadata/transform";
import type {
  MetaPageType,
  MetaTagGeneration,
  SeoDiagnostic,
  TwitterCardType,
} from "@/lib/tools/seo-metadata/types";
import type { ToolError } from "@/lib/tools/types";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { copyText, downloadText } from "../text/text-tool-shared";

interface MetaTagSettings {
  pageType: MetaPageType;
  language: string;
  twitterCard: TwitterCardType;
}

interface MetaTagFields {
  title: string;
  description: string;
  canonicalUrl: string;
  siteName: string;
  imageUrl: string;
  twitterAccount: string;
}

interface MetaTagState {
  settings: MetaTagSettings;
  fields: MetaTagFields;
}

const defaultSettings: MetaTagSettings = {
  pageType: "website",
  language: "",
  twitterCard: "summary_large_image",
};

function emptyFields(): MetaTagFields {
  return {
    title: "",
    description: "",
    canonicalUrl: "",
    siteName: "",
    imageUrl: "",
    twitterAccount: "",
  };
}

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    generate: zh ? "生成标签" : "Generate tags",
    sample: zh ? "载入示例" : "Load sample",
    clear: zh ? "清空" : "Clear",
    input: zh ? "页面元数据" : "Page metadata",
    output: zh ? "生成的 HTML" : "Generated HTML",
    title: zh ? "页面标题" : "Page title",
    titlePlaceholder: zh
      ? "例如 本地开发工具集"
      : "For example, Local developer tools",
    description: zh ? "页面描述（可选）" : "Page description (optional)",
    descriptionPlaceholder: zh
      ? "简要说明页面提供的内容。"
      : "Briefly explain what the page offers.",
    canonicalUrl: zh ? "规范 URL（可选）" : "Canonical URL (optional)",
    siteName: zh ? "站点名称（可选）" : "Site name (optional)",
    pageType: zh ? "页面类型" : "Page type",
    website: zh ? "网站" : "Website",
    article: zh ? "文章" : "Article",
    language: zh ? "Open Graph 语言（可选）" : "Open Graph locale (optional)",
    languagePlaceholder: zh ? "例如 zh_CN" : "For example, en_US",
    imageUrl: zh ? "分享图片 URL（可选）" : "Share image URL (optional)",
    twitterCard: zh ? "Twitter Card 类型" : "Twitter Card type",
    summary: zh ? "摘要卡片" : "Summary",
    summaryLarge: zh ? "大图摘要卡片" : "Summary with large image",
    twitterAccount: zh ? "Twitter 账号（可选）" : "Twitter account (optional)",
    accountPlaceholder: "@example",
    titleCount: zh ? "标题字符" : "Title characters",
    descriptionCount: zh ? "描述字符" : "Description characters",
    heuristic: zh
      ? "60/160 字符仅为版本 1 本地启发式提示，不承诺排名或平台截断行为。"
      : "The 60/160 character checks are local version 1 heuristics, not ranking or platform-truncation guarantees.",
    privacy: zh
      ? "全部处理均在当前浏览器中完成。预览不会加载分享图片或访问填写的 URL。"
      : "Everything stays in this browser. The preview never loads the share image or visits entered URLs.",
    empty: zh
      ? "填写标题并生成后，将在这里显示 HTML、诊断与安全预览。"
      : "Enter a title and generate to see HTML, diagnostics, and a safe preview.",
    diagnostics: zh ? "诊断" : "Diagnostics",
    noDiagnostics: zh
      ? "未触发长度启发式提示。"
      : "No length heuristic warnings.",
    warning: zh ? "提示" : "Warning",
    preview: zh ? "本地启发式预览" : "Local heuristic preview",
    previewNotice: zh
      ? "此预览只模拟信息层级，不代表搜索或社交平台的实际像素、截断或抓取结果。"
      : "This preview only simulates information hierarchy; it does not represent actual platform pixels, truncation, or fetch results.",
    imagePlaceholder: zh ? "远程图片安全占位" : "Safe remote-image placeholder",
    copyHtml: zh ? "复制 HTML" : "Copy HTML",
    downloadHtml: zh ? "下载 HTML" : "Download HTML",
    downloaded: zh ? "已开始下载" : "Download started",
    copyFailed: zh ? "复制失败" : "Copy failed",
    titleRequired: zh ? "请输入页面标题。" : "Enter a page title.",
    canonicalInvalid: zh
      ? "规范 URL 必须是绝对 HTTP 或 HTTPS URL。"
      : "Canonical URL must be an absolute HTTP or HTTPS URL.",
    imageInvalid: zh
      ? "分享图片 URL 必须是绝对 HTTP 或 HTTPS URL。"
      : "Share image URL must be an absolute HTTP or HTTPS URL.",
    unsupported: zh
      ? "所选配置不受支持。"
      : "The selected setting is unsupported.",
  };
}

function characterCount(value: string) {
  return [...value].length;
}

function isSettings(value: unknown): value is MetaTagSettings {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<MetaTagSettings>;
  return (
    (candidate.pageType === "website" || candidate.pageType === "article") &&
    typeof candidate.language === "string" &&
    (candidate.twitterCard === "summary" ||
      candidate.twitterCard === "summary_large_image")
  );
}

function isFields(value: unknown): value is MetaTagFields {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<MetaTagFields>;
  return (
    typeof candidate.title === "string" &&
    typeof candidate.description === "string" &&
    typeof candidate.canonicalUrl === "string" &&
    typeof candidate.siteName === "string" &&
    typeof candidate.imageUrl === "string" &&
    typeof candidate.twitterAccount === "string"
  );
}

function localizeError(error: ToolError, locale: Locale) {
  const copy = copyFor(locale);
  if (error.path === "title") return copy.titleRequired;
  if (error.path === "canonicalUrl") return copy.canonicalInvalid;
  if (error.path === "imageUrl") return copy.imageInvalid;
  return locale === "en" ? error.message : copy.unsupported;
}

function diagnosticText(diagnostic: SeoDiagnostic, locale: Locale) {
  if (locale === "en") return diagnostic.message;
  if (diagnostic.code === "TITLE_OVER_RECOMMENDED_LENGTH")
    return `标题超过 ${metaTitleRecommendedLength} 字符启发式建议。`;
  return `描述超过 ${metaDescriptionRecommendedLength} 字符启发式建议。`;
}

function requestFor(state: MetaTagState) {
  return {
    version: 1 as const,
    ...state.fields,
    ...state.settings,
  };
}

function sampleFor(locale: Locale): MetaTagState {
  return locale === "zh"
    ? {
        settings: {
          pageType: "article",
          language: "zh_CN",
          twitterCard: "summary_large_image",
        },
        fields: {
          title: "浏览器本地开发工具集",
          description: "无需上传数据，即可格式化、分析和转换开发者内容。",
          canonicalUrl: "https://example.com/zh/tools",
          siteName: "IT Tools",
          imageUrl: "https://example.com/social-card.png",
          twitterAccount: "@example",
        },
      }
    : {
        settings: {
          pageType: "article",
          language: "en_US",
          twitterCard: "summary_large_image",
        },
        fields: {
          title: "Local developer tools",
          description:
            "Format, inspect, and convert developer data without uploading it.",
          canonicalUrl: "https://example.com/en/tools",
          siteName: "IT Tools",
          imageUrl: "https://example.com/social-card.png",
          twitterAccount: "@example",
        },
      };
}

export function MetaTagGenerator({ locale }: { locale: Locale }) {
  const copy = copyFor(locale);
  const [settings, setSettings] =
    React.useState<MetaTagSettings>(defaultSettings);
  const [fields, setFields] = React.useState<MetaTagFields>(emptyFields);
  const [result, setResult] = React.useState<MetaTagGeneration | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  useToolTextOutput(result?.html ?? "");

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
    kind: "meta-tag-generator",
    version: 1,
    capture: () => settings,
    apply: applySettings,
  });

  const execute = React.useCallback(
    (state: MetaTagState) => generateMetaTags(requestFor(state)),
    [],
  );

  React.useEffect(
    () =>
      registerRestore({
        kind: "meta-tag-generator",
        hasContent: () =>
          Object.values(fields).some(Boolean) || Boolean(result),
        restore: (snapshot: ToolHistorySnapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "meta-tag-generator" ||
            !snapshot.state ||
            typeof snapshot.state !== "object"
          )
            return;
          const state = snapshot.state as Partial<MetaTagState>;
          if (!isSettings(state.settings) || !isFields(state.fields)) return;
          const restored = execute({
            settings: state.settings,
            fields: state.fields,
          });
          setSettings(state.settings);
          setFields(state.fields);
          setResult(restored.ok ? restored.value : null);
          setError(restored.ok ? null : localizeError(restored.error, locale));
        },
      }),
    [execute, fields, locale, registerRestore, result],
  );

  function updateField(key: keyof MetaTagFields, value: string) {
    setFields((current) => ({ ...current, [key]: value }));
    clearResult();
  }

  function updateSettings(patch: Partial<MetaTagSettings>) {
    setSettings((current) => ({ ...current, ...patch }));
    clearResult();
  }

  function generate() {
    const state = { settings, fields };
    const startedAt = Date.now();
    const generated = execute(state);
    if (!generated.ok) {
      setResult(null);
      setError(localizeError(generated.error, locale));
      return;
    }
    setResult(generated.value);
    setError(null);
    void recordSuccess({
      action: "generate",
      startedAt,
      input: requestFor(state),
      output: {
        tags: generated.value.html.split("\n").length,
        warnings: generated.value.summary.warnings,
      },
      detail: `${generated.value.html.split("\n").length} tags · ${generated.value.summary.warnings} warnings`,
      snapshot: {
        version: 1,
        kind: "meta-tag-generator",
        state,
      },
    });
  }

  function loadSample() {
    const sample = sampleFor(locale);
    setSettings(sample.settings);
    setFields(sample.fields);
    clearResult();
  }

  function clear() {
    setSettings(defaultSettings);
    setFields(emptyFields());
    clearResult();
  }

  async function copyHtml() {
    if (!result) return;
    try {
      await copyText(result.html, locale);
    } catch {
      toast.error(copy.copyFailed);
    }
  }

  function downloadHtml() {
    if (!result) return;
    downloadText(result.html, "meta-tags.html", "text/html;charset=utf-8");
    toast.success(copy.downloaded);
  }

  const titleCount = characterCount(fields.title);
  const descriptionCount = characterCount(fields.description);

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
        <Button type="button" size="sm" variant="ghost" onClick={clear}>
          <Eraser />
          {copy.clear}
        </Button>
      </div>

      <p className="flex items-start gap-2 border-b px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" />
        {copy.privacy}
      </p>

      <div className="grid flex-1 lg:grid-cols-2 lg:divide-x">
        <section className="flex min-h-96 flex-col gap-4 p-3">
          <h2 className="text-xs font-semibold">{copy.input}</h2>
          <label className="flex flex-col gap-2">
            <span className="flex justify-between gap-2 text-xs font-medium">
              <span>{copy.title}</span>
              <span
                className={
                  titleCount > metaTitleRecommendedLength
                    ? "text-amber-700 dark:text-amber-300"
                    : "text-muted-foreground"
                }
              >
                {copy.titleCount}: {titleCount}/{metaTitleRecommendedLength}
              </span>
            </span>
            <WorkspaceInput
              aria-label={copy.title}
              value={fields.title}
              onChange={(event) => updateField("title", event.target.value)}
              placeholder={copy.titlePlaceholder}
            />
          </label>
          <label className="flex flex-col gap-2">
            <span className="flex justify-between gap-2 text-xs font-medium">
              <span>{copy.description}</span>
              <span
                className={
                  descriptionCount > metaDescriptionRecommendedLength
                    ? "text-amber-700 dark:text-amber-300"
                    : "text-muted-foreground"
                }
              >
                {copy.descriptionCount}: {descriptionCount}/
                {metaDescriptionRecommendedLength}
              </span>
            </span>
            <WorkspaceTextarea
              aria-label={copy.description}
              value={fields.description}
              onChange={(event) =>
                updateField("description", event.target.value)
              }
              placeholder={copy.descriptionPlaceholder}
              className="min-h-24 resize-y"
            />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-2">
              <span className="text-xs font-medium">{copy.canonicalUrl}</span>
              <WorkspaceInput
                aria-label={copy.canonicalUrl}
                value={fields.canonicalUrl}
                onChange={(event) =>
                  updateField("canonicalUrl", event.target.value)
                }
                placeholder="https://example.com/page"
                inputMode="url"
                spellCheck={false}
              />
            </label>
            <label className="flex flex-col gap-2">
              <span className="text-xs font-medium">{copy.siteName}</span>
              <WorkspaceInput
                aria-label={copy.siteName}
                value={fields.siteName}
                onChange={(event) =>
                  updateField("siteName", event.target.value)
                }
                placeholder="IT Tools"
              />
            </label>
            <label className="flex flex-col gap-2">
              <span className="text-xs font-medium">{copy.pageType}</span>
              <Select
                value={settings.pageType}
                onValueChange={(pageType) =>
                  updateSettings({ pageType: pageType as MetaPageType })
                }
              >
                <SelectTrigger
                  aria-label={copy.pageType}
                  controlSize="sm"
                  className="w-full"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="website">{copy.website}</SelectItem>
                  <SelectItem value="article">{copy.article}</SelectItem>
                </SelectContent>
              </Select>
            </label>
            <label className="flex flex-col gap-2">
              <span className="text-xs font-medium">{copy.language}</span>
              <WorkspaceInput
                aria-label={copy.language}
                value={settings.language}
                onChange={(event) =>
                  updateSettings({ language: event.target.value })
                }
                placeholder={copy.languagePlaceholder}
                spellCheck={false}
              />
            </label>
            <label className="flex flex-col gap-2 sm:col-span-2">
              <span className="text-xs font-medium">{copy.imageUrl}</span>
              <WorkspaceInput
                aria-label={copy.imageUrl}
                value={fields.imageUrl}
                onChange={(event) =>
                  updateField("imageUrl", event.target.value)
                }
                placeholder="https://example.com/card.png"
                inputMode="url"
                spellCheck={false}
              />
            </label>
            <label className="flex flex-col gap-2">
              <span className="text-xs font-medium">{copy.twitterCard}</span>
              <Select
                value={settings.twitterCard}
                onValueChange={(twitterCard) =>
                  updateSettings({
                    twitterCard: twitterCard as TwitterCardType,
                  })
                }
              >
                <SelectTrigger
                  aria-label={copy.twitterCard}
                  controlSize="sm"
                  className="w-full"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="summary">{copy.summary}</SelectItem>
                  <SelectItem value="summary_large_image">
                    {copy.summaryLarge}
                  </SelectItem>
                </SelectContent>
              </Select>
            </label>
            <label className="flex flex-col gap-2">
              <span className="text-xs font-medium">{copy.twitterAccount}</span>
              <WorkspaceInput
                aria-label={copy.twitterAccount}
                value={fields.twitterAccount}
                onChange={(event) =>
                  updateField("twitterAccount", event.target.value)
                }
                placeholder={copy.accountPlaceholder}
                spellCheck={false}
              />
            </label>
          </div>
          <p className="text-muted-foreground text-xs">{copy.heuristic}</p>
          {error ? (
            <p
              role="alert"
              className="border-destructive/40 bg-destructive/5 text-destructive rounded-md border p-3 text-xs"
            >
              {error}
            </p>
          ) : null}
        </section>

        <section className="flex min-h-96 min-w-0 flex-col gap-4 p-3">
          <h2 className="text-xs font-semibold">{copy.output}</h2>
          {result ? (
            <>
              <div className="rounded-md border">
                <pre className="max-h-80 overflow-auto p-3 text-xs break-all whitespace-pre-wrap">
                  <code>{result.html}</code>
                </pre>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void copyHtml()}
                >
                  <Clipboard />
                  {copy.copyHtml}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={downloadHtml}
                >
                  <Download />
                  {copy.downloadHtml}
                </Button>
              </div>
              <section className="rounded-md border p-3">
                <h3 className="flex items-center gap-2 text-xs font-semibold">
                  <TriangleAlert className="size-4" />
                  {copy.diagnostics}
                </h3>
                {result.diagnostics.length ? (
                  <ul className="mt-2 space-y-1 text-xs">
                    {result.diagnostics.map((diagnostic) => (
                      <li key={`${diagnostic.code}-${diagnostic.path}`}>
                        {copy.warning}: {diagnosticText(diagnostic, locale)}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-muted-foreground mt-2 text-xs">
                    {copy.noDiagnostics}
                  </p>
                )}
              </section>
              <section
                aria-label={copy.preview}
                className="overflow-hidden rounded-lg border"
              >
                <div className="flex items-center gap-2 border-b px-3 py-2">
                  <Eye className="size-4" />
                  <h3 className="text-xs font-semibold">{copy.preview}</h3>
                </div>
                {result.input.imageUrl ? (
                  <div className="bg-muted flex aspect-[1.91/1] items-center justify-center border-b p-4 text-center text-xs">
                    <div>
                      <p className="font-medium">{copy.imagePlaceholder}</p>
                      <p className="text-muted-foreground mt-1 break-all">
                        {result.input.imageUrl}
                      </p>
                    </div>
                  </div>
                ) : null}
                <div className="space-y-1 p-3">
                  <p className="text-muted-foreground truncate text-xs">
                    {result.input.siteName ??
                      result.input.canonicalUrl ??
                      "example.com"}
                  </p>
                  <p className="font-semibold">{result.input.title}</p>
                  {result.input.description ? (
                    <p className="text-muted-foreground text-sm">
                      {result.input.description}
                    </p>
                  ) : null}
                  <p className="text-muted-foreground pt-2 text-xs">
                    {copy.previewNotice}
                  </p>
                </div>
              </section>
            </>
          ) : (
            <p className="text-muted-foreground text-sm">{copy.empty}</p>
          )}
        </section>
      </div>
    </div>
  );
}
