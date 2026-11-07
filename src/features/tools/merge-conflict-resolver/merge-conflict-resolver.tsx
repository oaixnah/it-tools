"use client";

import {
  CheckCircle2,
  Clipboard,
  Download,
  Eraser,
  FileUp,
  Play,
  Square,
} from "lucide-react";
import * as React from "react";

import { useToolExecutionHistory } from "@/components/layout/tool-history-provider";
import { Button } from "@/components/ui/button";
import {
  WorkspaceCodeEditor as CodeEditor,
  WorkspaceTextarea as Textarea,
} from "@/features/tools/workspace-fields";
import type { Locale } from "@/lib/i18n/config";
import type {
  MergeConflictBlock,
  MergeConflictDocument,
  MergeConflictRequest,
  MergeConflictResolution,
  MergeConflictResolutionKind,
  MergeConflictResponse,
} from "@/lib/tools/merge-conflict/types";
import type { ToolExecutor } from "@/lib/tools/types";
import {
  getStrictTextFileAccept,
  readStrictTextFile,
  type StrictTextFilePolicy,
} from "@/lib/tools/text/file-import";
import { cn } from "@/lib/utils";
import {
  strictTextFileErrorMessage,
  TextFileOverwriteDialog,
} from "../text/strict-text-file-import";
import { getCodeLanguage } from "../data-format/editor-language";
import { copyText, downloadText } from "../text/text-tool-shared";
import { mergeConflictWorkerExecutor } from "./worker-executor";

const example = [
  "export function greeting(name: string) {\n",
  "<<<<<<< HEAD\n",
  "  return `Hello ${name}`;\n",
  "||||||| base\n",
  "  return `Hi ${name}`;\n",
  "=======\n",
  "  return `Hello, ${name}!`;\n",
  ">>>>>>> feature/friendly-greeting\n",
  "}\n",
].join("");
const conflictFilePolicy = {
  extensions: [
    ".txt",
    ".md",
    ".js",
    ".jsx",
    ".ts",
    ".tsx",
    ".css",
    ".html",
    ".json",
    ".yaml",
    ".yml",
  ],
  mimeTypes: [
    "application/javascript",
    "application/json",
    "application/yaml",
    "application/x-yaml",
    "text/plain",
  ],
  mimePrefixes: ["text/"],
} as const satisfies StrictTextFilePolicy;

function resolvedFileName(fileName: string) {
  if (!fileName) return "resolved.txt";
  const index = fileName.lastIndexOf(".");
  return index > 0
    ? `${fileName.slice(0, index)}.resolved${fileName.slice(index)}`
    : `${fileName}.resolved`;
}

function isDocument(value: unknown): value is MergeConflictDocument {
  if (!value || typeof value !== "object") return false;
  const document = value as Partial<MergeConflictDocument>;
  return Array.isArray(document.segments) && Array.isArray(document.conflicts);
}

