"use client";

import { Clipboard, Download, FileUp, Play, Square } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";
import { useToolExecutionHistory } from "@/components/layout/tool-history-provider";
import {
  useToolPresetAdapter,
  useToolTextOutput,
} from "@/components/layout/tool-workspace-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  WorkspaceCodeEditor as CodeEditor,
  WorkspaceTextarea as Textarea,
} from "@/features/tools/workspace-fields";
import type { Locale } from "@/lib/i18n/config";
import { formatLocalizedCopy } from "@/lib/i18n/copy";
import {
  unicodeInspectorCopyFor,
  unicodeInspectorModeLabelsFor,
} from "@/lib/i18n/tool-copy/unicode-inspector";
import type {
  UnicodeToolRequest,
  UnicodeToolResponse,
} from "@/lib/tools/unicode/types";
import type { ToolExecutor } from "@/lib/tools/types";
import { getCodeLanguage } from "../data-format/editor-language";
import { getEditorHistoryControls } from "../editor-history";
import { copyText, downloadText } from "../text/text-tool-shared";
import { unicodeWorkerExecutor } from "./worker-executor";
import { ToolErrorAlert } from "../tool-feedback-shared";

type Mode = UnicodeToolRequest["kind"];

export function UnicodeInspector({
  locale,
  executor = unicodeWorkerExecutor,
}: {
  locale: Locale;
  executor?: ToolExecutor<UnicodeToolRequest, UnicodeToolResponse>;
}) {
  const copy = unicodeInspectorCopyFor(locale);
  const modeLabels = unicodeInspectorModeLabelsFor(locale);
  const [mode, setMode] = React.useState<Mode>("lookup");
  const [query, setQuery] = React.useState("U+0041");
  const [text, setText] = React.useState("safe\u00A0text\u202Ehidden");
  const [fileName, setFileName] = React.useState("");
  const [fileBytes, setFileBytes] = React.useState<Uint8Array | null>(null);
  const [result, setResult] = React.useState<UnicodeToolResponse | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [running, setRunning] = React.useState(false);
  const fileRef = React.useRef<HTMLInputElement>(null);
  const controllerRef = React.useRef<AbortController | null>(null);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();

  useToolPresetAdapter({
    kind: "unicode-inspector",
    version: 1,
    capture: () => ({ mode }),
    apply: (value) => {
      if (!value || typeof value !== "object") return false;
      const next = (value as Record<string, unknown>).mode;
      if (!["lookup", "inspect", "detect-encoding"].includes(String(next)))
        return false;
      selectMode(next as Mode);
      return true;
    },
  });
  useToolTextOutput(result ? JSON.stringify(result, null, 2) : "");

  React.useEffect(
    () =>
      registerRestore({
        kind: "unicode-inspector",
        hasContent: () => Boolean(query || text || result),
        restore: (snapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "unicode-inspector" ||
            !snapshot.state ||
            typeof snapshot.state !== "object"
          )
            return;
          const state = snapshot.state as Record<string, unknown>;
          if (
            ["lookup", "inspect", "detect-encoding"].includes(
              String(state.mode),
            )
          )
            setMode(state.mode as Mode);
          if (typeof state.query === "string") setQuery(state.query);
          if (typeof state.text === "string") setText(state.text);
          if (typeof state.fileName === "string") setFileName(state.fileName);
          if (state.result && typeof state.result === "object")
            setResult(state.result as UnicodeToolResponse);
        },
      }),
    [query, registerRestore, result, text],
  );

  function selectMode(next: Mode) {
    setMode(next);
    setResult(null);
    setError(null);
  }

  async function run() {
    let request: UnicodeToolRequest;
    if (mode === "lookup") request = { kind: mode, query, limit: 100 };
    else if (mode === "inspect") request = { kind: mode, text };
    else {
      if (!fileBytes) {
        setError(copy.fileRequired);
        return;
      }
      request = { kind: mode, bytes: new Uint8Array(fileBytes), fileName };
    }
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setRunning(true);
    setError(null);
    const startedAt = Date.now();
    const next = await executor.execute(request, { signal: controller.signal });
    if (controller.signal.aborted) return;
    setRunning(false);
    if (!next.ok) {
      setResult(null);
      setError(next.error.message);
      return;
    }
    setResult(next.value);
    const historyInput =
      request.kind === "detect-encoding"
        ? {
            kind: request.kind,
            fileName,
            byteLength: fileBytes?.byteLength ?? 0,
          }
        : request;
    await recordSuccess({
      action: request.kind === "lookup" ? "query" : "analyze",
      startedAt,
      input: historyInput,
      output: next.value,
      detail:
        request.kind === "detect-encoding"
          ? `${fileName} · ${(fileBytes?.byteLength ?? 0).toLocaleString()} bytes`
          : request.kind === "lookup"
            ? query
            : `${Array.from(text).length.toLocaleString()} characters`,
      snapshot: {
        version: 1,
        kind: "unicode-inspector",
        state: { mode, query, text, fileName, result: next.value },
      },
    });
  }

  async function upload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      setFileBytes(new Uint8Array(await file.arrayBuffer()));
      setFileName(file.name);
      setResult(null);
      setError(null);
    } catch {
      toast.error(copy.fileReadError);
    }
  }

  const report = result ? JSON.stringify(result, null, 2) : "";

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-card flex flex-wrap items-center gap-2 border-b p-2">
        {(
          [
            ["lookup", modeLabels.lookup],
            ["inspect", modeLabels.inspect],
            ["detect-encoding", modeLabels["detect-encoding"]],
          ] as const
        ).map(([value, label]) => (
          <Button
            key={value}
            size="sm"
            variant={mode === value ? "secondary" : "outline"}
            aria-pressed={mode === value}
            onClick={() => selectMode(value)}
          >
            {label}
          </Button>
        ))}
      </div>
      <div className="bg-muted/20 flex flex-wrap items-center gap-2 border-b p-3">
        {mode === "lookup" ? (
          <Input
            aria-label={copy.queryAria}
            className="min-w-64 flex-1 px-3 text-sm"
            controlSize="sm"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setResult(null);
            }}
            placeholder={copy.queryPlaceholder}
          />
        ) : null}
        {mode === "detect-encoding" ? (
          <>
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
              type="file"
              className="sr-only"
              aria-label={copy.uploadAria}
              onChange={(event) => void upload(event)}
            />
            <span className="text-muted-foreground text-xs">
              {fileName || copy.noFileSelected}
              {fileBytes
                ? ` · ${fileBytes.byteLength.toLocaleString()} bytes`
                : ""}
            </span>
          </>
        ) : null}
        <Button
          size="sm"
          disabled={running || (mode === "detect-encoding" && !fileBytes)}
          onClick={() => void run()}
        >
          <Play />
          {mode === "lookup" ? copy.lookupAction : copy.analyzeAction}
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
        <Button
          size="sm"
          variant="ghost"
          disabled={!result}
          onClick={() => void copyText(report, locale)}
        >
          <Clipboard />
          {copy.copyReport}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          disabled={!result}
          onClick={() =>
            downloadText(report, "unicode-report.json", "application/json")
          }
        >
          <Download />
          {copy.downloadReport}
        </Button>
      </div>
      {error ? <ToolErrorAlert variant="inline">{error}</ToolErrorAlert> : null}
      {mode === "inspect" ? (
        <section className="border-b p-3">
          <span
            id="unicode-inspect-input-label"
            className="mb-2 block text-xs font-semibold"
          >
            {copy.textToInspect}
          </span>
          <CodeEditor
            ariaLabelledBy="unicode-inspect-input-label"
            className="min-h-40 w-full font-mono text-sm"
            value={text}
            language={getCodeLanguage("plain-text")}
            languageName="plain-text"
            historyControls={getEditorHistoryControls(locale)}
            onChange={(value) => {
              setText(value);
              setResult(null);
            }}
          />
        </section>
      ) : null}
      <section
        aria-label={copy.resultsAria}
        className="flex-1 overflow-auto p-3"
      >
        {!result ? (
          <p className="text-muted-foreground text-sm">{copy.resultsEmpty}</p>
        ) : null}
        {result?.kind === "lookup" ? (
          <div className="space-y-3">
            <p className="text-muted-foreground text-xs">
              {formatLocalizedCopy(copy.lookupCount, {
                version: result.unicodeVersion,
                count: result.results.length,
              })}
            </p>
            {result.results.length === 0 ? (
              <p className="text-sm">{copy.noMatches}</p>
            ) : null}
            <div className="grid gap-3 xl:grid-cols-2">
              {result.results.map((item) => (
                <article
                  key={item.codePoint}
                  className="bg-card grid grid-cols-[5rem_1fr] gap-x-3 gap-y-1 rounded border p-3 text-xs"
                >
                  <div
                    className="row-span-6 flex min-h-20 items-center justify-center overflow-hidden text-4xl"
                    title={item.name}
                  >
                    {item.character}
                  </div>
                  <h2 className="font-semibold">
                    {item.code} · {item.name}
                  </h2>
                  <p>
                    {item.category} · {item.script} · {item.block}
                  </p>
                  <p>
                    {copy.bidi}: {item.bidiClass}
                  </p>
                  <p>
                    UTF-8: {item.utf8 || "—"} · UTF-16: {item.utf16}
                  </p>
                  <p>
                    {item.htmlEscape} · {item.cssEscape} ·{" "}
                    {item.javascriptEscape}
                  </p>
                  {item.aliases.length ? (
                    <p>
                      {copy.aliases}: {item.aliases.join(", ")}
                    </p>
                  ) : null}
                </article>
              ))}
            </div>
          </div>
        ) : null}
        {result?.kind === "inspect" ? (
          <div className="space-y-3">
            <p className="text-sm">
              {copy.found} {result.totalFindings.toLocaleString()} ·{" "}
              <span className="text-red-600">
                {copy.highRisk} {result.counts.high}
              </span>{" "}
              ·{" "}
              <span className="text-amber-600">
                {copy.mediumRisk} {result.counts.medium}
              </span>{" "}
              · {copy.infoRisk} {result.counts.info}
            </p>
            {result.truncated ? (
              <p role="status" className="text-xs text-amber-700">
                {copy.truncated}
              </p>
            ) : null}
            <label
              className="block text-xs font-semibold"
              htmlFor="unicode-escaped-text"
            >
              {copy.visibleEscapedText}
            </label>
            <Textarea
              id="unicode-escaped-text"
              aria-label={copy.visibleEscapedText}
              className="bg-muted/20 min-h-28 w-full font-mono text-sm"
              value={result.escapedText}
              readOnly
            />
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-xs">
                <thead>
                  <tr className="border-b">
                    <th className="p-2">{copy.position}</th>
                    <th className="p-2">{copy.character}</th>
                    <th className="p-2">{copy.risk}</th>
                    <th className="p-2">{copy.reason}</th>
                  </tr>
                </thead>
                <tbody>
                  {result.findings.map((finding) => (
                    <tr
                      key={`${finding.utf16Offset}-${finding.code}`}
                      className="border-b"
                    >
                      <td className="p-2">
                        {finding.line}:{finding.column} · UTF-16{" "}
                        {finding.utf16Offset} · CP {finding.codePointIndex}
                      </td>
                      <td className="p-2 font-mono">
                        {finding.code} {finding.name}
                      </td>
                      <td className="p-2">{finding.risk}</td>
                      <td className="p-2">{finding.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}
        {result?.kind === "detect-encoding" ? (
          <div className="space-y-4 text-sm">
            <div className="bg-card rounded border p-3">
              <h2 className="font-semibold">{result.fileName}</h2>
              <p>
                {result.byteLength.toLocaleString()} bytes · BOM:{" "}
                {result.bom ?? copy.bomNone} · UTF-8:{" "}
                {result.strictUtf8
                  ? copy.strictUtf8Valid
                  : copy.strictUtf8Invalid}
              </p>
            </div>
            <div>
              <h2 className="mb-2 font-semibold">{copy.candidates}</h2>
              <ol className="space-y-1">
                {result.candidates.map((candidate) => (
                  <li
                    key={`${candidate.name}-${candidate.confidence}`}
                    className="bg-muted/20 rounded border px-3 py-2"
                  >
                    {candidate.name} · {candidate.confidence}%
                    {candidate.language ? ` · ${candidate.language}` : ""}
                  </li>
                ))}
              </ol>
            </div>
            {result.warnings.length ? (
              <div
                role="status"
                className="rounded border border-amber-400/50 bg-amber-50 p-3 text-xs text-amber-900 dark:bg-amber-950/30 dark:text-amber-200"
              >
                {result.warnings.map((warning) => (
                  <p key={warning}>{warning}</p>
                ))}
              </div>
            ) : null}
            <div>
              <h2 className="mb-2 font-semibold">{copy.hexPreview}</h2>
              <pre className="bg-muted/30 overflow-wrap-anywhere rounded border p-3 text-xs whitespace-pre-wrap">
                {result.hexPreview}
              </pre>
            </div>
          </div>
        ) : null}
      </section>
    </div>
  );
}
