"use client";

import {
  Clipboard,
  Download,
  Eraser,
  FileUp,
  LoaderCircle,
  Play,
  Square,
} from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { useToolExecutionHistory } from "@/components/layout/tool-history-provider";
import { useToolPresetAdapter } from "@/components/layout/tool-workspace-provider";
import { Button } from "@/components/ui/button";
import { WorkspaceCodeEditor as CodeEditor } from "@/features/tools/workspace-fields";
import type { Locale } from "@/lib/i18n/config";
import type {
  MarkdownRequest,
  MarkdownResponse,
} from "@/lib/tools/markdown/types";
import type { ToolExecutor, ToolWarning } from "@/lib/tools/types";
import {
  getStrictTextFileAccept,
  readStrictTextFile,
  type StrictTextFilePolicy,
} from "@/lib/tools/text/file-import";

import { getCodeLanguage } from "../data-format/editor-language";
import {
  strictTextFileErrorMessage,
  TextFileOverwriteDialog,
} from "../text/strict-text-file-import";
import { copyText, downloadText } from "../text/text-tool-shared";
import { markdownWorkerExecutor } from "./worker-executor";

type MainTab = "preview" | "convert";
type PreviewView = "rendered" | "outline";
type ConversionDirection = "markdown-to-html" | "html-to-markdown";

const markdownExample = `# Private Markdown workspace

Write **GitHub Flavored Markdown** and preview it locally.

## Features

- [x] Tables and task lists
- [x] Stable table of contents
- [x] Safe, offline rendering

| Format | Direction |
| --- | --- |
| Markdown | HTML |
| HTML | Markdown |

> Remote images are replaced with private preview placeholders.

![Remote example](https://example.com/private.png)

## Code

\`\`\`ts
const privateByDefault = true;
\`\`\`
`;

const htmlExample = `<article>
  <h1>Local conversion</h1>
  <p>Convert <strong>semantic HTML</strong> to Markdown.</p>
  <ul><li>Private</li><li>Offline</li></ul>
</article>`;

const markdownFilePolicy = {
  extensions: [".md", ".markdown", ".txt"],
  mimeTypes: ["text/markdown", "text/x-markdown", "text/plain"],
} as const satisfies StrictTextFilePolicy;
const htmlFilePolicy = {
  extensions: [".html", ".htm", ".txt"],
  mimeTypes: ["text/html", "text/plain"],
} as const satisfies StrictTextFilePolicy;

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    preview: zh ? "预览" : "Preview",
    convert: zh ? "转换" : "Convert",
    rendered: zh ? "渲染结果" : "Rendered",
    outline: zh ? "目录" : "Outline",
    markdown: "Markdown",
    html: "HTML",
    markdownToHtml: "Markdown → HTML",
    htmlToMarkdown: "HTML → Markdown",
    example: zh ? "示例" : "Example",
    upload: zh ? "上传" : "Upload",
    clear: zh ? "清空" : "Clear",
    copy: zh ? "复制" : "Copy",
    download: zh ? "下载" : "Download",
    editHistory: zh ? "编辑历史" : "Edit history",
    undo: zh ? "撤销" : "Undo",
    redo: zh ? "重做" : "Redo",
    run: zh ? "转换为 Markdown" : "Convert to Markdown",
    cancel: zh ? "取消" : "Cancel",
    updating: zh ? "正在更新安全预览…" : "Updating safe preview…",
    emptyPreview: zh
      ? "输入 Markdown 后将在这里显示安全预览。"
      : "Enter Markdown to see a safe preview.",
    emptyOutline: zh ? "文档中还没有标题。" : "No headings in this document.",
    emptyHtml: zh
      ? "生成的 HTML 源码将在这里显示。"
      : "Generated HTML source appears here.",
    emptyMarkdown: zh
      ? "转换后的 Markdown 将在这里显示。"
      : "Converted Markdown appears here.",
    fileError: zh ? "无法读取该文本文件。" : "Could not read the text file.",
    conversionError: zh
      ? "转换文档时发生错误。"
      : "Could not convert the document.",
    blockedHtml: zh
      ? "原始 HTML 已从渲染结果中移除。"
      : "Raw HTML was removed from the rendered output.",
    blockedMedia: zh
      ? "图片在私密预览中显示为占位符，不会自动联网加载。"
      : "Images are placeholders in the private preview and are not fetched.",
    blockedElements: zh
      ? "不安全或不支持的 HTML 元素已移除。"
      : "Unsafe or unsupported HTML elements were removed.",
  };
}

