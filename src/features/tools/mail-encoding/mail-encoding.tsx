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
import { toast } from "sonner";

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
import {
  WorkspaceCodeEditor as CodeEditor,
  WorkspaceTextarea as Textarea,
} from "@/features/tools/workspace-fields";
import type { Locale } from "@/lib/i18n/config";
import { mailEncodingCopyFor } from "@/lib/i18n/tool-copy/mail-encoding";
import {
  bytesFromSnapshot,
  bytesToSnapshot,
} from "@/lib/tools/encoding/transform";
import type {
  EncodingRequest,
  EncodingResponse,
  MailEncodingFormat,
  MimeWordEncoding,
} from "@/lib/tools/encoding/types";
import type { ToolExecutor } from "@/lib/tools/types";
import { getCodeLanguage } from "../data-format/editor-language";
import { getEditorHistoryControls } from "../editor-history";
import {
  downloadEncodingResult,
  formatBytes,
  restoreResponse,
  serializeResponse,
} from "../encoding/shared";
import { encodingWorkerExecutor } from "../encoding/worker-executor";
import { copyText } from "../text/text-tool-shared";
import { ToolErrorAlert } from "../tool-feedback-shared";

const formats: MailEncodingFormat[] = ["quoted-printable", "mime-header"];

export function MailEncoding({
  locale,
  executor = encodingWorkerExecutor,
}: {
  locale: Locale;
  executor?: ToolExecutor<EncodingRequest, EncodingResponse>;
}) {
  const copy = mailEncodingCopyFor(locale);
  const [format, setFormat] =
    React.useState<MailEncodingFormat>("quoted-printable");
  const [operation, setOperation] = React.useState<"encode" | "decode">(
    "encode",
  );
  const [mimeEncoding, setMimeEncoding] = React.useState<MimeWordEncoding>("q");
  const [compatible, setCompatible] = React.useState(false);
  const [source, setSource] = React.useState("Subject: 你好，世界");
  const [fileName, setFileName] = React.useState("");
  const [fileBytes, setFileBytes] = React.useState<Uint8Array | null>(null);
  const [result, setResult] = React.useState<Extract<
    EncodingResponse,
    { kind: "mail" }
  > | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [running, setRunning] = React.useState(false);
  const fileRef = React.useRef<HTMLInputElement>(null);
  const controllerRef = React.useRef<AbortController | null>(null);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();

  useToolPresetAdapter({
    kind: "mail-encoding",
    version: 1,
    capture: () => ({ format, operation, mimeEncoding, compatible }),
    apply: (value) => {
      if (!value || typeof value !== "object") return false;
      const next = value as Record<string, unknown>;
      if (
        !formats.includes(next.format as MailEncodingFormat) ||
        (next.operation !== "encode" && next.operation !== "decode") ||
        (next.mimeEncoding !== "q" && next.mimeEncoding !== "b")
      )
        return false;
      setFormat(next.format as MailEncodingFormat);
      setOperation(next.operation);
      setMimeEncoding(next.mimeEncoding);
      if (typeof next.compatible === "boolean") setCompatible(next.compatible);
      return true;
    },
  });

  React.useEffect(
    () =>
      registerRestore({
        kind: "mail-encoding",
        hasContent: () => Boolean(source || fileBytes || result),
        restore: (snapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "mail-encoding" ||
            !snapshot.state ||
            typeof snapshot.state !== "object"
          )
            return;
          const state = snapshot.state as Record<string, unknown>;
          if (formats.includes(state.format as MailEncodingFormat))
            setFormat(state.format as MailEncodingFormat);
          if (state.operation === "encode" || state.operation === "decode")
            setOperation(state.operation);
          if (state.mimeEncoding === "q" || state.mimeEncoding === "b")
            setMimeEncoding(state.mimeEncoding);
          if (typeof state.compatible === "boolean")
            setCompatible(state.compatible);
          if (typeof state.source === "string") setSource(state.source);
          if (typeof state.fileName === "string") setFileName(state.fileName);
          if (typeof state.fileBytes === "string")
            setFileBytes(bytesFromSnapshot(state.fileBytes));
          else setFileBytes(null);
          const restored = restoreResponse(state.result);
          setResult(restored?.kind === "mail" ? restored : null);
        },
      }),
    [fileBytes, registerRestore, result, source],
  );

  function resetResult() {
    setResult(null);
    setError(null);
  }

  async function run() {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    const request: EncodingRequest = {
      kind: "mail",
      format,
      operation,
      text: operation === "decode" || !fileBytes ? source : undefined,
      bytes:
        format === "quoted-printable" && operation === "encode" && fileBytes
          ? new Uint8Array(fileBytes)
          : undefined,
      sourceName: fileName || undefined,
      compatible,
      mimeEncoding,
    };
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
    if (next.value.kind !== "mail") return;
    setResult(next.value);
    await recordSuccess({
      action: operation,
      startedAt,
      input: {
        ...request,
        bytes: request.bytes
          ? `[${request.bytes.byteLength} bytes]`
          : undefined,
      },
      output: {
        ...next.value,
        bytes: next.value.bytes
          ? `[${next.value.bytes.byteLength} bytes]`
          : undefined,
      },
      detail: `${format === "quoted-printable" ? "Quoted-printable" : `MIME ${mimeEncoding.toUpperCase()}`} · ${formatBytes(next.value.stats.inputBytes)}`,
      snapshot: {
        version: 1,
        kind: "mail-encoding",
        state: {
          format,
          operation,
          mimeEncoding,
          compatible,
          source,
          fileName,
          fileBytes: fileBytes ? bytesToSnapshot(fileBytes) : undefined,
          result: serializeResponse(next.value),
        },
      },
    });
  }

  async function upload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      if (format === "quoted-printable" && operation === "encode") {
        setFileBytes(new Uint8Array(await file.arrayBuffer()));
        setFileName(file.name);
      } else {
        setSource(await file.text());
        setFileBytes(null);
        setFileName(file.name);
      }
      resetResult();
    } catch {
      toast.error(copy.fileReadError);
    }
  }

  function clear() {
    controllerRef.current?.abort();
    setSource("");
    setFileBytes(null);
    setFileName("");
    setResult(null);
    setError(null);
    setRunning(false);
  }

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-card flex flex-wrap items-center gap-2 border-b p-2">
        {formats.map((item) => (
          <Button
            key={item}
            size="sm"
            variant={format === item ? "secondary" : "outline"}
            aria-pressed={format === item}
            onClick={() => {
              setFormat(item);
              setFileBytes(null);
              setFileName("");
              resetResult();
            }}
          >
            {item === "quoted-printable" ? "Quoted-printable" : "MIME Header"}
          </Button>
        ))}
      </div>
      <div className="bg-muted/20 flex flex-wrap items-center gap-3 border-b p-3 text-sm">
        <label className="inline-flex items-center gap-2">
          <span className="shrink-0">{copy.operation}</span>
          <Select
            value={operation}
            onValueChange={(value) => {
              setOperation(value as typeof operation);
              setFileBytes(null);
              setFileName("");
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
        {format === "mime-header" && operation === "encode" ? (
          <label className="inline-flex items-center gap-2">
            <span className="shrink-0">{copy.transferEncoding}</span>
            <Select
              value={mimeEncoding}
              onValueChange={(value) => {
                setMimeEncoding(value as MimeWordEncoding);
                resetResult();
              }}
            >
              <SelectTrigger
                aria-label={copy.transferEncoding}
                controlSize="sm"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="q">Q</SelectItem>
                <SelectItem value="b">B</SelectItem>
              </SelectContent>
            </Select>
          </label>
        ) : null}
        {operation === "decode" ? (
          <label className={compactCheckboxLabelClasses}>
            <Checkbox
              aria-label={copy.compatible}
              checked={compatible}
              onCheckedChange={(checked) => setCompatible(checked === true)}
            />
            <span>{copy.compatible}</span>
          </label>
        ) : null}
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
          aria-label={copy.chooseInputFile}
          onChange={(event) => void upload(event)}
        />
        <Button
          size="sm"
          disabled={running || (!source && !fileBytes)}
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
      {fileBytes ? (
        <p className="border-b px-3 py-2 text-xs">
          {fileName} · {formatBytes(fileBytes.byteLength)}
        </p>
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
        <section className="flex min-h-96 min-w-0 flex-col p-3">
          <label
            id="mail-encoding-input-label"
            htmlFor={fileBytes ? "mail-encoding-input" : undefined}
            className="mb-2 text-xs font-semibold"
          >
            {copy.input}
          </label>
          {fileBytes ? (
            <Textarea
              id="mail-encoding-input"
              aria-label={copy.input}
              className="min-h-72 flex-1 resize-none font-mono text-sm"
              value={source}
              disabled
              onChange={(event) => {
                setSource(event.target.value);
                setFileBytes(null);
                setFileName("");
                resetResult();
              }}
              placeholder={copy.binaryFileSelected}
            />
          ) : (
            <CodeEditor
              ariaLabelledBy="mail-encoding-input-label"
              className="min-h-72 flex-1"
              value={source}
              language={getCodeLanguage("plain-text")}
              languageName="plain-text"
              historyControls={getEditorHistoryControls(locale)}
              onChange={(value) => {
                setSource(value);
                setFileBytes(null);
                setFileName("");
                resetResult();
              }}
            />
          )}
        </section>
        <section className="flex min-h-96 min-w-0 flex-col p-3">
          <div className="mb-2 flex items-center gap-1">
            <label
              htmlFor="mail-encoding-output"
              className="mr-auto text-xs font-semibold"
            >
              {result?.binary ? copy.hexPreview : copy.output}
            </label>
            <Button
              size="sm"
              variant="ghost"
              disabled={!result || result.binary}
              onClick={() => result && void copyText(result.text, locale)}
            >
              <Clipboard />
              {copy.copy}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={!result}
              onClick={() => result && downloadEncodingResult(result)}
            >
              <Download />
              {copy.download}
            </Button>
          </div>
          <Textarea
            id="mail-encoding-output"
            aria-label={result?.binary ? copy.hexPreview : copy.output}
            className="bg-muted/20 min-h-72 flex-1 resize-none font-mono text-sm"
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
    </div>
  );
}
