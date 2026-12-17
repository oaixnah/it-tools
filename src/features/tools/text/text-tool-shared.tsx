"use client";

import {
  Clipboard,
  Download,
  Eraser,
  FileUp,
  LoaderCircle,
} from "lucide-react";
import * as React from "react";
import { Button } from "@/components/ui/button";
import {
  WorkspaceCodeEditor as CodeEditor,
  WorkspaceTextarea as Textarea,
} from "@/features/tools/workspace-fields";
import type { Locale } from "@/lib/i18n/config";
import { textToolSharedCopyFor } from "@/lib/i18n/tool-copy/text-tool-shared";
import type { ToolError, ToolExecutor } from "@/lib/tools/types";
import type { StrictTextFilePolicy } from "@/lib/tools/text/file-import";
import type { TextToolRequest, TextToolResponse } from "@/lib/tools/text/types";
import { getCodeLanguage } from "../data-format/editor-language";
import { getEditorHistoryControls } from "../editor-history";
import { textWorkerExecutor } from "./worker-executor";
import {
  TextFileOverwriteDialog,
  useStrictTextFileImport,
} from "./strict-text-file-import";
import { ToolErrorAlert } from "../tool-feedback-shared";

export { copyText } from "@/lib/clipboard";
export { downloadText } from "../download-shared";

const commonTextFilePolicy = {
  extensions: [".txt", ".md", ".markdown", ".log", ".csv"],
  mimeTypes: ["text/plain", "text/markdown", "text/x-markdown", "text/csv"],
  mimePrefixes: ["text/"],
} as const satisfies StrictTextFilePolicy;

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  const copy = textToolSharedCopyFor(locale);
  if (error.code === "LIMIT_EXCEEDED") return copy.limitExceeded;
  if (error.code === "CANCELLED") return copy.cancelled;
  if (error.message.includes("binary")) return copy.binaryInput;
  if (error.message.includes("Filter")) return copy.filterRequired;
  if (error.message.includes("Search")) return copy.searchRequired;
  if (error.message.includes("prefix")) return copy.prefixRequired;
  if (error.message.includes("integer")) return copy.integerRequired;
  return copy.failed;
}

export function useTextToolExecution(
  request: TextToolRequest,
  locale: Locale,
  executor: ToolExecutor<
    TextToolRequest,
    TextToolResponse
  > = textWorkerExecutor,
) {
  const [result, setResult] = React.useState<TextToolResponse | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [processing, setProcessing] = React.useState(false);

  React.useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setProcessing(true);
      void Promise.resolve()
        .then(() => executor.execute(request, { signal: controller.signal }))
        .then((next) => {
          if (controller.signal.aborted) return;
          setProcessing(false);
          if (next.ok) {
            setResult(next.value);
            setError(null);
          } else if (next.error.code !== "CANCELLED") {
            setResult(null);
            setError(localizedError(next.error, locale));
          }
        })
        .catch(() => {
          if (controller.signal.aborted) return;
          setProcessing(false);
          setResult(null);
          setError(textToolSharedCopyFor(locale).failed);
        });
    }, 120);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [executor, locale, request]);

  return { result, error, processing };
}

export function InputPanel({
  locale,
  value,
  onChange,
  onExample,
  onImport,
  workspacePersistenceDisabled = false,
  label,
}: {
  locale: Locale;
  value: string;
  onChange: (value: string) => void;
  onExample: () => void;
  onImport?: (value: string) => void;
  workspacePersistenceDisabled?: boolean;
  label?: string;
}) {
  const t = textToolSharedCopyFor(locale);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const fileImport = useStrictTextFileImport({
    locale,
    value,
    targetLabel: label ?? t.input,
    policy: commonTextFilePolicy,
    onImport: onImport ?? onChange,
  });
  return (
    <section className="flex min-h-[360px] flex-col">
      <div className="bg-muted/35 flex min-h-10 flex-wrap items-center gap-1 border-b px-2 py-1.5">
        <span id="text-input-label" className="mr-auto text-xs font-semibold">
          {label ?? t.input}
        </span>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            fileImport.clearFileError();
            onExample();
          }}
        >
          {t.example}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => inputRef.current?.click()}
        >
          <FileUp />
          {t.upload}
        </Button>
        <input
          ref={inputRef}
          className="sr-only"
          type="file"
          accept={fileImport.accept}
          aria-label={t.upload}
          onChange={(event) => void fileImport.upload(event)}
        />
        <Button
          size="sm"
          variant="ghost"
          disabled={!value}
          onClick={() => {
            fileImport.clearFileError();
            onChange("");
          }}
        >
          <Eraser />
          {t.clear}
        </Button>
      </div>
      {fileImport.fileError ? (
        <ToolErrorAlert variant="inline">{fileImport.fileError}</ToolErrorAlert>
      ) : null}
      <CodeEditor
        ariaLabelledBy="text-input-label"
        value={value}
        onChange={(next) => {
          fileImport.clearFileError();
          onChange(next);
        }}
        workspacePersistenceDisabled={workspacePersistenceDisabled}
        language={getCodeLanguage("plain-text")}
        languageName="plain-text"
        historyControls={getEditorHistoryControls(locale)}
        className="min-h-[320px] flex-1"
      />
      <TextFileOverwriteDialog {...fileImport.overwriteDialogProps} />
    </section>
  );
}

export function OutputPanel({
  locale,
  value,
  error,
  processing,
  onCopy,
  onDownload,
  label,
}: {
  locale: Locale;
  value: string;
  error: string | null;
  processing: boolean;
  onCopy: () => void;
  onDownload: () => void;
  label?: string;
}) {
  const t = textToolSharedCopyFor(locale);
  const disabled = processing || Boolean(error) || !value;
  return (
    <section className="flex min-h-[360px] flex-col">
      <div className="bg-muted/35 flex min-h-10 items-center gap-2 border-b px-2 py-1.5">
        <span id="text-output-label" className="mr-auto text-xs font-semibold">
          {label ?? t.output}
        </span>
        {processing ? (
          <span
            role="status"
            className="text-muted-foreground flex items-center gap-1 text-[11px]"
          >
            <LoaderCircle className="size-3 animate-spin" />
            {t.processing}
          </span>
        ) : null}
        <Button size="sm" variant="ghost" disabled={disabled} onClick={onCopy}>
          <Clipboard />
          {t.copy}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          disabled={disabled}
          onClick={onDownload}
        >
          <Download />
          {t.download}
        </Button>
      </div>
      {error ? <ToolErrorAlert variant="inline">{error}</ToolErrorAlert> : null}
      <Textarea
        aria-labelledby="text-output-label"
        value={value}
        readOnly
        placeholder={t.empty}
        className="min-h-[320px] flex-1 resize-none rounded-none border-0 p-3 font-mono text-xs shadow-none focus-visible:ring-0"
        spellCheck={false}
      />
    </section>
  );
}
