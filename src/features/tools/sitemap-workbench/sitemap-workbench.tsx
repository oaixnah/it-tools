"use client";

import {
  Clipboard,
  CodeXml,
  Download,
  Eraser,
  Plus,
  SearchCheck,
  ShieldCheck,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { useToolExecutionHistory } from "@/components/layout/tool-history-provider";
import { useToolTextOutput } from "@/components/layout/tool-workspace-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { WorkspaceCodeEditor } from "@/features/tools/workspace-fields";
import { getCodeLanguage } from "@/features/tools/data-format/editor-language";
import type { Locale } from "@/lib/i18n/config";
import {
  analyzeSitemap,
  generateSitemap,
} from "@/lib/tools/seo-metadata/sitemap";
import type {
  SeoDiagnostic,
  SitemapAnalysis,
  SitemapChangeFrequency,
  SitemapDocumentKind,
  SitemapIndexEntry,
  SitemapUrlEntry,
} from "@/lib/tools/seo-metadata/types";
import type { ToolError } from "@/lib/tools/types";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { getEditorHistoryControls } from "../editor-history";
import { copyText, downloadText } from "../text/text-tool-shared";

type GeneratorEntry = SitemapUrlEntry;

interface SitemapWorkbenchState {
  kind: SitemapDocumentKind;
  entries: GeneratorEntry[];
  source: string;
}

const changeFrequencies: SitemapChangeFrequency[] = [
  "always",
  "hourly",
  "daily",
  "weekly",
  "monthly",
  "yearly",
  "never",
];

function initialEntries(): GeneratorEntry[] {
  return [{ loc: "", lastmod: "", changefreq: undefined, priority: "" }];
}

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    generate: zh ? "生成 Sitemap XML" : "Generate Sitemap XML",
    analyze: zh ? "分析 Sitemap XML" : "Analyze Sitemap XML",
    sample: zh ? "载入示例" : "Load sample",
    clear: zh ? "清空" : "Clear",
    generator: zh ? "结构化生成器" : "Structured generator",
    source: zh ? "Sitemap XML 源码" : "Sitemap XML source",
    output: zh ? "规范化 Sitemap XML" : "Normalized Sitemap XML",
    urlset: zh ? "URL Sitemap" : "URL Sitemap",
    index: zh ? "Sitemap 索引" : "Sitemap Index",
    entry: zh ? "条目" : "Entry",
    location: zh ? "绝对 URL" : "Absolute URL",
    lastmod: zh ? "最后修改时间" : "Last modified",
    changefreq: zh ? "更新频率" : "Change frequency",
    priority: zh ? "优先级" : "Priority",
    optional: zh ? "可选" : "optional",
    addEntry: zh ? "添加条目" : "Add entry",
    removeEntry: zh ? "移除条目" : "Remove entry",
    diagnostics: zh ? "诊断" : "Diagnostics",
    noDiagnostics: zh ? "未发现本地结构问题。" : "No local structural issues.",
    preview: zh ? "条目预览" : "Entry preview",
    entries: zh ? "条目数" : "Entries",
    extensions: zh ? "扩展数" : "Extensions",
    type: zh ? "文档类型" : "Document type",
    copy: zh ? "复制 Sitemap XML" : "Copy Sitemap XML",
    download: zh ? "下载 Sitemap XML" : "Download Sitemap XML",
    downloaded: zh ? "已开始下载" : "Download started",
    copyFailed: zh ? "复制失败" : "Copy failed",
    empty: zh
      ? "使用结构化生成器或粘贴 Sitemap XML 源码后进行分析。"
      : "Use the structured generator or paste Sitemap XML source, then analyze it.",
    privacy: zh
      ? "生成、解析和诊断均在当前浏览器完成；不会抓取、提交或访问任何输入 URL。"
      : "Generation, parsing, and diagnostics stay in this browser; input URLs are never fetched, submitted, or visited.",
    boundary: zh
      ? "版本 1 覆盖 Sitemap 核心 XML；单文件最多 50,000 条和 50 MiB。Sitemap 不保证抓取或收录，Google 会忽略 changefreq 和 priority。"
      : "Version 1 covers core Sitemap XML with 50,000-entry and 50 MiB protocol limits. Sitemaps do not guarantee crawling or indexing, and Google ignores changefreq and priority.",
    sourceRequired: zh
      ? "请输入 Sitemap XML 源码。"
      : "Enter Sitemap XML source.",
    generationRequired: zh
      ? "至少需要一个 Sitemap 条目。"
      : "At least one Sitemap entry is required.",
    tooLarge: zh
      ? "源码不得超过 5 MiB UTF-8 文本，且单文件最多 50,000 条。"
      : "Source must not exceed 5 MiB of UTF-8 text and a file cannot exceed 50,000 entries.",
    invalidLocation: zh
      ? "URL 必须是少于 2,048 个字符的绝对 HTTP 或 HTTPS 地址。"
      : "URLs must be absolute HTTP or HTTPS locations shorter than 2,048 characters.",
    invalidDate: zh
      ? "日期必须是 YYYY-MM-DD 或带时区的 W3C 日期时间。"
      : "Dates must be YYYY-MM-DD or W3C date-times with a timezone.",
    invalidPriority: zh
      ? "优先级必须是 0.0 到 1.0 的小数。"
      : "Priority must be a decimal value from 0.0 to 1.0.",
  };
}

