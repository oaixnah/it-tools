"use client";

import { Clipboard, Download, FileUp, Play, Square } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";
import { useToolExecutionHistory } from "@/components/layout/tool-history-provider";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/lib/i18n/config";
import type {
  TextGeneratorKind,
  TextGeneratorRequest,
  TextGeneratorResponse,
} from "@/lib/tools/text-generator/types";
import type { ToolExecutor } from "@/lib/tools/types";
import { copyText, downloadText, readTextFile } from "../text/text-tool-shared";
import { textGeneratorWorkerExecutor } from "./worker-executor";

const kinds: TextGeneratorKind[] = ["slug", "lorem", "ascii-art", "snippet"];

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
          if (state.result && typeof state.result === "object")
            setResult(state.result as TextGeneratorResponse);
        },
      }),
    [registerRestore, result?.text, source],
  );

  function selectKind(next: TextGeneratorKind) {
    setKind(next);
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

  async function upload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      setSource(await readTextFile(file));
      setResult(null);
    } catch {
      toast.error(zh ? "无法读取该文本文件" : "Could not read the text file");
    }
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
      <div className="bg-muted/20 flex flex-wrap items-center gap-3 border-b p-3 text-xs">
        {kind === "slug" ? (
          <>
            <label>
              {zh ? "分隔符" : "Separator"}
              <select
                aria-label={zh ? "分隔符" : "Separator"}
                className="bg-background ml-1 h-8 rounded border px-2"
                value={separator}
                onChange={(event) =>
                  setSeparator(event.target.value as "-" | "_")
                }
              >
                <option value="-">-</option>
                <option value="_">_</option>
              </select>
            </label>
            <label className="flex items-center gap-1">
              <input
                type="checkbox"
                checked={lowercase}
                onChange={(event) => setLowercase(event.target.checked)}
              />
              {zh ? "小写" : "Lowercase"}
            </label>
            <label className="flex items-center gap-1">
              <input
                type="checkbox"
                checked={asciiOnly}
                onChange={(event) => setAsciiOnly(event.target.checked)}
              />
              {zh ? "仅 ASCII" : "ASCII only"}
            </label>
            <label>
              {zh ? "最大长度" : "Maximum length"}
              <input
                aria-label={zh ? "最大长度" : "Maximum length"}
                className="bg-background ml-1 h-8 w-20 rounded border px-2"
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
            <label>
              {zh ? "单位" : "Unit"}
              <select
                aria-label={zh ? "单位" : "Unit"}
                className="bg-background ml-1 h-8 rounded border px-2"
                value={loremUnit}
                onChange={(event) =>
                  setLoremUnit(event.target.value as typeof loremUnit)
                }
              >
                <option value="words">{zh ? "词" : "Words"}</option>
                <option value="sentences">{zh ? "句" : "Sentences"}</option>
                <option value="paragraphs">{zh ? "段" : "Paragraphs"}</option>
              </select>
            </label>
            <label>
              {zh ? "数量" : "Count"}
              <input
                aria-label={zh ? "数量" : "Count"}
                className="bg-background ml-1 h-8 w-20 rounded border px-2"
                type="number"
                min={1}
                value={count}
                onChange={(event) => setCount(Number(event.target.value))}
              />
            </label>
            <label>
              {zh ? "种子" : "Seed"}
              <input
                aria-label={zh ? "种子" : "Seed"}
                className="bg-background ml-1 h-8 rounded border px-2"
                value={seed}
                onChange={(event) => setSeed(event.target.value)}
              />
            </label>
            <label className="flex items-center gap-1">
              <input
                type="checkbox"
                checked={classicStart}
                onChange={(event) => setClassicStart(event.target.checked)}
              />
              {zh ? "经典开头" : "Classic opening"}
            </label>
          </>
        ) : null}
        {kind === "ascii-art" ? (
          <>
            <label>
              {zh ? "字体" : "Font"}
              <select
                aria-label={zh ? "字体" : "Font"}
                className="bg-background ml-1 h-8 rounded border px-2"
                value={font}
                onChange={(event) => setFont(event.target.value as typeof font)}
              >
                {["Standard", "Small", "Slant"].map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </label>
            <label>
              {zh ? "宽度" : "Width"}
              <input
                aria-label={zh ? "宽度" : "Width"}
                className="bg-background ml-1 h-8 w-20 rounded border px-2"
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
            <label>
              {zh ? "目标" : "Target"}
              <select
                aria-label={zh ? "目标" : "Target"}
                className="bg-background ml-1 h-8 rounded border px-2"
                value={target}
                onChange={(event) =>
                  setTarget(event.target.value as typeof target)
                }
              >
                <option value="vscode">VS Code</option>
                <option value="sublime">Sublime Text</option>
                <option value="jetbrains">JetBrains</option>
              </select>
            </label>
            <label>
              {zh ? "名称" : "Name"}
              <input
                aria-label={zh ? "名称" : "Name"}
                className="bg-background ml-1 h-8 rounded border px-2"
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </label>
            <label>
              {zh ? "触发词" : "Trigger"}
              <input
                aria-label={zh ? "触发词" : "Trigger"}
                className="bg-background ml-1 h-8 rounded border px-2"
                value={prefix}
                onChange={(event) => setPrefix(event.target.value)}
              />
            </label>
            <label>
              {zh ? "作用域" : "Scope"}
              <input
                aria-label={zh ? "作用域" : "Scope"}
                className="bg-background ml-1 h-8 rounded border px-2"
                value={scope}
                onChange={(event) => setScope(event.target.value)}
              />
            </label>
            <label>
              {zh ? "描述" : "Description"}
              <input
                aria-label={zh ? "描述" : "Description"}
                className="bg-background ml-1 h-8 rounded border px-2"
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
              accept="text/*"
              aria-label={zh ? "上传文本文件" : "Upload text file"}
              onChange={(event) => void upload(event)}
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
            htmlFor="text-generator-input"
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
            <textarea
              id="text-generator-input"
              aria-label={
                kind === "snippet"
                  ? zh
                    ? "代码"
                    : "Code"
                  : zh
                    ? "输入"
                    : "Input"
              }
              className="bg-background min-h-72 flex-1 resize-none rounded border p-3 font-mono text-sm"
              value={source}
              onChange={(event) => {
                setSource(event.target.value);
                setResult(null);
              }}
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
          <textarea
            id="text-generator-output"
            aria-label={zh ? "生成结果" : "Generated output"}
            className="bg-muted/20 min-h-72 flex-1 resize-none rounded border p-3 font-mono text-sm"
            value={result?.text ?? ""}
            readOnly
            placeholder={zh ? "结果将在这里显示" : "Output appears here"}
          />
        </section>
      </div>
    </div>
  );
}
