"use client";

import {
  Clipboard,
  Download,
  Eraser,
  Eye,
  EyeOff,
  FileUp,
  Play,
  ShieldCheck,
} from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { useToolExecutionHistory } from "@/components/layout/tool-history-provider";
import { useToolTextOutput } from "@/components/layout/tool-workspace-provider";
import { Button } from "@/components/ui/button";
import { WorkspaceCodeEditor as CodeEditor } from "@/features/tools/workspace-fields";
import type { Locale } from "@/lib/i18n/config";
import {
  dockerfileAnalyzerCopyFor,
  dockerfileAnalyzerDiagnosticCopyFor,
} from "@/lib/i18n/tool-copy/dockerfile-analyzer";
import {
  inspectDockerfile,
  maximumDockerfileInputBytes,
  redactDockerfileInspection,
} from "@/lib/tools/dockerfile/transform";
import type {
  DockerfileInspection,
  RedactedDockerfileInspection,
} from "@/lib/tools/dockerfile/types";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import type { StrictTextFilePolicy } from "@/lib/tools/text/file-import";
import { getCodeLanguage } from "../data-format/editor-language";
import { getEditorHistoryControls } from "../editor-history";
import {
  strictTextFileErrorMessage,
  TextFileOverwriteDialog,
  useStrictTextFileImport,
} from "../text/strict-text-file-import";
import { copyText, downloadText } from "../text/text-tool-shared";
import { ToolErrorAlert } from "../tool-feedback-shared";

const sample = [
  "# syntax=docker/dockerfile:1",
  "FROM node:24-alpine AS build",
  "WORKDIR /app",
  "COPY package.json pnpm-lock.yaml ./",
  "RUN corepack enable && pnpm install --frozen-lockfile",
  "COPY . .",
  "RUN pnpm build",
  "",
  "FROM node:24-alpine",
  "WORKDIR /app",
  "COPY --from=build /app ./",
  "USER node",
  'CMD ["pnpm", "start"]',
].join("\n");

const filePolicy = {
  extensions: [".dockerfile"],
  fileNames: ["Dockerfile"],
  mimeTypes: ["text/plain"],
} as const satisfies StrictTextFilePolicy;

function isRedactedInspection(
  value: unknown,
): value is RedactedDockerfileInspection {
  if (!value || typeof value !== "object") return false;
  const inspection = value as Partial<RedactedDockerfileInspection>;
  return (
    Array.isArray(inspection.instructions) &&
    inspection.instructions.every(
      (instruction) =>
        instruction &&
        typeof instruction === "object" &&
        typeof instruction.keyword === "string" &&
        typeof instruction.line === "number" &&
        typeof instruction.endLine === "number" &&
        (instruction.stage === null || typeof instruction.stage === "number") &&
        typeof instruction.sensitive === "boolean" &&
        typeof instruction.multiline === "boolean" &&
        !("argument" in instruction),
    ) &&
    typeof inspection.stageCount === "number" &&
    Array.isArray(inspection.diagnostics) &&
    typeof inspection.report === "string" &&
    Boolean(inspection.summary) &&
    typeof inspection.summary?.errors === "number" &&
    typeof inspection.summary?.warnings === "number" &&
    typeof inspection.summary?.info === "number"
  );
}

function localizeExecutionError(
  code: string,
  locale: Locale,
  fallback: string,
) {
  const copy = dockerfileAnalyzerCopyFor(locale);
  if (code === "EMPTY_INPUT") return copy.emptyInput;
  if (code === "LIMIT_EXCEEDED") return copy.tooLarge;
  if (code === "INVALID_INPUT") return copy.invalidInput;
  return fallback;
}

type InspectionView = DockerfileInspection | RedactedDockerfileInspection;

