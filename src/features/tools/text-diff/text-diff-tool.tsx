"use client";

import {
  ArrowLeftRight,
  Clipboard,
  Download,
  FileUp,
  Play,
  Square,
} from "lucide-react";
import * as React from "react";
import { useToolExecutionHistory } from "@/components/layout/tool-history-provider";
import { useToolPresetAdapter } from "@/components/layout/tool-workspace-provider";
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
import { WorkspaceCodeEditor as CodeEditor } from "@/features/tools/workspace-fields";
import type { Locale } from "@/lib/i18n/config";
import { formatLocalizedCopy } from "@/lib/i18n/copy";
import { textDiffCopyFor } from "@/lib/i18n/tool-copy/text-diff";
import type {
  TextDiffGranularity,
  TextDiffRequest,
  TextDiffResponse,
} from "@/lib/tools/text-diff/types";
import type { ToolExecutor } from "@/lib/tools/types";
import {
  getStrictTextFileAccept,
  readStrictTextFile,
  type StrictTextFilePolicy,
} from "@/lib/tools/text/file-import";
import { cn } from "@/lib/utils";
import { getCodeLanguage } from "../data-format/editor-language";
import { getEditorHistoryControls } from "../editor-history";
import {
  strictTextFileErrorMessage,
  TextFileOverwriteDialog,
} from "../text/strict-text-file-import";
import { copyText, downloadText } from "../text/text-tool-shared";
import { textDiffWorkerExecutor } from "./worker-executor";
import { ToolErrorAlert } from "../tool-feedback-shared";

const leftExample = "function greet(name) {\n  return `Hello ${name}`;\n}\n";
const rightExample =
  "function greet(name) {\n  return `Hello, ${name}!`;\n}\nexport { greet };\n";
const diffFilePolicy = {
  extensions: [".txt", ".md", ".js", ".ts", ".css", ".html", ".sql"],
  mimeTypes: [
    "application/javascript",
    "application/sql",
    "text/plain",
    "text/markdown",
    "text/javascript",
    "text/css",
    "text/html",
    "text/sql",
  ],
  mimePrefixes: ["text/"],
} as const satisfies StrictTextFilePolicy;

