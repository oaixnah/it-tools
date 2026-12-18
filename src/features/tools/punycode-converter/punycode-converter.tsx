"use client";

import {
  Clipboard,
  Download,
  FileUp,
  Play,
  Square,
  Trash2,
} from "lucide-react";
import * as React from "react";

import { useToolExecutionHistory } from "@/components/layout/tool-history-provider";
import { useToolPresetAdapter } from "@/components/layout/tool-workspace-provider";
import { Button } from "@/components/ui/button";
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
import { formatLocalizedCopy } from "@/lib/i18n/copy";
import { punycodeConverterCopyFor } from "@/lib/i18n/tool-copy/punycode-converter";
import type {
  EncodingRequest,
  EncodingResponse,
} from "@/lib/tools/encoding/types";
import type { ToolExecutor } from "@/lib/tools/types";
import type { StrictTextFilePolicy } from "@/lib/tools/text/file-import";
import { downloadText } from "../download-shared";
import { encodingWorkerExecutor } from "../encoding/worker-executor";
import { formatBytes } from "../encoding/shared";
import { getCodeLanguage } from "../data-format/editor-language";
import { getEditorHistoryControls } from "../editor-history";
import {
  TextFileOverwriteDialog,
  useStrictTextFileImport,
} from "../text/strict-text-file-import";
import { copyText } from "../text/text-tool-shared";
import { ToolErrorAlert } from "../tool-feedback-shared";

const punycodeTextFilePolicy = {
  extensions: [".txt", ".csv", ".tsv", ".url", ".uri", ".idn"],
  mimeTypes: [
    "text/plain",
    "text/csv",
    "text/tab-separated-values",
    "text/uri-list",
  ],
  mimePrefixes: ["text/"],
} as const satisfies StrictTextFilePolicy;