function isEntry(value: unknown): value is GeneratorEntry {
  if (!value || typeof value !== "object") return false;
  const entry = value as Partial<GeneratorEntry>;
  return (
    typeof entry.loc === "string" &&
    (entry.lastmod === undefined || typeof entry.lastmod === "string") &&
    (entry.priority === undefined || typeof entry.priority === "string") &&
    (entry.changefreq === undefined ||
      changeFrequencies.includes(entry.changefreq))
  );
}

function isState(value: unknown): value is SitemapWorkbenchState {
  if (!value || typeof value !== "object") return false;
  const state = value as Partial<SitemapWorkbenchState>;
  return (
    (state.kind === "urlset" || state.kind === "index") &&
    Array.isArray(state.entries) &&
    state.entries.every(isEntry) &&
    typeof state.source === "string"
  );
}

function localizeError(error: ToolError, locale: Locale) {
  const copy = copyFor(locale);
  if (error.code === "EMPTY_INPUT")
    return error.path === "$" ? copy.sourceRequired : copy.generationRequired;
  if (error.code === "LIMIT_EXCEEDED") return copy.tooLarge;
  if (error.path?.endsWith(".loc")) return copy.invalidLocation;
  if (error.path?.endsWith(".lastmod")) return copy.invalidDate;
  if (error.path?.endsWith(".priority")) return copy.invalidPriority;
  return error.message;
}

function diagnosticText(diagnostic: SeoDiagnostic, locale: Locale) {
  if (locale === "en") return diagnostic.message;
  const messages: Record<string, string> = {
    EXTENSION_ELEMENT: "已保留命名空间扩展，但不会对其结构进行校验。",
    UNKNOWN_CORE_ELEMENT: "当前 Sitemap 文档类型不支持该核心元素。",
    INVALID_ENTRY: "每个 Sitemap 条目必须是 XML 元素。",
    DUPLICATE_ELEMENT: "同一条目中的核心元素只能出现一次。",
    MISSING_LOCATION: "每个 Sitemap 条目必须包含一个 loc 元素。",
    INVALID_LOCATION: "URL 必须是少于 2,048 个字符的绝对 HTTP 或 HTTPS 地址。",
    INVALID_LASTMOD: "日期必须是 YYYY-MM-DD 或带时区的 W3C 日期时间。",
    INVALID_CHANGEFREQ: "更新频率不是 Sitemap 协议支持的值。",
    INVALID_PRIORITY: "优先级必须是 0.0 到 1.0 的小数。",
    EMPTY_DOCUMENT: "Sitemap 文档不包含任何条目。",
    DUPLICATE_LOCATION: "重复 URL 可以移除而不改变 Sitemap。",
    MIXED_HOSTS: "URL Sitemap 中的所有 URL 必须使用同一主机。",
  };
  return messages[diagnostic.code] ?? diagnostic.message;
}