export function TextDiffTool({
  locale,
  executor = textDiffWorkerExecutor,
}: {
  locale: Locale;
  executor?: ToolExecutor<TextDiffRequest, TextDiffResponse>;
}) {
  const copy = textDiffCopyFor(locale);
  const [left, setLeft] = React.useState(leftExample);
  const [right, setRight] = React.useState(rightExample);
  const [leftFileName, setLeftFileName] = React.useState("old.js");
  const [rightFileName, setRightFileName] = React.useState("new.js");
  const [granularity, setGranularity] =
    React.useState<TextDiffGranularity>("line");
  const [ignoreWhitespace, setIgnoreWhitespace] = React.useState(false);
  const [ignoreCase, setIgnoreCase] = React.useState(false);
  const [result, setResult] = React.useState<TextDiffResponse | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [leftFileError, setLeftFileError] = React.useState<string | null>(null);
  const [rightFileError, setRightFileError] = React.useState<string | null>(
    null,
  );
  const [leftWasImported, setLeftWasImported] = React.useState(false);
  const [rightWasImported, setRightWasImported] = React.useState(false);
  const [pendingImport, setPendingImport] = React.useState<{
    side: "left" | "right";
    text: string;
    fileName: string;
  } | null>(null);
  const [running, setRunning] = React.useState(false);
  const controllerRef = React.useRef<AbortController | null>(null);
  const leftFileRef = React.useRef<HTMLInputElement>(null);
  const rightFileRef = React.useRef<HTMLInputElement>(null);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  const request = React.useMemo<TextDiffRequest>(
    () => ({
      left,
      right,
      leftFileName,
      rightFileName,
      granularity,
      ignoreWhitespace,
      ignoreCase,
    }),
    [
      granularity,
      ignoreCase,
      ignoreWhitespace,
      left,
      leftFileName,
      right,
      rightFileName,
    ],
  );

  useToolPresetAdapter({
    kind: "text-diff",
    version: 1,
    capture: () => ({ granularity, ignoreWhitespace, ignoreCase }),
    apply: (value) => {
      if (!value || typeof value !== "object") return false;
      const next = value as Record<string, unknown>;
      if (next.granularity !== "line" && next.granularity !== "word")
        return false;
      setGranularity(next.granularity);
      if (typeof next.ignoreWhitespace === "boolean")
        setIgnoreWhitespace(next.ignoreWhitespace);
      if (typeof next.ignoreCase === "boolean") setIgnoreCase(next.ignoreCase);
      return true;
    },
  });

  React.useEffect(
    () =>
      registerRestore({
        kind: "text-diff",
        hasContent: () => Boolean(left || right || result),
        restore: (snapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "text-diff" ||
            !snapshot.state ||
            typeof snapshot.state !== "object"
          )
            return;
          const state = snapshot.state as Record<string, unknown>;
          if (typeof state.left === "string") setLeft(state.left);
          if (typeof state.right === "string") setRight(state.right);
          setLeftWasImported(false);
          setRightWasImported(false);
          if (typeof state.leftFileName === "string")
            setLeftFileName(state.leftFileName);
          if (typeof state.rightFileName === "string")
            setRightFileName(state.rightFileName);
          if (state.granularity === "line" || state.granularity === "word")
            setGranularity(state.granularity);
          if (typeof state.ignoreWhitespace === "boolean")
            setIgnoreWhitespace(state.ignoreWhitespace);
          if (typeof state.ignoreCase === "boolean")
            setIgnoreCase(state.ignoreCase);
          if (state.result && typeof state.result === "object")
            setResult(state.result as TextDiffResponse);
        },
      }),
    [left, registerRestore, result, right],
  );

  async function compare() {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setRunning(true);
    setError(null);
    const startedAt = Date.now();
    const hasImportedInput = leftWasImported || rightWasImported;
    const next = await executor.execute(request, { signal: controller.signal });
    if (controller.signal.aborted) return;
    setRunning(false);
    if (!next.ok) {
      setResult(null);
      setError(next.error.message);
      return;
    }
    setResult(next.value);
    if (hasImportedInput) return;
    await recordSuccess({
      action: "compare",
      startedAt,
      input: request,
      output: next.value,
      detail: `${next.value.summary.changed} changed`,
      snapshot: {
        version: 1,
        kind: "text-diff",
        state: { ...request, result: next.value },
      },
    });
  }

  async function upload(
    side: "left" | "right",
    event: React.ChangeEvent<HTMLInputElement>,
  ) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (files.length === 0) return;
    const readResult = await readStrictTextFile(files, diffFilePolicy);
    if (!readResult.ok) {
      const message = strictTextFileErrorMessage(readResult.error, locale);
      if (side === "left") setLeftFileError(message);
      else setRightFileError(message);
      return;
    }
    if (side === "left") setLeftFileError(null);
    else setRightFileError(null);
    const next = { side, text: readResult.text, fileName: files[0].name };
    const occupied = side === "left" ? left.length > 0 : right.length > 0;
    if (occupied) setPendingImport(next);
    else applyImport(next);
  }

  function applyImport(next: NonNullable<typeof pendingImport>) {
    if (next.side === "left") {
      setLeft(next.text);
      setLeftFileName(next.fileName);
      setLeftWasImported(true);
    } else {
      setRight(next.text);
      setRightFileName(next.fileName);
      setRightWasImported(true);
    }
    setResult(null);
    setError(null);
  }

  function swap() {
    setLeft(right);
    setRight(left);
    setLeftFileName(rightFileName);
    setRightFileName(leftFileName);
    setLeftWasImported(rightWasImported);
    setRightWasImported(leftWasImported);
    setLeftFileError(null);
    setRightFileError(null);
    setResult(null);
  }

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-card flex flex-wrap items-center gap-3 border-b p-2 text-xs">
        <label className="inline-flex items-center gap-1">
          <span className="shrink-0">{copy.granularity}</span>
          <Select
            value={granularity}
            onValueChange={(value) =>
              setGranularity(value as TextDiffGranularity)
            }
          >
            <SelectTrigger aria-label={copy.granularity} controlSize="sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="line">{copy.lines}</SelectItem>
              <SelectItem value="word">{copy.words}</SelectItem>
            </SelectContent>
          </Select>
        </label>
        <label className={compactCheckboxLabelClasses}>
          <Checkbox
            aria-label={copy.ignoreWhitespace}
            checked={ignoreWhitespace}
            onCheckedChange={(checked) => setIgnoreWhitespace(checked === true)}
          />
          <span>{copy.ignoreWhitespace}</span>
        </label>
        <label className={compactCheckboxLabelClasses}>
          <Checkbox
            aria-label={copy.ignoreCase}
            checked={ignoreCase}
            onCheckedChange={(checked) => setIgnoreCase(checked === true)}
          />
          <span>{copy.ignoreCase}</span>
        </label>
        <Button size="sm" variant="outline" onClick={swap}>
          <ArrowLeftRight />
          {copy.swap}
        </Button>
        <Button
          size="sm"
          disabled={running || (!left && !right)}
          onClick={() => void compare()}
        >
          <Play />
          {copy.compare}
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
            {copy.cancel}
          </Button>
        ) : null}
      </div>
      <div className="grid border-b lg:grid-cols-2 lg:divide-x">
        {(["left", "right"] as const).map((side) => {
          const value = side === "left" ? left : right;
          const fileName = side === "left" ? leftFileName : rightFileName;
          const fileRef = side === "left" ? leftFileRef : rightFileRef;
          const label =
            side === "left" ? copy.originalLabel : copy.changedLabel;
          return (
            <section key={side} className="flex min-h-[300px] flex-col">
              <div className="bg-muted/35 flex min-h-10 items-center border-b px-3">
                <span id={`text-diff-${side}-label`} className="sr-only">
                  {label}
                </span>
                <span className="mr-auto text-xs font-semibold">
                  {label} · {fileName}
                </span>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => fileRef.current?.click()}
                >
                  <FileUp />
                  {copy.upload}
                </Button>
                <input
                  ref={fileRef}
                  className="sr-only"
                  type="file"
                  accept={getStrictTextFileAccept(diffFilePolicy)}
                  aria-label={formatLocalizedCopy(copy.uploadSide, { side })}
                  onChange={(event) => void upload(side, event)}
                />
              </div>
              {(side === "left" ? leftFileError : rightFileError) ? (
                <ToolErrorAlert variant="inline">
                  {side === "left" ? leftFileError : rightFileError}
                </ToolErrorAlert>
              ) : null}
              <CodeEditor
                ariaLabelledBy={`text-diff-${side}-label`}
                value={value}
                onChange={(next) => {
                  if (side === "left") {
                    setLeft(next);
                    setLeftWasImported(false);
                    setLeftFileError(null);
                  } else {
                    setRight(next);
                    setRightWasImported(false);
                    setRightFileError(null);
                  }
                }}
                workspacePersistenceDisabled={
                  side === "left" ? leftWasImported : rightWasImported
                }
                language={getCodeLanguage("plain-text")}
                languageName="plain-text"
                historyControls={getEditorHistoryControls(locale)}
                className="min-h-[260px] flex-1"
              />
            </section>
          );
        })}
      </div>
      {error ? <ToolErrorAlert variant="inline">{error}</ToolErrorAlert> : null}
      <section className="min-h-[300px] flex-1">
        <div className="bg-muted/35 flex min-h-10 flex-wrap items-center gap-3 border-b px-3 text-xs">
          <span className="font-semibold">{copy.diffResult}</span>
          {result ? (
            <>
              <span className="text-emerald-700 dark:text-emerald-300">
                +{result.summary.added}
              </span>
              <span className="text-red-700 dark:text-red-300">
                −{result.summary.removed}
              </span>
              <span className="text-amber-700 dark:text-amber-300">
                ~{result.summary.changed}
              </span>
              <span className="text-muted-foreground">
                ={result.summary.unchanged}
              </span>
              <span className="ml-auto flex gap-1">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => void copyText(result.patch, locale)}
                >
                  <Clipboard />
                  {copy.copyPatch}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    downloadText(result.patch, "text-changes.patch")
                  }
                >
                  <Download />
                  {copy.downloadPatch}
                </Button>
              </span>
            </>
          ) : null}
        </div>
        <pre
          role="region"
          aria-label={copy.diffResult}
          className="max-h-[480px] overflow-auto p-3 font-mono text-xs leading-5 whitespace-pre-wrap"
        >
          {result?.segments.map((segment, index) => (
            <span
              key={index}
              className={cn(
                segment.kind === "added" &&
                  "bg-emerald-500/20 text-emerald-900 dark:text-emerald-100",
                segment.kind === "removed" &&
                  "bg-red-500/20 text-red-900 line-through dark:text-red-100",
              )}
            >
              {segment.value}
            </span>
          ))}
        </pre>
      </section>
      <TextFileOverwriteDialog
        locale={locale}
        open={pendingImport !== null}
        targetLabel={
          pendingImport?.side === "right" ? copy.changedText : copy.originalText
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
