"use client";

import {
  Clipboard,
  Download,
  Eraser,
  FileUp,
  Play,
  ShieldCheck,
} from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { Locale } from "@/lib/i18n/config";
import {
  textRedactorCopyFor,
  textRedactorLabelsFor,
} from "@/lib/i18n/tool-copy/text-redactor";
import { redactSensitiveData } from "@/lib/tools/sensitive-data/scan";
import {
  maximumSensitiveDataInputBytes,
  type SensitiveDataKind,
  type SensitiveDataRedactionResult,
} from "@/lib/tools/sensitive-data/types";
import type { StrictTextFilePolicy } from "@/lib/tools/text/file-import";
import {
  TextFileOverwriteDialog,
  useStrictTextFileImport,
} from "../text/strict-text-file-import";
import { copyText, downloadText } from "../text/text-tool-shared";
import { ToolErrorAlert } from "../tool-feedback-shared";

const sample = [
  "# Synthetic examples — not real secrets or personal data",
  "Authorization: Bearer demo-bearer-token-123456",
  'API_TOKEN="demo-assigned-secret-456"',
  "Owner: demo.person@example.test",
  "Card candidate: 4111 1111 1111 1111",
  "Source IP: 192.0.2.42",
].join("\n");

const filePolicy = {
  extensions: [
    ".txt",
    ".log",
    ".json",
    ".csv",
    ".tsv",
    ".env",
    ".yaml",
    ".yml",
  ],
  mimeTypes: [
    "text/plain",
    "application/json",
    "text/csv",
    "text/tab-separated-values",
    "application/yaml",
    "text/yaml",
  ],
} as const satisfies StrictTextFilePolicy;

function localizedError(code: string, locale: Locale, fallback: string) {
  const c = textRedactorCopyFor(locale);
  if (code === "EMPTY_INPUT") return c.emptyError;
  if (code === "LIMIT_EXCEEDED") return c.limitError;
  if (code === "INVALID_INPUT") return c.inputError;
  return fallback;
}

export function TextRedactor({ locale }: { locale: Locale }) {
  const c = textRedactorCopyFor(locale);
  const labels = textRedactorLabelsFor(locale);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [source, setSource] = React.useState("");
  const [result, setResult] =
    React.useState<SensitiveDataRedactionResult | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const fileImport = useStrictTextFileImport({
    locale,
    value: source,
    targetLabel: c.source,
    policy: filePolicy,
    maximumBytes: maximumSensitiveDataInputBytes,
    errorMessage: () => c.invalidFile,
    onImport: updateSource,
  });

  function updateSource(value: string) {
    setSource(value);
    setResult(null);
    setError(null);
    fileImport.clearFileError();
  }

  function run() {
    const next = redactSensitiveData(source);
    if (!next.ok) {
      setResult(null);
      setError(localizedError(next.error.code, locale, next.error.message));
      return;
    }
    setResult(next.value);
    setError(null);
  }

  async function copyOutput() {
    if (!result) return;
    await copyText(result.redactedText, locale);
  }

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-muted/20 flex flex-wrap gap-2 border-b p-3">
        <Button type="button" size="sm" onClick={run}>
          <Play />
          {c.redact}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => updateSource(sample)}
        >
          {c.loadSample}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => fileInputRef.current?.click()}
        >
          <FileUp />
          {c.upload}
        </Button>
        <input
          ref={fileInputRef}
          className="sr-only"
          type="file"
          accept={fileImport.accept}
          aria-label={c.upload}
          onChange={(event) => void fileImport.upload(event)}
        />
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => updateSource("")}
        >
          <Eraser />
          {c.reset}
        </Button>
      </div>

      <div className="space-y-1 border-b px-3 py-2 text-xs">
        <p className="flex items-start gap-2 text-emerald-700 dark:text-emerald-300">
          <ShieldCheck className="mt-0.5 size-4 shrink-0" />
          {c.privacy}
        </p>
        <p className="text-muted-foreground pl-6">{c.boundary}</p>
      </div>

      <div className="grid flex-1 lg:grid-cols-2 lg:divide-x">
        <section className="flex min-h-96 flex-col gap-3 p-3">
          <label
            htmlFor="text-redactor-source"
            className="text-xs font-semibold"
          >
            {c.source}
          </label>
          <Textarea
            id="text-redactor-source"
            value={source}
            placeholder={c.placeholder}
            className="min-h-80 flex-1 resize-none font-mono text-xs"
            spellCheck={false}
            onChange={(event) => updateSource(event.target.value)}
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
          <h2 className="text-xs font-semibold">{c.output}</h2>
          {result ? (
            <div
              className="flex flex-1 flex-col gap-4"
              data-testid="text-redactor-result"
            >
              <div className="grid grid-cols-3 gap-2">
                {[
                  [c.replacements, result.findingCount],
                  [c.inputBytes, result.inputBytes],
                  [c.outputBytes, result.outputBytes],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-md border p-2">
                    <p className="text-muted-foreground text-[11px]">{label}</p>
                    <p className="mt-1 text-lg font-semibold">{value}</p>
                  </div>
                ))}
              </div>
              {result.findingCount === 0 ? (
                <p className="text-muted-foreground text-xs">
                  {c.noReplacements}
                </p>
              ) : (
                <div className="space-y-2">
                  <p className="text-muted-foreground text-xs">{c.summary}</p>
                  <div className="flex flex-wrap gap-2">
                    {Object.entries(result.counts).map(([kind, count]) => (
                      <Badge key={kind} variant="outline">
                        {labels[kind as SensitiveDataKind]} · {count}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
              <Textarea
                id="text-redactor-output"
                aria-label={c.output}
                value={result.redactedText}
                className="min-h-64 flex-1 resize-none font-mono text-xs"
                readOnly
                spellCheck={false}
              />
              <div className="mt-auto flex flex-wrap gap-2 border-t pt-3">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void copyOutput()}
                >
                  <Clipboard />
                  {c.copy}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    downloadText(
                      result.redactedText,
                      result.fileName,
                      "text/plain;charset=utf-8",
                    );
                    toast.success(c.downloaded);
                  }}
                >
                  <Download />
                  {c.download}
                </Button>
              </div>
            </div>
          ) : (
            <p className="text-muted-foreground text-sm">{c.empty}</p>
          )}
        </section>
      </div>
      <TextFileOverwriteDialog {...fileImport.overwriteDialogProps} />
    </div>
  );
}