export function DockerfileAnalyzer({ locale }: { locale: Locale }) {
  const copy = dockerfileAnalyzerCopyFor(locale);
  const diagnosticCopy = dockerfileAnalyzerDiagnosticCopyFor(locale);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [source, setSource] = React.useState("");
  const [inspection, setInspection] = React.useState<InspectionView | null>(
    null,
  );
  const [error, setError] = React.useState<string | null>(null);
  const [sourceWasImported, setSourceWasImported] = React.useState(false);
  const [revealed, setRevealed] = React.useState<Set<number>>(new Set());
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  useToolTextOutput(inspection?.report ?? "");

  const resetResult = React.useCallback(() => {
    setInspection(null);
    setError(null);
    setRevealed(new Set());
  }, []);
  const fileImport = useStrictTextFileImport({
    locale,
    value: source,
    targetLabel: copy.source,
    policy: filePolicy,
    maximumBytes: maximumDockerfileInputBytes,
    errorMessage: (fileError) =>
      fileError === "FILE_TOO_LARGE"
        ? copy.tooLarge
        : fileError === "INVALID_UTF8" || fileError === "READ_FAILED"
          ? copy.invalidText
          : strictTextFileErrorMessage(fileError, locale),
    onImport: (value) => {
      setSource(value);
      setSourceWasImported(true);
      resetResult();
    },
  });

  function updateSource(next: string) {
    setSource(next);
    setSourceWasImported(false);
    fileImport.clearFileError();
    resetResult();
  }

  React.useEffect(
    () =>
      registerRestore({
        kind: "dockerfile-analyzer",
        hasContent: () => Boolean(source || inspection),
        restore: (snapshot: ToolHistorySnapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "dockerfile-analyzer" ||
            !isRedactedInspection(snapshot.state)
          )
            return;
          setSource("");
          setSourceWasImported(false);
          setInspection(snapshot.state);
          setError(null);
          setRevealed(new Set());
        },
      }),
    [inspection, registerRestore, source],
  );

  function run() {
    const startedAt = Date.now();
    const result = inspectDockerfile(source);
    if (!result.ok) {
      setInspection(null);
      setError(
        localizeExecutionError(result.error.code, locale, result.error.message),
      );
      setRevealed(new Set());
      return;
    }
    setInspection(result.value);
    setError(null);
    setRevealed(new Set());
    const redacted = redactDockerfileInspection(result.value);
    if (sourceWasImported) return;
    void recordSuccess({
      action: "analyze",
      startedAt,
      input: {
        bytes: new TextEncoder().encode(source).byteLength,
      },
      output: {
        instructions: redacted.instructions.length,
        stages: redacted.stageCount,
        summary: redacted.summary,
        report: redacted.report,
      },
      detail: `${redacted.instructions.length} instructions · ${redacted.stageCount} stages · ${redacted.summary.errors} errors · ${redacted.summary.warnings} warnings`,
      snapshot: {
        version: 1,
        kind: "dockerfile-analyzer",
        state: redacted,
      },
    });
  }

  function clear() {
    setSource("");
    setSourceWasImported(false);
    fileImport.clearFileError();
    resetResult();
  }

  async function copyReport() {
    if (!inspection) return;
    await copyText(inspection.report, locale);
  }

  function downloadReport() {
    if (!inspection) return;
    downloadText(inspection.report, "dockerfile-analysis.txt");
    toast.success(copy.downloaded);
  }

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-muted/20 flex flex-wrap gap-2 border-b p-3">
        <Button type="button" size="sm" onClick={run}>
          <Play />
          {copy.analyze}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => updateSource(sample)}
        >
          {copy.sample}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => fileInputRef.current?.click()}
        >
          <FileUp />
          {copy.upload}
        </Button>
        <input
          ref={fileInputRef}
          className="sr-only"
          type="file"
          accept={fileImport.accept}
          aria-label={copy.upload}
          onChange={(event) => void fileImport.upload(event)}
        />
        <Button type="button" size="sm" variant="ghost" onClick={clear}>
          <Eraser />
          {copy.clear}
        </Button>
      </div>

      <p className="flex items-start gap-2 border-b px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" />
        {copy.notice}
      </p>

      <div className="grid flex-1 lg:grid-cols-2 lg:divide-x">
        <section className="flex min-h-96 flex-col gap-3 p-3">
          <h2
            id="dockerfile-analyzer-source-label"
            className="text-xs font-semibold"
          >
            {copy.source}
          </h2>
          <CodeEditor
            ariaLabelledBy="dockerfile-analyzer-source-label"
            value={source}
            placeholder={copy.sourcePlaceholder}
            language={getCodeLanguage("plain-text")}
            languageName="plain-text"
            className="min-h-80 flex-1 text-xs"
            historyControls={getEditorHistoryControls(locale)}
            workspacePersistenceDisabled={sourceWasImported}
            onChange={updateSource}
          />
          {fileImport.fileError ? (
            <ToolErrorAlert variant="banner">
              {fileImport.fileError}
            </ToolErrorAlert>
          ) : null}
          {error ? (
            <ToolErrorAlert variant="banner">{error}</ToolErrorAlert>
          ) : null}
        </section>

        <section className="flex min-h-96 flex-col gap-4 p-3">
          <h2 className="text-xs font-semibold">{copy.results}</h2>
          {inspection ? (
            <>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                {[
                  [copy.instructions, inspection.instructions.length],
                  [copy.stages, inspection.stageCount],
                  [copy.errors, inspection.summary.errors],
                  [copy.warnings, inspection.summary.warnings],
                  [copy.info, inspection.summary.info],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-md border p-2">
                    <p className="text-muted-foreground text-[11px]">{label}</p>
                    <p className="mt-1 text-lg font-semibold">{value}</p>
                  </div>
                ))}
              </div>

              <div>
                <h3 className="mb-2 text-xs font-semibold">
                  {copy.instructions}
                </h3>
                <ol className="divide-y rounded-md border">
                  {inspection.instructions.map((instruction, index) => {
                    const hasArgument = "argument" in instruction;
                    const visible = hasArgument && revealed.has(index);
                    const location =
                      instruction.endLine > instruction.line
                        ? `${copy.lines} ${instruction.line}-${instruction.endLine}`
                        : `${copy.line} ${instruction.line}`;
                    return (
                      <li
                        key={`${instruction.line}-${instruction.keyword}-${index}`}
                        className="flex items-center gap-2 px-3 py-2 text-xs"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <code className="font-semibold">
                              {instruction.keyword}
                            </code>
                            <span className="text-muted-foreground">
                              {location}
                            </span>
                            <span className="rounded bg-sky-500/10 px-1.5 py-0.5 text-sky-800 dark:text-sky-200">
                              {instruction.stage === null
                                ? copy.global
                                : `${copy.stage} ${instruction.stage + 1}`}
                            </span>
                            {instruction.sensitive ? (
                              <span className="rounded bg-amber-500/10 px-1.5 py-0.5 text-amber-800 dark:text-amber-200">
                                {copy.sensitive}
                              </span>
                            ) : null}
                          </div>
                          <p className="mt-1 font-mono text-[11px] break-all whitespace-pre-wrap">
                            {visible
                              ? (
                                  instruction as DockerfileInspection["instructions"][number]
                                ).argument
                              : `[${hasArgument ? copy.hidden : copy.notRetained}]`}
                          </p>
                        </div>
                        {hasArgument ? (
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            aria-label={visible ? copy.hide : copy.reveal}
                            onClick={() =>
                              setRevealed((current) => {
                                const next = new Set(current);
                                if (next.has(index)) next.delete(index);
                                else next.add(index);
                                return next;
                              })
                            }
                          >
                            {visible ? <EyeOff /> : <Eye />}
                          </Button>
                        ) : null}
                      </li>
                    );
                  })}
                </ol>
              </div>

              <div>
                <h3 className="mb-2 text-xs font-semibold">
                  {copy.diagnostics}
                </h3>
                {inspection.diagnostics.length ? (
                  <ol className="space-y-1">
                    {inspection.diagnostics.map((item, index) => (
                      <li
                        key={`${item.code}-${item.location?.line ?? 0}-${index}`}
                        className="rounded-md border px-3 py-2 text-xs"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold uppercase">
                            {item.severity}
                          </span>
                          <code>{item.code}</code>
                          {item.location ? (
                            <span className="text-muted-foreground">
                              {copy.line} {item.location.line}:
                              {item.location.column}
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-1">
                          {diagnosticCopy[item.code] ?? item.message}
                        </p>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="text-muted-foreground text-xs">
                    {copy.noDiagnostics}
                  </p>
                )}
              </div>

              <div className="mt-auto flex flex-wrap gap-2 border-t pt-3">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void copyReport()}
                >
                  <Clipboard />
                  {copy.copyReport}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={downloadReport}
                >
                  <Download />
                  {copy.downloadReport}
                </Button>
              </div>
            </>
          ) : (
            <p className="text-muted-foreground text-sm">{copy.empty}</p>
          )}
        </section>
      </div>
      <TextFileOverwriteDialog {...fileImport.overwriteDialogProps} />
    </div>
  );
}
