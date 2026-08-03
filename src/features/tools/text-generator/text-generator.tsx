"use client";

import { Clipboard, Download, FileUp, Play, Square } from "lucide-react";
import * as React from "react";
import { useToolExecutionHistory } from "@/components/layout/tool-history-provider";
import { useToolPresetAdapter } from "@/components/layout/tool-workspace-provider";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { compactCheckboxLabelClasses } from "@/components/ui/control-size";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  WorkspaceCodeEditor as CodeEditor,
  WorkspaceTextarea as Textarea,
} from "@/features/tools/workspace-fields";
import type { Locale } from "@/lib/i18n/config";
import type {
  TextGeneratorKind,
  TextGeneratorRequest,
  TextGeneratorResponse,
} from "@/lib/tools/text-generator/types";
import type { ToolExecutor } from "@/lib/tools/types";
import type { StrictTextFilePolicy } from "@/lib/tools/text/file-import";
import {
  TextFileOverwriteDialog,
  useStrictTextFileImport,
} from "../text/strict-text-file-import";
import { getCodeLanguage } from "../data-format/editor-language";
import { getEditorHistoryControls } from "../editor-history";
import { copyText, downloadText } from "../text/text-tool-shared";
import { textGeneratorWorkerExecutor } from "./worker-executor";

const kinds: TextGeneratorKind[] = ["slug", "lorem", "ascii-art", "snippet"];
const generatorSourceFilePolicy = {
  extensions: [
    ".txt",
    ".md",
    ".markdown",
    ".log",
    ".csv",
    ".tsv",
    ".html",
    ".htm",
    ".css",
    ".js",
    ".jsx",
    ".mjs",
    ".cjs",
    ".ts",
    ".tsx",
    ".json",
    ".xml",
    ".yaml",
    ".yml",
    ".toml",
    ".ini",
    ".properties",
    ".sql",
    ".py",
    ".rb",
    ".go",
    ".rs",
    ".java",
    ".kt",
    ".swift",
    ".sh",
    ".bash",
    ".zsh",
    ".ps1",
  ],
  mimeTypes: [
    "text/plain",
    "text/markdown",
    "text/x-markdown",
    "text/csv",
    "text/tab-separated-values",
    "application/javascript",
    "application/typescript",
    "application/json",
    "application/xml",
    "application/yaml",
    "application/toml",
    "application/sql",
    "video/mp2t",
  ],
  mimePrefixes: ["text/"],
} as const satisfies StrictTextFilePolicy;

function labels(locale: Locale) {
  const zh = locale === "zh";
  return {
    slug: zh ? "Slug" : "Slug",
    lorem: "Lorem Ipsum",
    "ascii-art": "ASCII Art",
    snippet: zh ? "编辑器片段" : "Editor snippet",
  } satisfies Record<TextGeneratorKind, string>;
}