export function MergeConflictResolver({
  locale,
  executor = mergeConflictWorkerExecutor,
}: {
  locale: Locale;
  executor?: ToolExecutor<MergeConflictRequest, MergeConflictResponse>;
}) {
  const zh = locale === "zh";
  const [source, setSource] = React.useState(example);
  const [fileName, setFileName] = React.useState("greeting.ts");
  const [document, setDocument] = React.useState<MergeConflictDocument | null>(
    null,
  );
  const [resolutions, setResolutions] = React.useState<
    Record<string, MergeConflictResolution>
  >({});
  const [result, setResult] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [fileError, setFileError] = React.useState<string | null>(null);
  const [sourceWasImported, setSourceWasImported] = React.useState(false);
  const [pendingImport, setPendingImport] = React.useState<{
    text: string;
    fileName: string;
  } | null>(null);
  const [running, setRunning] = React.useState<"parse" | "resolve" | null>(
    null,
  );
  const controllerRef = React.useRef<AbortController | null>(null);
  const fileRef = React.useRef<HTMLInputElement>(null);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();

  const resetAnalysis = React.useCallback(() => {
    controllerRef.current?.abort();
    setRunning(null);
    setDocument(null);
    setResolutions({});
    setResult(null);
    setError(null);
  }, []);

  const updateSource = React.useCallback(
    (value: string, imported = false) => {
      setSource(value);
      setSourceWasImported(imported);
      setFileError(null);
      resetAnalysis();
    },
    [resetAnalysis],
  );

  React.useEffect(
    () =>
      registerRestore({
        kind: "merge-conflict-resolver",
        hasContent: () => Boolean(source || document || result),
        restore: (snapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "merge-conflict-resolver" ||
            !snapshot.state ||
            typeof snapshot.state !== "object"
          )
            return;
          const state = snapshot.state as Record<string, unknown>;
          if (typeof state.source === "string") setSource(state.source);
          setSourceWasImported(false);
          if (typeof state.fileName === "string") setFileName(state.fileName);
          if (isDocument(state.document)) setDocument(state.document);
          if (state.resolutions && typeof state.resolutions === "object") {
            setResolutions(
              state.resolutions as Record<string, MergeConflictResolution>,
            );
          }
          setResult(typeof state.result === "string" ? state.result : null);
          setError(null);
        },
      }),
    [document, registerRestore, result, source],
  );

  async function run(request: MergeConflictRequest) {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setRunning(request.operation);
    setError(null);
    const response = await executor.execute(request, {
      signal: controller.signal,
    });
    if (controller.signal.aborted) return null;
    setRunning(null);
    if (!response.ok) {
      const location = response.error.location;
      setError(
        `${response.error.message}${location ? ` (${zh ? "第" : "line "}${location.line}${zh ? " 行" : ""})` : ""}`,
      );
      return null;
    }
    return response.value;
  }

  async function parse() {
    setDocument(null);
    setResolutions({});
    setResult(null);
    const startedAt = Date.now();
    const response = await run({ operation: "parse", text: source });
    if (!response || response.operation !== "parse") return;
    setDocument(response.document);
    if (response.conflictCount === 0) {
      setResult(source);
      if (sourceWasImported) return;
      await recordSuccess({
        action: "validate",
        startedAt,
        input: { text: source },
        output: { text: source, conflictCount: 0 },
        detail: zh ? "未发现冲突" : "No conflicts found",
        snapshot: {
          version: 1,
          kind: "merge-conflict-resolver",
          state: {
            source,
            fileName,
            document: response.document,
            resolutions: {},
            result: source,
          },
        },
      });
    }
  }

  async function resolve() {
    if (!document) return;
    const startedAt = Date.now();
    const response = await run({
      operation: "resolve",
      document,
      resolutions,
    });
    if (!response || response.operation !== "resolve") return;
    setResult(response.text);
    if (sourceWasImported) return;
    await recordSuccess({
      action: "resolve",
      startedAt,
      input: { source, resolutions },
      output: response,
      detail: zh
        ? `${response.conflictCount} 个冲突`
        : `${response.conflictCount} conflicts`,
      snapshot: {
        version: 1,
        kind: "merge-conflict-resolver",
        state: {
          source,
          fileName,
          document,
          resolutions,
          result: response.text,
        },
      },
    });
  }

  function choose(
    conflict: MergeConflictBlock,
    kind: MergeConflictResolutionKind,
  ) {
    setResolutions((current) => ({
      ...current,
      [conflict.id]: {
        kind,
        ...(kind === "custom"
          ? { text: current[conflict.id]?.text ?? "" }
          : {}),
      },
    }));
    setResult(null);
  }

  function chooseAll(kind: "current" | "incoming") {
    if (!document) return;
    setResolutions(
      Object.fromEntries(
        document.conflicts.map((conflict) => [conflict.id, { kind }]),
      ),
    );
    setResult(null);
  }

  async function upload(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (files.length === 0) return;
    const readResult = await readStrictTextFile(files, conflictFilePolicy);
    if (!readResult.ok) {
      setFileError(strictTextFileErrorMessage(readResult.error, locale));
      return;
    }
    setFileError(null);
    const next = { text: readResult.text, fileName: files[0].name };
    if (source.length > 0) setPendingImport(next);
    else applyImport(next);
  }

  function applyImport(next: NonNullable<typeof pendingImport>) {
    setFileName(next.fileName);
    updateSource(next.text, true);
  }

  const conflictCount = document?.conflicts.length ?? 0;
  const allChosen = Boolean(
    document &&
    conflictCount > 0 &&
    document.conflicts.every((conflict) => resolutions[conflict.id]),
  );

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-card flex flex-wrap items-center gap-2 border-b p-2 text-xs">
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            setFileName("greeting.ts");
            updateSource(example);
          }}
        >
          {zh ? "示例" : "Example"}
        </Button>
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
          className="sr-only"
          type="file"
          accept={getStrictTextFileAccept(conflictFilePolicy)}
          aria-label={zh ? "上传冲突文件" : "Upload conflicted file"}
          onChange={(event) => void upload(event)}
        />
        <Button
          size="sm"
          variant="outline"
          disabled={!source}
          onClick={() => {
            setFileName("");
            updateSource("");
          }}
        >
          <Eraser />
          {zh ? "清空" : "Clear"}
        </Button>
        <span className="text-muted-foreground mr-auto truncate">
          {fileName || (zh ? "粘贴文本" : "Pasted text")}
        </span>
        <Button
          size="sm"
          disabled={Boolean(running) || !source}
          onClick={() => void parse()}
        >
          <Play />
          {zh ? "解析冲突" : "Parse conflicts"}
        </Button>
        {running ? (
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              controllerRef.current?.abort();
              setRunning(null);
            }}
          >
            <Square />
            {zh ? "取消" : "Cancel"}
          </Button>
        ) : null}
      </div>

      <section className="grid border-b lg:grid-cols-2 lg:divide-x">
        <div className="flex min-h-[360px] flex-col">
          <div className="bg-muted/35 flex min-h-10 items-center border-b px-3 text-xs font-semibold">
            <span id="merge-conflict-source-label" className="sr-only">
              {zh ? "冲突文本" : "Conflicted text"}
            </span>
            {zh ? "包含冲突标记的文本" : "Text with conflict markers"}
          </div>
          <CodeEditor
            ariaLabelledBy="merge-conflict-source-label"
            value={source}
            onChange={updateSource}
            workspacePersistenceDisabled={sourceWasImported}
            language={getCodeLanguage("plain-text")}
            languageName="plain-text"
            historyControls={{
              label: zh ? "编辑历史" : "Edit history",
              undo: zh ? "撤销" : "Undo",
              redo: zh ? "重做" : "Redo",
            }}
            className="min-h-[320px] flex-1"
          />
        </div>
        <div className="flex min-h-[360px] flex-col">
          <div className="bg-muted/35 flex min-h-10 items-center gap-2 border-b px-3 text-xs">
            <span className="mr-auto font-semibold">
              {zh ? "已校验结果" : "Validated result"}
            </span>
            {result !== null ? (
              <span className="flex items-center gap-1 text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="size-3.5" />
                {zh ? "无冲突标记" : "Conflict-free"}
              </span>
            ) : null}
            <Button
              size="sm"
              variant="ghost"
              disabled={result === null}
              onClick={() => void copyText(result ?? "", locale)}
            >
              <Clipboard />
              {zh ? "复制" : "Copy"}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={result === null}
              onClick={() =>
                downloadText(result ?? "", resolvedFileName(fileName))
              }
            >
              <Download />
              {zh ? "下载" : "Download"}
            </Button>
          </div>
          <Textarea
            aria-label={zh ? "已解决结果" : "Resolved result"}
            value={result ?? ""}
            readOnly
            placeholder={
              zh
                ? "解析并解决所有冲突后将在这里显示结果。"
                : "Parse and resolve every conflict to see the result."
            }
            className="min-h-[320px] flex-1 resize-none rounded-none border-0 font-mono text-xs shadow-none"
            spellCheck={false}
          />
        </div>
      </section>

      {fileError || error ? (
        <p
          role="alert"
          className="border-b px-3 py-2 text-xs text-red-600 dark:text-red-400"
        >
          {fileError ?? error}
        </p>
      ) : null}

      {document ? (
        <section aria-label={zh ? "冲突块" : "Conflict blocks"}>
          <div className="bg-card flex flex-wrap items-center gap-2 border-b p-2 text-xs">
            <span className="mr-auto font-semibold">
              {conflictCount === 0
                ? zh
                  ? "未发现冲突"
                  : "No conflicts found"
                : zh
                  ? `${conflictCount} 个冲突块`
                  : `${conflictCount} conflict blocks`}
            </span>
            {conflictCount > 0 ? (
              <>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => chooseAll("current")}
                >
                  {zh ? "全部 Current" : "All current"}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => chooseAll("incoming")}
                >
                  {zh ? "全部 Incoming" : "All incoming"}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setResolutions({});
                    setResult(null);
                  }}
                >
                  {zh ? "清除选择" : "Clear choices"}
                </Button>
                <Button
                  size="sm"
                  disabled={!allChosen || Boolean(running)}
                  onClick={() => void resolve()}
                >
                  <CheckCircle2 />
                  {zh ? "生成并校验" : "Generate & validate"}
                </Button>
              </>
            ) : null}
          </div>

          <div className="divide-y">
            {document.conflicts.map((conflict, index) => {
              const resolution = resolutions[conflict.id];
              const choices: Array<{
                kind: MergeConflictResolutionKind;
                label: string;
              }> = [
                { kind: "current", label: "Current" },
                ...(conflict.base === undefined
                  ? []
                  : [{ kind: "base" as const, label: "Base" }]),
                { kind: "incoming", label: "Incoming" },
                {
                  kind: "both-current-first",
                  label: zh ? "两者（Current 优先）" : "Both (current first)",
                },
                {
                  kind: "both-incoming-first",
                  label: zh ? "两者（Incoming 优先）" : "Both (incoming first)",
                },
                { kind: "delete", label: zh ? "删除" : "Delete" },
                { kind: "custom", label: zh ? "自定义" : "Custom" },
              ];
              return (
                <article key={conflict.id} className="space-y-3 p-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <strong>
                      {zh ? `冲突 ${index + 1}` : `Conflict ${index + 1}`}
                    </strong>
                    <span className="text-muted-foreground">
                      {zh
                        ? `第 ${conflict.startLine}–${conflict.endLine} 行`
                        : `Lines ${conflict.startLine}–${conflict.endLine}`}
                    </span>
                    {choices.map((choice) => (
                      <Button
                        key={choice.kind}
                        size="sm"
                        variant={
                          resolution?.kind === choice.kind
                            ? "default"
                            : "outline"
                        }
                        aria-pressed={resolution?.kind === choice.kind}
                        onClick={() => choose(conflict, choice.kind)}
                      >
                        {choice.label}
                      </Button>
                    ))}
                  </div>
                  <div
                    className={cn(
                      "grid gap-2",
                      conflict.base === undefined
                        ? "lg:grid-cols-2"
                        : "lg:grid-cols-3",
                    )}
                  >
                    {[
                      {
                        key: "current",
                        label: conflict.currentLabel || "Current",
                        text: conflict.current,
                      },
                      ...(conflict.base === undefined
                        ? []
                        : [
                            {
                              key: "base",
                              label: conflict.baseLabel || "Base",
                              text: conflict.base,
                            },
                          ]),
                      {
                        key: "incoming",
                        label: conflict.incomingLabel || "Incoming",
                        text: conflict.incoming,
                      },
                    ].map((section) => (
                      <div
                        key={section.key}
                        className="overflow-hidden rounded-md border"
                      >
                        <div className="bg-muted/45 border-b px-2 py-1 text-[11px] font-semibold">
                          {section.label}
                        </div>
                        <pre className="max-h-56 overflow-auto p-2 font-mono text-xs whitespace-pre-wrap">
                          {section.text}
                        </pre>
                      </div>
                    ))}
                  </div>
                  {resolution?.kind === "custom" ? (
                    <Textarea
                      aria-label={
                        zh
                          ? `冲突 ${index + 1} 自定义内容`
                          : `Custom content for conflict ${index + 1}`
                      }
                      value={resolution.text ?? ""}
                      onChange={(event) => {
                        setResolutions((current) => ({
                          ...current,
                          [conflict.id]: {
                            kind: "custom",
                            text: event.target.value,
                          },
                        }));
                        setResult(null);
                      }}
                      className="min-h-28 font-mono text-xs"
                      spellCheck={false}
                    />
                  ) : null}
                </article>
              );
            })}
          </div>
        </section>
      ) : null}
      <TextFileOverwriteDialog
        locale={locale}
        open={pendingImport !== null}
        targetLabel={zh ? "冲突文本" : "Conflicted text"}
        onCancel={() => setPendingImport(null)}
        onReplace={() => {
          if (pendingImport) applyImport(pendingImport);
          setPendingImport(null);
        }}
      />
    </div>
  );
}