function sampleState(kind: SitemapDocumentKind): SitemapWorkbenchState {
  const entries: GeneratorEntry[] =
    kind === "urlset"
      ? [
          {
            loc: "https://example.com/",
            lastmod: "2026-07-29",
            changefreq: "weekly",
            priority: "1.0",
          },
          {
            loc: "https://example.com/docs/",
            lastmod: "2026-07-28",
            changefreq: "monthly",
            priority: "0.8",
          },
        ]
      : [
          {
            loc: "https://example.com/sitemap-pages.xml",
            lastmod: "2026-07-29",
          },
          {
            loc: "https://example.com/sitemap-posts.xml",
            lastmod: "2026-07-28",
          },
        ];
  const generated = generateSitemap({
    version: 1,
    kind,
    entries: kind === "urlset" ? entries : (entries as SitemapIndexEntry[]),
  });
  return {
    kind,
    entries,
    source: generated.ok ? generated.value.source : "",
  };
}

export function SitemapWorkbench({ locale }: { locale: Locale }) {
  const copy = copyFor(locale);
  const [kind, setKind] = React.useState<SitemapDocumentKind>("urlset");
  const [entries, setEntries] =
    React.useState<GeneratorEntry[]>(initialEntries);
  const [source, setSource] = React.useState("");
  const [analysis, setAnalysis] = React.useState<SitemapAnalysis | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  useToolTextOutput(analysis?.formatted ?? "");

  const clearResult = React.useCallback(() => {
    setAnalysis(null);
    setError(null);
  }, []);

  React.useEffect(
    () =>
      registerRestore({
        kind: "sitemap-workbench",
        hasContent: () => Boolean(source || analysis),
        restore: (snapshot: ToolHistorySnapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "sitemap-workbench" ||
            !isState(snapshot.state)
          )
            return;
          const result = analyzeSitemap(snapshot.state.source);
          setKind(snapshot.state.kind);
          setEntries(snapshot.state.entries);
          setSource(snapshot.state.source);
          setAnalysis(result.ok ? result.value : null);
          setError(result.ok ? null : localizeError(result.error, locale));
        },
      }),
    [analysis, locale, registerRestore, source],
  );

  function updateEntry(index: number, patch: Partial<GeneratorEntry>) {
    setEntries((current) =>
      current.map((entry, itemIndex) =>
        itemIndex === index ? { ...entry, ...patch } : entry,
      ),
    );
  }

  function switchKind(nextKind: SitemapDocumentKind) {
    setKind(nextKind);
    clearResult();
  }

  function analyzeSource(nextSource = source, record = true) {
    const startedAt = Date.now();
    const result = analyzeSitemap(nextSource);
    if (!result.ok) {
      setAnalysis(null);
      setError(localizeError(result.error, locale));
      return;
    }
    setAnalysis(result.value);
    setError(null);
    if (!record) return;
    const state: SitemapWorkbenchState = { kind, entries, source: nextSource };
    void recordSuccess({
      action: "analyze",
      startedAt,
      input: { characters: [...nextSource].length },
      output: {
        kind: result.value.kind,
        entries: result.value.counts.entries,
        errors: result.value.summary.errors,
        warnings: result.value.summary.warnings,
      },
      detail: `${result.value.kind} · ${result.value.counts.entries} entries · ${result.value.summary.errors} errors · ${result.value.summary.warnings} warnings`,
      snapshot: {
        version: 1,
        kind: "sitemap-workbench",
        state,
      },
    });
  }

  function generateSource() {
    const result = generateSitemap(
      kind === "urlset"
        ? { version: 1, kind, entries }
        : {
            version: 1,
            kind,
            entries: entries.map(({ loc, lastmod }) => ({ loc, lastmod })),
          },
    );
    if (!result.ok) {
      setAnalysis(null);
      setError(localizeError(result.error, locale));
      return;
    }
    setSource(result.value.source);
    analyzeSource(result.value.source, false);
  }

  function loadSample() {
    const sample = sampleState(kind);
    setEntries(sample.entries);
    setSource(sample.source);
    const result = analyzeSitemap(sample.source);
    setAnalysis(result.ok ? result.value : null);
    setError(null);
  }

  function clear() {
    setEntries(initialEntries());
    setSource("");
    clearResult();
  }

  async function copyOutput() {
    if (!analysis) return;
    try {
      await copyText(analysis.formatted, locale);
    } catch {
      toast.error(copy.copyFailed);
    }
  }

  function downloadOutput() {
    if (!analysis) return;
    downloadText(
      analysis.formatted,
      analysis.kind === "index" ? "sitemap-index.xml" : "sitemap.xml",
      "application/xml;charset=utf-8",
    );
    toast.success(copy.downloaded);
  }

  return (
    <div className="flex min-h-[48rem] flex-col overflow-hidden rounded-lg border">
      <div className="bg-muted/30 flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
        <div className="flex items-center gap-2 text-xs">
          <ShieldCheck className="size-4" />
          <span>{copy.privacy}</span>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={loadSample}
          >
            <SearchCheck />
            {copy.sample}
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={clear}>
            <Eraser />
            {copy.clear}
          </Button>
          <Button type="button" size="sm" onClick={generateSource}>
            {copy.generate}
          </Button>
          <Button type="button" size="sm" onClick={() => analyzeSource()}>
            <SearchCheck />
            {copy.analyze}
          </Button>
        </div>
      </div>

      <div className="grid flex-1 xl:grid-cols-[minmax(20rem,0.85fr)_minmax(0,1.5fr)]">
        <section className="space-y-4 border-b p-3 xl:border-r xl:border-b-0">
          <h2 className="text-sm font-semibold">{copy.generator}</h2>
          <div
            className="grid grid-cols-2 gap-2"
            role="group"
            aria-label={copy.type}
          >
            <Button
              type="button"
              size="sm"
              variant={kind === "urlset" ? "default" : "outline"}
              aria-pressed={kind === "urlset"}
              onClick={() => switchKind("urlset")}
            >
              {copy.urlset}
            </Button>
            <Button
              type="button"
              size="sm"
              variant={kind === "index" ? "default" : "outline"}
              aria-pressed={kind === "index"}
              onClick={() => switchKind("index")}
            >
              {copy.index}
            </Button>
          </div>

          {entries.map((entry, index) => (
            <div key={index} className="space-y-3 rounded-md border p-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold">
                  {copy.entry} {index + 1}
                </h3>
                {entries.length > 1 && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    aria-label={`${copy.removeEntry} ${index + 1}`}
                    onClick={() =>
                      setEntries((current) =>
                        current.filter((_, itemIndex) => itemIndex !== index),
                      )
                    }
                  >
                    <Trash2 />
                  </Button>
                )}
              </div>
              <label className="flex flex-col gap-2 text-xs">
                {copy.location}
                <Input
                  aria-label={`${copy.location} ${index + 1}`}
                  value={entry.loc}
                  placeholder={
                    kind === "urlset"
                      ? "https://example.com/page/"
                      : "https://example.com/sitemap-pages.xml"
                  }
                  onChange={(event) =>
                    updateEntry(index, { loc: event.target.value })
                  }
                />
              </label>
              <label className="flex flex-col gap-2 text-xs">
                {copy.lastmod} ({copy.optional})
                <Input
                  aria-label={`${copy.lastmod} ${index + 1}`}
                  value={entry.lastmod ?? ""}
                  placeholder="2026-07-29"
                  onChange={(event) =>
                    updateEntry(index, { lastmod: event.target.value })
                  }
                />
              </label>
              {kind === "urlset" && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="flex flex-col gap-2 text-xs">
                    {copy.changefreq} ({copy.optional})
                    <Select
                      value={entry.changefreq ?? "none"}
                      onValueChange={(value) =>
                        updateEntry(index, {
                          changefreq:
                            value === "none"
                              ? undefined
                              : (value as SitemapChangeFrequency),
                        })
                      }
                    >
                      <SelectTrigger
                        aria-label={`${copy.changefreq} ${index + 1}`}
                        controlSize="sm"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">—</SelectItem>
                        {changeFrequencies.map((frequency) => (
                          <SelectItem key={frequency} value={frequency}>
                            {frequency}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </label>
                  <label className="flex flex-col gap-2 text-xs">
                    {copy.priority} ({copy.optional})
                    <Input
                      aria-label={`${copy.priority} ${index + 1}`}
                      inputMode="decimal"
                      value={entry.priority ?? ""}
                      placeholder="0.8"
                      onChange={(event) =>
                        updateEntry(index, { priority: event.target.value })
                      }
                    />
                  </label>
                </div>
              )}
            </div>
          ))}
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() =>
              setEntries((current) => [...current, ...initialEntries()])
            }
          >
            <Plus />
            {copy.addEntry}
          </Button>
        </section>

        <section className="grid min-h-[48rem] lg:grid-rows-2">
          <div className="flex min-h-80 flex-col border-b">
            <div className="flex items-center justify-between gap-2 border-b px-3 py-2">
              <h2 id="sitemap-source-label" className="text-xs font-semibold">
                {copy.source}
              </h2>
              <span className="text-muted-foreground text-xs">
                {source.length.toLocaleString()} chars
              </span>
            </div>
            <WorkspaceCodeEditor
              value={source}
              language={getCodeLanguage("xml")}
              languageName="XML"
              ariaLabelledBy="sitemap-source-label"
              placeholder={`<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">…</urlset>`}
              onChange={(value) => {
                setSource(value);
                clearResult();
              }}
              historyControls={getEditorHistoryControls(locale)}
              className="min-h-72 flex-1"
            />
          </div>

          <div className="flex min-h-80 flex-col p-3">
            {error ? (
              <p
                role="alert"
                className="border-destructive/40 bg-destructive/5 text-destructive rounded-md border p-3 text-xs"
              >
                {error}
              </p>
            ) : analysis ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-xs font-semibold">{copy.output}</h2>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => void copyOutput()}
                    >
                      <Clipboard />
                      {copy.copy}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={downloadOutput}
                    >
                      <Download />
                      {copy.download}
                    </Button>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {[
                    [
                      copy.type,
                      analysis.kind === "urlset" ? copy.urlset : copy.index,
                    ],
                    [copy.entries, analysis.counts.entries],
                    [copy.extensions, analysis.counts.extensions],
                  ].map(([label, value]) => (
                    <div
                      key={String(label)}
                      className="bg-muted/30 rounded-md border p-2"
                    >
                      <p className="text-muted-foreground text-xs">{label}</p>
                      <p className="text-sm font-semibold">{value}</p>
                    </div>
                  ))}
                </div>

                <section className="rounded-md border p-3">
                  <h3 className="flex items-center gap-2 text-xs font-semibold">
                    {analysis.diagnostics.length ? (
                      <TriangleAlert className="size-4" />
                    ) : (
                      <ShieldCheck className="size-4" />
                    )}
                    {copy.diagnostics}
                  </h3>
                  {analysis.diagnostics.length ? (
                    <ul className="mt-2 space-y-2">
                      {analysis.diagnostics.map((diagnostic, index) => (
                        <li
                          key={`${diagnostic.code}-${diagnostic.path}-${index}`}
                          className="text-xs"
                        >
                          <span className="font-mono font-semibold">
                            {diagnostic.code}
                          </span>{" "}
                          <span className="text-muted-foreground">
                            {diagnostic.path}
                          </span>
                          <p>{diagnosticText(diagnostic, locale)}</p>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-muted-foreground mt-2 text-xs">
                      {copy.noDiagnostics}
                    </p>
                  )}
                </section>

                <section className="rounded-md border p-3">
                  <h3 className="text-xs font-semibold">{copy.preview}</h3>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    {analysis.entries.slice(0, 20).map((entry, index) => (
                      <article
                        key={`${entry.loc}-${index}`}
                        className="bg-muted/30 min-w-0 rounded-md border p-3"
                      >
                        <p className="truncate text-sm font-medium">
                          {copy.entry} {index + 1}
                        </p>
                        <p className="mt-1 text-xs break-all">{entry.loc}</p>
                        {entry.lastmod && (
                          <p className="text-muted-foreground mt-2 text-xs">
                            {copy.lastmod}: {entry.lastmod}
                          </p>
                        )}
                      </article>
                    ))}
                  </div>
                </section>

                <pre className="bg-muted/30 max-h-72 overflow-auto rounded-md border p-3 text-xs whitespace-pre-wrap">
                  <code>{analysis.formatted}</code>
                </pre>
              </div>
            ) : (
              <p className="text-muted-foreground m-auto max-w-md text-center text-sm">
                <CodeXml className="mx-auto mb-2 size-5" />
                {copy.empty}
              </p>
            )}
            <p className="text-muted-foreground mt-auto pt-4 text-xs">
              {copy.boundary}
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