export function TextGenerator({
  locale,
  executor = textGeneratorWorkerExecutor,
}: {
  locale: Locale;
  executor?: ToolExecutor<TextGeneratorRequest, TextGeneratorResponse>;
}) {
  const zh = locale === "zh";
  const [kind, setKind] = React.useState<TextGeneratorKind>("slug");
  const [source, setSource] = React.useState("Privacy First IT Tools");
  const [sourceWasImported, setSourceWasImported] = React.useState(false);
  const [separator, setSeparator] = React.useState<"-" | "_">("-");
  const [lowercase, setLowercase] = React.useState(true);
  const [asciiOnly, setAsciiOnly] = React.useState(false);
  const [maxLength, setMaxLength] = React.useState(80);
  const [loremUnit, setLoremUnit] = React.useState<
    "words" | "sentences" | "paragraphs"
  >("paragraphs");
  const [count, setCount] = React.useState(2);
  const [seed, setSeed] = React.useState("it-tools");
  const [classicStart, setClassicStart] = React.useState(true);
  const [font, setFont] = React.useState<"Standard" | "Small" | "Slant">(
    "Standard",
  );
  const [width, setWidth] = React.useState(80);
  const [target, setTarget] = React.useState<
    "vscode" | "sublime" | "jetbrains"
  >("vscode");
  const [name, setName] = React.useState("Fetch JSON");
  const [prefix, setPrefix] = React.useState("fetch-json");
  const [description, setDescription] = React.useState("Fetch and parse JSON");
  const [scope, setScope] = React.useState("javascript,typescript");
  const [result, setResult] = React.useState<TextGeneratorResponse | null>(
    null,
  );
  const [error, setError] = React.useState<string | null>(null);
  const [running, setRunning] = React.useState(false);
  const fileRef = React.useRef<HTMLInputElement>(null);
  const controllerRef = React.useRef<AbortController | null>(null);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  const sourceLabel =
    kind === "snippet" ? (zh ? "代码" : "Code") : zh ? "输入" : "Input";
  const fileImport = useStrictTextFileImport({
    locale,
    value: source,
    targetLabel: sourceLabel,
    policy: generatorSourceFilePolicy,
    onImport: (value) => {
      setSource(value);
      setSourceWasImported(true);
      setResult(null);
    },
  });

  useToolPresetAdapter({
    kind: "text-generator",
    version: 1,
    capture: () => ({
      kind,
      separator,
      lowercase,
      asciiOnly,
      maxLength,
      loremUnit,
      count,
      classicStart,
      font,
      width,
      target,
    }),
    apply: (value) => {
      if (!value || typeof value !== "object") return false;
      const next = value as Record<string, unknown>;
      if (
        !["slug", "lorem", "ascii-art", "snippet"].includes(String(next.kind))
      )
        return false;
      setKind(next.kind as TextGeneratorKind);
      if (next.separator === "-" || next.separator === "_")
        setSeparator(next.separator);
      if (typeof next.lowercase === "boolean") setLowercase(next.lowercase);
      if (typeof next.asciiOnly === "boolean") setAsciiOnly(next.asciiOnly);
      if (typeof next.maxLength === "number") setMaxLength(next.maxLength);
      if (["words", "sentences", "paragraphs"].includes(String(next.loremUnit)))
        setLoremUnit(next.loremUnit as typeof loremUnit);
      if (typeof next.count === "number") setCount(next.count);
      if (typeof next.classicStart === "boolean")
        setClassicStart(next.classicStart);
      if (["Standard", "Small", "Slant"].includes(String(next.font)))
        setFont(next.font as typeof font);
      if (typeof next.width === "number") setWidth(next.width);
      if (["vscode", "sublime", "jetbrains"].includes(String(next.target)))
        setTarget(next.target as typeof target);
      return true;
    },
  });

  const request = React.useMemo<TextGeneratorRequest>(() => {
    if (kind === "slug")
      return { kind, text: source, separator, lowercase, asciiOnly, maxLength };
    if (kind === "lorem")
      return { kind, unit: loremUnit, count, seed, classicStart };
    if (kind === "ascii-art") return { kind, text: source, font, width };
    return { kind, target, name, prefix, description, scope, source };
  }, [
    asciiOnly,
    classicStart,
    count,
    description,
    font,
    kind,
    loremUnit,
    lowercase,
    maxLength,
    name,
    prefix,
    scope,
    seed,
    separator,
    source,
    target,
    width,
  ]);

  React.useEffect(
    () =>
      registerRestore({
        kind: "text-generator",
        hasContent: () => Boolean(source || result?.text),
        restore: (snapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "text-generator" ||
            !snapshot.state ||
            typeof snapshot.state !== "object"
          )
            return;
          const state = snapshot.state as Record<string, unknown>;
          if (kinds.includes(state.kind as TextGeneratorKind))
            setKind(state.kind as TextGeneratorKind);
          if (typeof state.source === "string") setSource(state.source);
          setSourceWasImported(false);
          if (state.result && typeof state.result === "object")
            setResult(state.result as TextGeneratorResponse);
        },
      }),
    [registerRestore, result?.text, source],
  );

  function selectKind(next: TextGeneratorKind) {
    fileImport.clearFileError();
    setKind(next);
    setSourceWasImported(false);
    setResult(null);
    setError(null);
    if (next === "ascii-art") setSource("IT TOOLS");
    if (next === "snippet")
      setSource(
        'const response = await fetch("${1:url}");\nconst data = await response.json();\n$0',
      );
    if (next === "slug") setSource("Privacy First IT Tools");
  }

  async function generate() {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setRunning(true);
    setError(null);
    const startedAt = Date.now();
    const effectiveRequest =
      request.kind === "lorem" && !request.seed
        ? { ...request, seed: crypto.randomUUID() }
        : request;
    if (effectiveRequest.kind === "lorem" && effectiveRequest.seed !== seed)
      setSeed(effectiveRequest.seed);
    const next = await executor.execute(effectiveRequest, {
      signal: controller.signal,
    });
    if (controller.signal.aborted) return;
    setRunning(false);
    if (!next.ok) {
      setResult(null);
      setError(next.error.message);
      return;
    }
    setResult(next.value);
    if (sourceWasImported && effectiveRequest.kind !== "lorem") return;
    await recordSuccess({
      action: "generate",
      startedAt,
      input: effectiveRequest,
      output: next.value,
      detail: labels(locale)[kind],
      snapshot: {
        version: 1,
        kind: "text-generator",
        state: { kind, source, result: next.value },
      },
    });
  }

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-card flex flex-wrap items-center gap-2 border-b p-2">
        {kinds.map((item) => (
          <Button
            key={item}
            size="sm"
            variant={kind === item ? "default" : "outline"}
            onClick={() => selectKind(item)}
          >
            {labels(locale)[item]}
          </Button>
        ))}
      </div>
      <p className="text-muted-foreground border-b px-3 py-2 text-xs">
        {zh
          ? "生成引擎会在首次在线使用时下载，并保存在浏览器中供后续离线使用。"
          : "The generation engine downloads on first online use and is then cached for offline use."}
      </p>
      <div className="bg-muted/20 flex flex-wrap items-center gap-3 border-b p-3 text-xs">
        {kind === "slug" ? (
          <>
            <label className="inline-flex items-center gap-1">
              <span className="shrink-0">{zh ? "分隔符" : "Separator"}</span>
              <Select
                value={separator}
                onValueChange={(value) => setSeparator(value as "-" | "_")}
              >
                <SelectTrigger
                  aria-label={zh ? "分隔符" : "Separator"}
                  controlSize="sm"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="-">-</SelectItem>
                  <SelectItem value="_">_</SelectItem>
                </SelectContent>
              </Select>
            </label>
            <label className={compactCheckboxLabelClasses}>
              <Checkbox
                aria-label={zh ? "小写" : "Lowercase"}
                checked={lowercase}
                onCheckedChange={(checked) => setLowercase(checked === true)}
              />
              <span>{zh ? "小写" : "Lowercase"}</span>
            </label>
            <label className={compactCheckboxLabelClasses}>
              <Checkbox
                aria-label={zh ? "仅 ASCII" : "ASCII only"}
                checked={asciiOnly}
                onCheckedChange={(checked) => setAsciiOnly(checked === true)}
              />
              <span>{zh ? "仅 ASCII" : "ASCII only"}</span>
            </label>
            <label className="inline-flex items-center gap-1">
              <span className="shrink-0">
                {zh ? "最大长度" : "Maximum length"}
              </span>
              <Input
                aria-label={zh ? "最大长度" : "Maximum length"}
                className="w-20"
                controlSize="sm"
                type="number"
                min={1}
                max={200}
                value={maxLength}
                onChange={(event) => setMaxLength(Number(event.target.value))}
              />
            </label>
          </>
        ) : null}
        {kind === "lorem" ? (
          <>
            <label className="inline-flex items-center gap-1">
              <span className="shrink-0">{zh ? "单位" : "Unit"}</span>
              <Select
                value={loremUnit}
                onValueChange={(value) =>
                  setLoremUnit(value as typeof loremUnit)
                }
              >
                <SelectTrigger
                  aria-label={zh ? "单位" : "Unit"}
                  controlSize="sm"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="words">{zh ? "词" : "Words"}</SelectItem>
                  <SelectItem value="sentences">
                    {zh ? "句" : "Sentences"}
                  </SelectItem>
                  <SelectItem value="paragraphs">
                    {zh ? "段" : "Paragraphs"}
                  </SelectItem>
                </SelectContent>
              </Select>
            </label>
            <label className="inline-flex items-center gap-1">
              <span className="shrink-0">{zh ? "数量" : "Count"}</span>
              <Input
                aria-label={zh ? "数量" : "Count"}
                className="w-20"
                controlSize="sm"
                type="number"
                min={1}
                value={count}
                onChange={(event) => setCount(Number(event.target.value))}
              />
            </label>
            <label className="inline-flex items-center gap-1">
              <span className="shrink-0">{zh ? "种子" : "Seed"}</span>
              <Input
                aria-label={zh ? "种子" : "Seed"}
                className="w-auto"
                controlSize="sm"
                value={seed}
                onChange={(event) => setSeed(event.target.value)}
              />
            </label>
            <label className={compactCheckboxLabelClasses}>
              <Checkbox
                aria-label={zh ? "经典开头" : "Classic opening"}
                checked={classicStart}
                onCheckedChange={(checked) => setClassicStart(checked === true)}
              />
              <span>{zh ? "经典开头" : "Classic opening"}</span>
            </label>
          </>
        ) : null}
        {kind === "ascii-art" ? (
          <>
            <label className="inline-flex items-center gap-1">
              <span className="shrink-0">{zh ? "字体" : "Font"}</span>
              <Select
                value={font}
                onValueChange={(value) => setFont(value as typeof font)}
              >
                <SelectTrigger
                  aria-label={zh ? "字体" : "Font"}
                  controlSize="sm"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {["Standard", "Small", "Slant"].map((item) => (
                    <SelectItem key={item} value={item}>
                      {item}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </label>
            <label className="inline-flex items-center gap-1">
              <span className="shrink-0">{zh ? "宽度" : "Width"}</span>
              <Input
                aria-label={zh ? "宽度" : "Width"}
                className="w-20"
                controlSize="sm"
                type="number"
                min={40}
                max={200}
                value={width}
                onChange={(event) => setWidth(Number(event.target.value))}
              />
            </label>
          </>
        ) : null}
        {kind === "snippet" ? (
          <>
            <label className="inline-flex items-center gap-1">
              <span className="shrink-0">{zh ? "目标" : "Target"}</span>
              <Select
                value={target}
                onValueChange={(value) => setTarget(value as typeof target)}
              >
                <SelectTrigger
                  aria-label={zh ? "目标" : "Target"}
                  controlSize="sm"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="vscode">VS Code</SelectItem>
                  <SelectItem value="sublime">Sublime Text</SelectItem>
                  <SelectItem value="jetbrains">JetBrains</SelectItem>
                </SelectContent>
              </Select>
            </label>
            <label className="inline-flex items-center gap-1">
              <span className="shrink-0">{zh ? "名称" : "Name"}</span>
              <Input
                aria-label={zh ? "名称" : "Name"}
                className="w-auto"
                controlSize="sm"
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </label>
            <label className="inline-flex items-center gap-1">
              <span className="shrink-0">{zh ? "触发词" : "Trigger"}</span>
              <Input
                aria-label={zh ? "触发词" : "Trigger"}
                className="w-auto"
                controlSize="sm"
                value={prefix}
                onChange={(event) => setPrefix(event.target.value)}
              />
            </label>
            <label className="inline-flex items-center gap-1">
              <span className="shrink-0">{zh ? "作用域" : "Scope"}</span>
              <Input
                aria-label={zh ? "作用域" : "Scope"}
                className="w-auto"
                controlSize="sm"
                value={scope}
                onChange={(event) => setScope(event.target.value)}
              />
            </label>
            <label className="inline-flex items-center gap-1">
              <span className="shrink-0">{zh ? "描述" : "Description"}</span>
              <Input
                aria-label={zh ? "描述" : "Description"}
                className="w-auto"
                controlSize="sm"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
              />
            </label>
          </>
        ) : null}
        {kind !== "lorem" ? (
          <>
            <Button
              size="sm"
              variant="outline"
              onClick={() => fileRef.current?.click()}
            >
              <FileUp />
              {zh ? "上传" : "Upload"}
            </Button>
            <input
              ref={fileRef}
              type="file"
              className="sr-only"
              accept={fileImport.accept}
              aria-label={zh ? "上传文本文件" : "Upload text file"}
              onChange={(event) => void fileImport.upload(event)}
            />
          </>
        ) : null}
        <Button size="sm" disabled={running} onClick={() => void generate()}>
          <Play />
          {zh ? "生成" : "Generate"}
        </Button>
        {running ? (
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              controllerRef.current?.abort();
              setRunning(false);
            }}
          >
            <Square />
            {zh ? "取消" : "Cancel"}
          </Button>
        ) : null}
      </div>
      {fileImport.fileError ? (
        <p
          role="alert"
          className="border-b px-3 py-2 text-xs text-red-600 dark:text-red-400"
        >
          {fileImport.fileError}
        </p>
      ) : null}
      {error ? (
        <p
          role="alert"
          className="border-b px-3 py-2 text-xs text-red-600 dark:text-red-400"
        >
          {error}
        </p>
      ) : null}
      <div className="grid flex-1 lg:grid-cols-2 lg:divide-x">
        <section className="flex min-h-[360px] flex-col p-3">
          <label
            className="mb-2 text-xs font-semibold"
            id="text-generator-input-label"
          >
            {kind === "snippet"
              ? zh
                ? "代码"
                : "Code"
              : zh
                ? "输入"
                : "Input"}
          </label>
          {kind === "lorem" ? (
            <p className="text-muted-foreground text-sm">
              {zh
                ? "设置参数后生成确定性的占位文本。"
                : "Choose parameters to generate deterministic placeholder text."}
            </p>
          ) : (
            <CodeEditor
              ariaLabelledBy="text-generator-input-label"
              className="min-h-72 flex-1"
              value={source}
              onChange={(next) => {
                fileImport.clearFileError();
                setSource(next);
                setSourceWasImported(false);
                setResult(null);
              }}
              workspacePersistenceDisabled={sourceWasImported}
              language={getCodeLanguage("plain-text")}
              languageName="plain-text"
              historyControls={getEditorHistoryControls(locale)}
            />
          )}
        </section>
        <section className="flex min-h-[360px] flex-col p-3">
          <div className="mb-2 flex items-center">
            <label
              className="mr-auto text-xs font-semibold"
              htmlFor="text-generator-output"
            >
              {zh ? "生成结果" : "Generated output"}
            </label>
            <Button
              size="sm"
              variant="ghost"
              disabled={!result?.text}
              onClick={() => void copyText(result?.text ?? "", locale)}
            >
              <Clipboard />
              {zh ? "复制" : "Copy"}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={!result?.text}
              onClick={() =>
                result &&
                downloadText(result.text, result.fileName, result.mimeType)
              }
            >
              <Download />
              {zh ? "下载" : "Download"}
            </Button>
          </div>
          <Textarea
            id="text-generator-output"
            aria-label={zh ? "生成结果" : "Generated output"}
            className="bg-muted/20 min-h-72 flex-1 resize-none font-mono text-sm"
            value={result?.text ?? ""}
            readOnly
            placeholder={zh ? "结果将在这里显示" : "Output appears here"}
          />
        </section>
      </div>
      <TextFileOverwriteDialog {...fileImport.overwriteDialogProps} />
    </div>
  );
}