export function PunycodeConverter({
  locale,
  executor = encodingWorkerExecutor,
}: {
  locale: Locale;
  executor?: ToolExecutor<EncodingRequest, EncodingResponse>;
}) {
  const copy = punycodeConverterCopyFor(locale);
  const [operation, setOperation] = React.useState<"encode" | "decode">(
    "encode",
  );
  const [source, setSource] = React.useState("");
  const [sourceWasImported, setSourceWasImported] = React.useState(false);
  const [result, setResult] = React.useState<Extract<
    EncodingResponse,
    { kind: "punycode" }
  > | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [running, setRunning] = React.useState(false);
  const fileRef = React.useRef<HTMLInputElement>(null);
  const controllerRef = React.useRef<AbortController | null>(null);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  const sourceLabel = copy.sourceLabel;
  const fileImport = useStrictTextFileImport({
    locale,
    value: source,
    targetLabel: sourceLabel,
    policy: punycodeTextFilePolicy,
    onImport: (value) => {
      setSource(value);
      setSourceWasImported(true);
      resetResult();
    },
  });

  useToolPresetAdapter({
    kind: "punycode-converter",
    version: 1,
    capture: () => ({ operation }),
    apply: (value) => {
      if (!value || typeof value !== "object") return false;
      const next = (value as Record<string, unknown>).operation;
      if (next !== "encode" && next !== "decode") return false;
      setOperation(next);
      return true;
    },
  });

  React.useEffect(
    () =>
      registerRestore({
        kind: "punycode-converter",
        hasContent: () => Boolean(source || result),
        restore: (snapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "punycode-converter" ||
            !snapshot.state ||
            typeof snapshot.state !== "object"
          )
            return;
          const state = snapshot.state as Record<string, unknown>;
          if (state.operation === "encode" || state.operation === "decode")
            setOperation(state.operation);
          if (typeof state.source === "string") setSource(state.source);
          setSourceWasImported(false);
          const restored = state.result as EncodingResponse | undefined;
          setResult(restored?.kind === "punycode" ? restored : null);
        },
      }),
    [registerRestore, result, source],
  );

  function resetResult() {
    setResult(null);
    setError(null);
  }

  async function run() {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setRunning(true);
    setError(null);
    const startedAt = Date.now();
    const request: EncodingRequest = {
      kind: "punycode",
      operation,
      text: source,
    };
    const next = await executor.execute(request, { signal: controller.signal });
    if (controller.signal.aborted) return;
    setRunning(false);
    if (!next.ok) {
      setResult(null);
      setError(next.error.message);
      return;
    }
    if (next.value.kind !== "punycode") return;
    setResult(next.value);
    if (sourceWasImported) return;
    await recordSuccess({
      action: operation,
      startedAt,
      input: request,
      output: next.value,
      detail: `${formatLocalizedCopy(copy.labelCount, { count: next.value.labels.length })} · ${formatBytes(next.value.stats.inputBytes)}`,
      snapshot: {
        version: 1,
        kind: "punycode-converter",
        state: { operation, source, result: next.value },
      },
    });
  }

  function clear() {
    controllerRef.current?.abort();
    fileImport.clearFileError();
    setSource("");
    setSourceWasImported(false);
    setResult(null);
    setError(null);
    setRunning(false);
  }

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-muted/20 flex flex-wrap items-center gap-3 border-b p-3 text-sm">
        <label className="inline-flex items-center gap-2">
          <span className="shrink-0">{copy.operation}</span>
          <Select
            value={operation}
            onValueChange={(value) => {
              setOperation(value as typeof operation);
              resetResult();
            }}
          >
            <SelectTrigger aria-label={copy.operation} controlSize="sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="encode">{copy.encode}</SelectItem>
              <SelectItem value="decode">{copy.decode}</SelectItem>
            </SelectContent>
          </Select>
        </label>
        <Button
          size="sm"
          variant="outline"
          onClick={() => fileRef.current?.click()}
        >
          <FileUp />
          {copy.chooseFile}
        </Button>
        <input
          ref={fileRef}
          className="sr-only"
          type="file"
          accept={fileImport.accept}
          aria-label={copy.chooseInputFile}
          onChange={(event) => void fileImport.upload(event)}
        />
        <Button
          size="sm"
          disabled={running || !source}
          onClick={() => void run()}
        >
          <Play />
          {operation === "encode" ? copy.encode : copy.decode}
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
        <Button size="sm" variant="ghost" onClick={clear}>
          <Trash2 />
          {copy.clear}
        </Button>
      </div>
      <p className="border-b px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
        {copy.notice}
      </p>
      {fileImport.fileError ? (
        <ToolErrorAlert variant="inline">{fileImport.fileError}</ToolErrorAlert>
      ) : null}
      {error ? <ToolErrorAlert variant="inline">{error}</ToolErrorAlert> : null}
      {result?.warnings.map((warning) => (
        <p
          key={warning}
          className="border-b px-3 py-2 text-xs text-amber-700 dark:text-amber-300"
        >
          {warning}
        </p>
      ))}
      <div className="grid flex-1 lg:grid-cols-2 lg:divide-x">
        <section className="flex min-h-80 min-w-0 flex-col p-3">
          <label
            id="punycode-input-label"
            className="mb-2 text-xs font-semibold"
          >
            {copy.sourceLabel}
          </label>
          <CodeEditor
            ariaLabelledBy="punycode-input-label"
            className="min-h-64 flex-1"
            value={source}
            onChange={(next) => {
              fileImport.clearFileError();
              setSource(next);
              setSourceWasImported(false);
              resetResult();
            }}
            workspacePersistenceDisabled={sourceWasImported}
            language={getCodeLanguage("plain-text")}
            languageName="plain-text"
            historyControls={getEditorHistoryControls(locale)}
          />
        </section>
        <section className="flex min-h-80 min-w-0 flex-col p-3">
          <div className="mb-2 flex items-center gap-1">
            <label
              htmlFor="punycode-output"
              className="mr-auto text-xs font-semibold"
            >
              {copy.output}
            </label>
            <Button
              size="sm"
              variant="ghost"
              disabled={!result}
              onClick={() => result && void copyText(result.text, locale)}
            >
              <Clipboard />
              {copy.copy}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={!result}
              onClick={() =>
                result && downloadText(result.text, "punycode-result.txt")
              }
            >
              <Download />
              {copy.download}
            </Button>
          </div>
          <Textarea
            id="punycode-output"
            aria-label={copy.output}
            className="bg-muted/20 min-h-64 flex-1 resize-none font-mono text-sm"
            readOnly
            value={result?.text ?? ""}
          />
          {result ? (
            <p className="text-muted-foreground mt-2 text-xs">
              {formatBytes(result.stats.inputBytes)} →{" "}
              {formatBytes(result.stats.outputBytes)}
            </p>
          ) : null}
        </section>
      </div>
      {result ? (
        <section className="border-t p-3">
          <h2 className="mb-2 text-sm font-semibold">{copy.labelMapping}</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-muted-foreground">
                <tr>
                  <th className="px-2 py-1">{copy.input}</th>
                  <th className="px-2 py-1">{copy.output}</th>
                  <th className="px-2 py-1">ACE</th>
                  <th className="px-2 py-1">{copy.bytes}</th>
                </tr>
              </thead>
              <tbody>
                {result.labels.map((label, index) => (
                  <tr key={`${label.input}-${index}`} className="border-t">
                    <td className="px-2 py-1 font-mono">{label.input}</td>
                    <td className="px-2 py-1 font-mono">{label.output}</td>
                    <td className="px-2 py-1">
                      {label.ace ? copy.yes : copy.no}
                    </td>
                    <td className="px-2 py-1">{label.asciiBytes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
      <TextFileOverwriteDialog {...fileImport.overwriteDialogProps} />
    </div>
  );
}