function warningText(warning: ToolWarning, locale: Locale) {
  const copy = copyFor(locale);
  if (warning.code === "RAW_HTML_REMOVED") return copy.blockedHtml;
  if (warning.code === "REMOTE_MEDIA_BLOCKED") return copy.blockedMedia;
  if (warning.code === "UNSUPPORTED_HTML_REMOVED") return copy.blockedElements;
  return warning.message;
}

function fileStem(name: string) {
  const stem = name.replace(/\.[^.]+$/, "").trim();
  return stem || "document";
}

function isMainTab(value: unknown): value is MainTab {
  return value === "preview" || value === "convert";
}

function isPreviewView(value: unknown): value is PreviewView {
  return value === "rendered" || value === "outline";
}

function isDirection(value: unknown): value is ConversionDirection {
  return value === "markdown-to-html" || value === "html-to-markdown";
}

export function MarkdownWorkbench({
  locale,
  executor = markdownWorkerExecutor,
}: {
  locale: Locale;
  executor?: ToolExecutor<MarkdownRequest, MarkdownResponse>;
}) {
  const copy = copyFor(locale);
  const [mainTab, setMainTab] = React.useState<MainTab>("preview");
  const [previewView, setPreviewView] = React.useState<PreviewView>("rendered");
  const [direction, setDirection] =
    React.useState<ConversionDirection>("markdown-to-html");
  const [markdownSource, setMarkdownSource] = React.useState(markdownExample);
  const [htmlSource, setHtmlSource] = React.useState(htmlExample);
  const [convertedMarkdown, setConvertedMarkdown] = React.useState("");
  const [renderResult, setRenderResult] = React.useState<
    Extract<MarkdownResponse, { operation: "render" }> | undefined
  >();
  const [conversionWarnings, setConversionWarnings] = React.useState<
    ToolWarning[]
  >([]);
  const [renderError, setRenderError] = React.useState<string>();
  const [conversionError, setConversionError] = React.useState<string>();
  const [markdownFileError, setMarkdownFileError] = React.useState<string>();
  const [htmlFileError, setHtmlFileError] = React.useState<string>();
  const [markdownWasImported, setMarkdownWasImported] = React.useState(false);
  const [htmlWasImported, setHtmlWasImported] = React.useState(false);
  const [pendingImport, setPendingImport] = React.useState<{
    target: "markdown" | "html";
    text: string;
    fileName: string;
  } | null>(null);
  const [rendering, setRendering] = React.useState(false);
  const [converting, setConverting] = React.useState(false);
  const [markdownFileName, setMarkdownFileName] = React.useState("example.md");
  const [htmlFileName, setHtmlFileName] = React.useState("example.html");
  const markdownFileRef = React.useRef<HTMLInputElement>(null);
  const htmlFileRef = React.useRef<HTMLInputElement>(null);
  const conversionController = React.useRef<AbortController | undefined>(
    undefined,
  );
  const { recordSuccess, registerRestore } = useToolExecutionHistory();

  useToolPresetAdapter({
    kind: "markdown-workbench",
    version: 1,
    capture: () => ({ mainTab, previewView, direction }),
    apply: (value) => {
      if (!value || typeof value !== "object") return false;
      const next = value as Record<string, unknown>;
      if (
        !isMainTab(next.mainTab) ||
        !isPreviewView(next.previewView) ||
        !isDirection(next.direction)
      )
        return false;
      setMainTab(next.mainTab);
      setPreviewView(next.previewView);
      setDirection(next.direction);
      return true;
    },
  });

  React.useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setRendering(true);
      void executor
        .execute(
          { operation: "render", source: markdownSource, locale },
          { signal: controller.signal },
        )
        .then((result) => {
          if (controller.signal.aborted) return;
          setRendering(false);
          if (!result.ok) {
            setRenderResult(undefined);
            setRenderError(result.error.message);
            return;
          }
          if (result.value.operation === "render") {
            setRenderResult(result.value);
            setRenderError(undefined);
          }
        });
    }, 200);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [executor, locale, markdownSource]);

  React.useEffect(
    () =>
      registerRestore({
        kind: "markdown-workbench",
        hasContent: () =>
          Boolean(markdownSource || htmlSource || convertedMarkdown),
        restore: (snapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "markdown-workbench" ||
            !snapshot.state ||
            typeof snapshot.state !== "object"
          )
            return;
          const state = snapshot.state as Record<string, unknown>;
          if (isMainTab(state.mainTab)) setMainTab(state.mainTab);
          if (isPreviewView(state.previewView))
            setPreviewView(state.previewView);
          if (isDirection(state.direction)) setDirection(state.direction);
          if (typeof state.markdownSource === "string")
            setMarkdownSource(state.markdownSource);
          if (typeof state.htmlSource === "string")
            setHtmlSource(state.htmlSource);
          setMarkdownWasImported(false);
          setHtmlWasImported(false);
          if (typeof state.convertedMarkdown === "string")
            setConvertedMarkdown(state.convertedMarkdown);
          if (typeof state.markdownFileName === "string")
            setMarkdownFileName(state.markdownFileName);
          if (typeof state.htmlFileName === "string")
            setHtmlFileName(state.htmlFileName);
        },
      }),
    [convertedMarkdown, htmlSource, markdownSource, registerRestore],
  );

  React.useEffect(() => () => conversionController.current?.abort(), []);

  function snapshot() {
    return {
      version: 1,
      kind: "markdown-workbench",
      state: {
        mainTab,
        previewView,
        direction,
        markdownSource,
        htmlSource,
        convertedMarkdown,
        markdownFileName,
        htmlFileName,
      },
    } as const;
  }

  async function recordExport(format: string, length: number) {
    if (markdownWasImported || htmlWasImported) return;
    const startedAt = Date.now();
    await recordSuccess({
      action: "export",
      startedAt,
      input: { format },
      output: { length },
      detail: `${format} · ${length.toLocaleString()} chars`,
      snapshot: snapshot(),
    });
  }

  async function copyExport(value: string, format: string) {
    try {
      await copyText(value, locale);
      await recordExport(format, value.length);
    } catch {
      toast.error(locale === "zh" ? "复制失败" : "Copy failed");
    }
  }

  function downloadExport(
    value: string,
    name: string,
    format: string,
    mime = "text/plain;charset=utf-8",
  ) {
    downloadText(value, name, mime);
    void recordExport(format, value.length);
  }

  async function uploadMarkdown(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (files.length === 0) return;
    const result = await readStrictTextFile(files, markdownFilePolicy);
    if (!result.ok) {
      setMarkdownFileError(strictTextFileErrorMessage(result.error, locale));
      return;
    }
    setMarkdownFileError(undefined);
    const next = {
      target: "markdown" as const,
      text: result.text,
      fileName: files[0].name,
    };
    if (markdownSource.length > 0) setPendingImport(next);
    else applyImport(next);
  }

  async function uploadHtml(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (files.length === 0) return;
    const result = await readStrictTextFile(files, htmlFilePolicy);
    if (!result.ok) {
      setHtmlFileError(strictTextFileErrorMessage(result.error, locale));
      return;
    }
    setHtmlFileError(undefined);
    const next = {
      target: "html" as const,
      text: result.text,
      fileName: files[0].name,
    };
    if (htmlSource.length > 0) setPendingImport(next);
    else applyImport(next);
  }

  function applyImport(next: NonNullable<typeof pendingImport>) {
    if (next.target === "markdown") {
      setMarkdownSource(next.text);
      setMarkdownFileName(next.fileName);
      setMarkdownWasImported(true);
      setRenderError(undefined);
    } else {
      setHtmlSource(next.text);
      setHtmlFileName(next.fileName);
      setHtmlWasImported(true);
      setConvertedMarkdown("");
      setConversionWarnings([]);
      setConversionError(undefined);
    }
  }

  async function convertHtml() {
    conversionController.current?.abort();
    const controller = new AbortController();
    conversionController.current = controller;
    const startedAt = Date.now();
    setConverting(true);
    setConversionError(undefined);
    setConversionWarnings([]);
    const result = await executor.execute(
      { operation: "html-to-markdown", source: htmlSource, locale },
      { signal: controller.signal },
    );
    if (controller.signal.aborted) return;
    setConverting(false);
    if (!result.ok) {
      setConvertedMarkdown("");
      setConversionError(result.error.message || copy.conversionError);
      return;
    }
    if (result.value.operation !== "html-to-markdown") return;
    setConvertedMarkdown(result.value.markdown);
    setConversionWarnings(result.value.warnings);
    if (markdownWasImported || htmlWasImported) return;
    await recordSuccess({
      action: "convert",
      startedAt,
      input: { html: htmlSource },
      output: { markdown: result.value.markdown },
      detail: `HTML → Markdown · ${htmlSource.length.toLocaleString()} chars`,
      snapshot: {
        ...snapshot(),
        state: {
          ...snapshot().state,
          mainTab: "convert",
          direction: "html-to-markdown",
          convertedMarkdown: result.value.markdown,
        },
      },
    });
  }

  function openHeading(id: string) {
    setPreviewView("rendered");
    window.requestAnimationFrame(() => {
      document.getElementById(id)?.scrollIntoView({ block: "start" });
    });
  }

  const allWarnings =
    mainTab === "preview" || direction === "markdown-to-html"
      ? (renderResult?.warnings ?? [])
      : conversionWarnings;
  const activeError =
    mainTab === "preview" || direction === "markdown-to-html"
      ? renderError
      : conversionError;
  const stem = fileStem(markdownFileName);

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-card flex flex-wrap items-center gap-1 border-b p-2">
        <div className="flex items-center gap-1" role="tablist">
          <Button
            size="sm"
            variant={mainTab === "preview" ? "secondary" : "ghost"}
            role="tab"
            aria-selected={mainTab === "preview"}
            onClick={() => setMainTab("preview")}
          >
            {copy.preview}
          </Button>
          <Button
            size="sm"
            variant={mainTab === "convert" ? "secondary" : "ghost"}
            role="tab"
            aria-selected={mainTab === "convert"}
            onClick={() => setMainTab("convert")}
          >
            {copy.convert}
          </Button>
        </div>
        {rendering && mainTab === "preview" ? (
          <span
            className="text-muted-foreground ml-auto flex items-center gap-1 text-xs"
            role="status"
          >
            <LoaderCircle className="size-3.5 animate-spin" />
            {copy.updating}
          </span>
        ) : null}
      </div>

      {allWarnings.length > 0 ? (
        <div
          className="border-b bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:bg-amber-950/35 dark:text-amber-200"
          role="status"
        >
          {allWarnings.map((warning) => (
            <p key={warning.code}>{warningText(warning, locale)}</p>
          ))}
        </div>
      ) : null}
      {activeError ? (
        <p
          className="border-b px-3 py-2 text-xs text-red-600 dark:text-red-400"
          role="alert"
        >
          {activeError}
        </p>
      ) : null}

      {mainTab === "preview" ? (
        <div className="grid flex-1 lg:grid-cols-2 lg:divide-x">
          <section className="flex min-h-[420px] min-w-0 flex-col">
            <div className="bg-muted/35 flex min-h-10 flex-wrap items-center gap-1 border-b px-2 py-1">
              <span
                id="markdown-source-label"
                className="mr-auto text-xs font-semibold"
              >
                {copy.markdown} · {markdownFileName}
              </span>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setMarkdownSource(markdownExample);
                  setMarkdownWasImported(false);
                  setMarkdownFileError(undefined);
                }}
              >
                {copy.example}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => markdownFileRef.current?.click()}
              >
                <FileUp />
                {copy.upload}
              </Button>
              <input
                ref={markdownFileRef}
                type="file"
                className="sr-only"
                accept={getStrictTextFileAccept(markdownFilePolicy)}
                aria-label={
                  locale === "zh"
                    ? "上传 Markdown 文件"
                    : "Upload Markdown file"
                }
                onChange={(event) => void uploadMarkdown(event)}
              />
              <Button
                size="sm"
                variant="ghost"
                disabled={!markdownSource}
                onClick={() => {
                  setMarkdownSource("");
                  setMarkdownWasImported(false);
                  setMarkdownFileError(undefined);
                }}
              >
                <Eraser />
                {copy.clear}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                disabled={!markdownSource}
                onClick={() => void copyExport(markdownSource, "Markdown")}
                aria-label={`${copy.copy} Markdown`}
              >
                <Clipboard />
              </Button>
              <Button
                size="sm"
                variant="ghost"
                disabled={!markdownSource}
                onClick={() =>
                  downloadExport(markdownSource, markdownFileName, "Markdown")
                }
                aria-label={`${copy.download} Markdown`}
              >
                <Download />
              </Button>
            </div>
            {markdownFileError ? (
              <p
                role="alert"
                className="border-b px-3 py-2 text-xs text-red-600 dark:text-red-400"
              >
                {markdownFileError}
              </p>
            ) : null}
            <CodeEditor
              value={markdownSource}
              onChange={(value) => {
                setMarkdownSource(value);
                setMarkdownWasImported(false);
                setMarkdownFileError(undefined);
              }}
              workspacePersistenceDisabled={markdownWasImported}
              language={getCodeLanguage("markdown")}
              languageName="markdown"
              ariaLabelledBy="markdown-source-label"
              historyControls={{
                label: copy.editHistory,
                undo: copy.undo,
                redo: copy.redo,
              }}
              className="min-h-[380px] flex-1"
            />
          </section>

          <section className="flex min-h-[420px] min-w-0 flex-col border-t lg:border-t-0">
            <div className="bg-muted/35 flex min-h-10 flex-wrap items-center gap-1 border-b px-2 py-1">
              <div className="flex items-center gap-1" role="tablist">
                <Button
                  size="sm"
                  variant={previewView === "rendered" ? "secondary" : "ghost"}
                  role="tab"
                  aria-selected={previewView === "rendered"}
                  onClick={() => setPreviewView("rendered")}
                >
                  {copy.rendered}
                </Button>
                <Button
                  size="sm"
                  variant={previewView === "outline" ? "secondary" : "ghost"}
                  role="tab"
                  aria-selected={previewView === "outline"}
                  onClick={() => setPreviewView("outline")}
                >
                  {copy.outline}
                </Button>
              </div>
              {previewView === "outline" ? (
                <div className="ml-auto flex items-center gap-1">
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={!renderResult?.tocMarkdown}
                    onClick={() =>
                      void copyExport(
                        renderResult?.tocMarkdown ?? "",
                        "Markdown TOC",
                      )
                    }
                    aria-label={`${copy.copy} ${copy.outline}`}
                  >
                    <Clipboard />
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={!renderResult?.tocMarkdown}
                    onClick={() =>
                      downloadExport(
                        renderResult?.tocMarkdown ?? "",
                        `${stem}-toc.md`,
                        "Markdown TOC",
                      )
                    }
                    aria-label={`${copy.download} ${copy.outline}`}
                  >
                    <Download />
                  </Button>
                </div>
              ) : null}
            </div>
            <div
              className={
                previewView === "rendered"
                  ? "block flex-1 overflow-auto p-5"
                  : "hidden"
              }
              role="region"
              aria-label={copy.rendered}
            >
              {renderResult?.previewHtml ? (
                <article
                  className="markdown-preview mx-auto max-w-3xl"
                  dangerouslySetInnerHTML={{ __html: renderResult.previewHtml }}
                />
              ) : (
                <p className="text-muted-foreground text-xs">
                  {copy.emptyPreview}
                </p>
              )}
            </div>
            <div
              className={
                previewView === "outline"
                  ? "block flex-1 overflow-auto p-5"
                  : "hidden"
              }
              role="region"
              aria-label={copy.outline}
            >
              {renderResult?.headings.length ? (
                <nav aria-label={copy.outline}>
                  <ol className="space-y-1">
                    {renderResult.headings.map((heading) => (
                      <li
                        key={heading.id}
                        style={{
                          paddingInlineStart: `${(heading.depth - 1) * 12}px`,
                        }}
                      >
                        <button
                          className="text-primary hover:underline"
                          onClick={() => openHeading(heading.id)}
                        >
                          {heading.text}
                        </button>
                      </li>
                    ))}
                  </ol>
                </nav>
              ) : (
                <p className="text-muted-foreground text-xs">
                  {copy.emptyOutline}
                </p>
              )}
            </div>
          </section>
        </div>
      ) : (
        <div className="flex flex-1 flex-col">
          <div
            className="bg-muted/20 flex flex-wrap items-center gap-1 border-b p-2"
            role="tablist"
          >
            <Button
              size="sm"
              variant={direction === "markdown-to-html" ? "secondary" : "ghost"}
              role="tab"
              aria-selected={direction === "markdown-to-html"}
              onClick={() => setDirection("markdown-to-html")}
            >
              {copy.markdownToHtml}
            </Button>
            <Button
              size="sm"
              variant={direction === "html-to-markdown" ? "secondary" : "ghost"}
              role="tab"
              aria-selected={direction === "html-to-markdown"}
              onClick={() => setDirection("html-to-markdown")}
            >
              {copy.htmlToMarkdown}
            </Button>
          </div>

          {direction === "markdown-to-html" ? (
            <section className="flex min-h-[500px] flex-1 flex-col">
              <div className="bg-muted/35 flex min-h-10 items-center border-b px-3">
                <span
                  id="generated-html-label"
                  className="mr-auto text-xs font-semibold"
                >
                  {copy.html} · {stem}.html
                </span>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={!renderResult?.html}
                  onClick={() =>
                    void copyExport(renderResult?.html ?? "", "HTML")
                  }
                >
                  <Clipboard />
                  {copy.copy}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={!renderResult?.html}
                  onClick={() =>
                    downloadExport(
                      renderResult?.html ?? "",
                      `${stem}.html`,
                      "HTML",
                      "text/html;charset=utf-8",
                    )
                  }
                >
                  <Download />
                  {copy.download}
                </Button>
              </div>
              <CodeEditor
                value={renderResult?.html ?? ""}
                readOnly
                language={getCodeLanguage("html")}
                languageName="html"
                ariaLabelledBy="generated-html-label"
                placeholder={copy.emptyHtml}
                className="min-h-[460px] flex-1"
              />
            </section>
          ) : (
            <div className="grid flex-1 lg:grid-cols-2 lg:divide-x">
              <section className="flex min-h-[420px] min-w-0 flex-col">
                <div className="bg-muted/35 flex min-h-10 flex-wrap items-center gap-1 border-b px-2 py-1">
                  <span
                    id="html-source-label"
                    className="mr-auto text-xs font-semibold"
                  >
                    {copy.html} · {htmlFileName}
                  </span>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setHtmlSource(htmlExample);
                      setHtmlWasImported(false);
                      setHtmlFileError(undefined);
                    }}
                  >
                    {copy.example}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => htmlFileRef.current?.click()}
                  >
                    <FileUp />
                    {copy.upload}
                  </Button>
                  <input
                    ref={htmlFileRef}
                    type="file"
                    className="sr-only"
                    accept={getStrictTextFileAccept(htmlFilePolicy)}
                    aria-label={
                      locale === "zh" ? "上传 HTML 文件" : "Upload HTML file"
                    }
                    onChange={(event) => void uploadHtml(event)}
                  />
                  <Button
                    size="sm"
                    disabled={converting || !htmlSource.trim()}
                    onClick={() => void convertHtml()}
                  >
                    <Play />
                    {copy.run}
                  </Button>
                  {converting ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        conversionController.current?.abort();
                        setConverting(false);
                      }}
                    >
                      <Square />
                      {copy.cancel}
                    </Button>
                  ) : null}
                </div>
                {htmlFileError ? (
                  <p
                    role="alert"
                    className="border-b px-3 py-2 text-xs text-red-600 dark:text-red-400"
                  >
                    {htmlFileError}
                  </p>
                ) : null}
                <CodeEditor
                  value={htmlSource}
                  onChange={(value) => {
                    setHtmlSource(value);
                    setHtmlWasImported(false);
                    setHtmlFileError(undefined);
                    setConvertedMarkdown("");
                    setConversionWarnings([]);
                    setConversionError(undefined);
                  }}
                  workspacePersistenceDisabled={htmlWasImported}
                  language={getCodeLanguage("html")}
                  languageName="html"
                  ariaLabelledBy="html-source-label"
                  historyControls={{
                    label: copy.editHistory,
                    undo: copy.undo,
                    redo: copy.redo,
                  }}
                  className="min-h-[380px] flex-1"
                />
              </section>
              <section className="flex min-h-[420px] min-w-0 flex-col border-t lg:border-t-0">
                <div className="bg-muted/35 flex min-h-10 items-center border-b px-3">
                  <span
                    id="converted-markdown-label"
                    className="mr-auto text-xs font-semibold"
                  >
                    {copy.markdown}
                  </span>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={!convertedMarkdown}
                    onClick={() =>
                      void copyExport(convertedMarkdown, "Markdown")
                    }
                  >
                    <Clipboard />
                    {copy.copy}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={!convertedMarkdown}
                    onClick={() =>
                      downloadExport(
                        convertedMarkdown,
                        `${fileStem(htmlFileName)}.md`,
                        "Markdown",
                      )
                    }
                  >
                    <Download />
                    {copy.download}
                  </Button>
                </div>
                <CodeEditor
                  value={convertedMarkdown}
                  onChange={setConvertedMarkdown}
                  language={getCodeLanguage("markdown")}
                  languageName="markdown"
                  ariaLabelledBy="converted-markdown-label"
                  placeholder={copy.emptyMarkdown}
                  historyControls={{
                    label: copy.editHistory,
                    undo: copy.undo,
                    redo: copy.redo,
                  }}
                  className="min-h-[380px] flex-1"
                />
              </section>
            </div>
          )}
        </div>
      )}
      <TextFileOverwriteDialog
        locale={locale}
        open={pendingImport !== null}
        targetLabel={
          pendingImport?.target === "html"
            ? locale === "zh"
              ? "HTML 输入"
              : "HTML input"
            : locale === "zh"
              ? "Markdown 输入"
              : "Markdown input"
        }
        onCancel={() => setPendingImport(null)}
        onReplace={() => {
          if (pendingImport) applyImport(pendingImport);
          setPendingImport(null);
        }}
      />
    </div>
  );
}
