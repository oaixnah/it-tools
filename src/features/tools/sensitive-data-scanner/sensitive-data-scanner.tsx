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
  maximumSensitiveDataInputBytes,
  type SensitiveDataKind,
  type SensitiveDataScanReport,
} from "@/lib/tools/sensitive-data/types";
import type { StrictTextFilePolicy } from "@/lib/tools/text/file-import";
import type { ToolExecutionResult } from "@/lib/tools/types";
import {
  TextFileOverwriteDialog,
  useStrictTextFileImport,
} from "../text/strict-text-file-import";
import { copyText, downloadText } from "../text/text-tool-shared";

export const maximumVisibleSensitiveDataFindings = 500;

interface ScannerResult {
  report: SensitiveDataScanReport;
  reportJson: string;
  fileName: string;
}

export interface SensitiveDataScannerCopy {
  scan: string;
  loadSample: string;
  upload: string;
  reset: string;
  source: string;
  placeholder: string;
  privacy: string;
  boundary: string;
  results: string;
  noFindings: string;
  empty: string;
  line: string;
  rule: string;
  showing: string;
  truncated: string;
  copy: string;
  download: string;
  copyFailed: string;
  downloaded: string;
  emptyError: string;
  inputError: string;
  limitError: string;
  invalidFile: string;
}

interface SensitiveDataScannerProps {
  locale: Locale;
  copy: SensitiveDataScannerCopy;
  sample: string;
  sourceId: string;
  resultTestId: string;
  filePolicy: StrictTextFilePolicy;
  labels: Partial<Record<SensitiveDataKind, Record<Locale, string>>>;
  scan: (source: unknown) => ToolExecutionResult<ScannerResult>;
  metrics: (
    report: SensitiveDataScanReport,
  ) => ReadonlyArray<readonly [string, number]>;
}

function localizedError(
  copy: SensitiveDataScannerCopy,
  code: string,
  fallback: string,
  path?: string,
) {
  if (code === "EMPTY_INPUT") return copy.emptyError;
  if (code === "LIMIT_EXCEEDED" && path !== "output") return copy.limitError;
  if (code === "INVALID_INPUT") return copy.inputError;
  return fallback;
}

export function SensitiveDataScanner({
  locale,
  copy,
  sample,
  sourceId,
  resultTestId,
  filePolicy,
  labels,
  scan,
  metrics,
}: SensitiveDataScannerProps) {
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [source, setSource] = React.useState("");
  const [result, setResult] = React.useState<ScannerResult | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const fileImport = useStrictTextFileImport({
    locale,
    value: source,
    targetLabel: copy.source,
    policy: filePolicy,
    maximumBytes: maximumSensitiveDataInputBytes,
    errorMessage: () => copy.invalidFile,
    onImport: updateSource,
  });

  function updateSource(value: string) {
    setSource(value);
    setResult(null);
    setError(null);
    fileImport.clearFileError();
  }

  function run() {
    const next = scan(source);
    if (!next.ok) {
      setResult(null);
      setError(
        localizedError(
          copy,
          next.error.code,
          next.error.message,
          next.error.path,
        ),
      );
      return;
    }
    setResult(next.value);
    setError(null);
  }

  async function copyReport() {
    if (!result) return;
    try {
      await copyText(result.reportJson, locale);
    } catch {
      toast.error(copy.copyFailed);
    }
  }

  const findings =
    result?.report.findings.slice(0, maximumVisibleSensitiveDataFindings) ?? [];

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-muted/20 flex flex-wrap gap-2 border-b p-3">
        <Button type="button" size="sm" onClick={run}>
          <Play />
          {copy.scan}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => updateSource(sample)}
        >
          {copy.loadSample}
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
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => updateSource("")}
        >
          <Eraser />
          {copy.reset}
        </Button>
      </div>

      <div className="space-y-1 border-b px-3 py-2 text-xs">
        <p className="flex items-start gap-2 text-emerald-700 dark:text-emerald-300">
          <ShieldCheck className="mt-0.5 size-4 shrink-0" />
          {copy.privacy}
        </p>
        <p className="text-muted-foreground pl-6">{copy.boundary}</p>
      </div>

      <div className="grid flex-1 lg:grid-cols-2 lg:divide-x">
        <section className="flex min-h-96 flex-col gap-3 p-3">
          <label htmlFor={sourceId} className="text-xs font-semibold">
            {copy.source}
          </label>
          <Textarea
            id={sourceId}
            value={source}
            placeholder={copy.placeholder}
            className="min-h-80 flex-1 resize-none font-mono text-xs"
            spellCheck={false}
            onChange={(event) => updateSource(event.target.value)}
          />
          {fileImport.fileError ? (
            <p
              role="alert"
              className="border-destructive/40 bg-destructive/5 text-destructive rounded-md border p-3 text-xs"
            >
              {fileImport.fileError}
            </p>
          ) : null}
          {error ? (
            <p
              role="alert"
              className="border-destructive/40 bg-destructive/5 text-destructive rounded-md border p-3 text-xs"
            >
              {error}
            </p>
          ) : null}
        </section>

        <section className="flex min-h-96 flex-col gap-4 p-3">
          <h2 className="text-xs font-semibold">{copy.results}</h2>
          {result ? (
            <div
              className="flex flex-1 flex-col gap-4"
              data-testid={resultTestId}
            >
              <div className="grid grid-cols-3 gap-2">
                {metrics(result.report).map(([label, value]) => (
                  <div key={label} className="rounded-md border p-2">
                    <p className="text-muted-foreground text-[11px]">{label}</p>
                    <p className="mt-1 text-lg font-semibold">{value}</p>
                  </div>
                ))}
              </div>
              {findings.length ? (
                <ol className="divide-y rounded-md border">
                  {findings.map((finding) => (
                    <li
                      key={finding.id}
                      className="space-y-1 px-3 py-2 text-xs"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold">
                          {labels[finding.kind]?.[locale] ?? finding.kind}
                        </span>
                        <Badge variant="outline">{finding.confidence}</Badge>
                        <span className="text-muted-foreground">
                          {copy.line} {finding.startLine}:{finding.startColumn}–
                          {finding.endLine}:{finding.endColumn}
                        </span>
                      </div>
                      <p className="text-muted-foreground">
                        {copy.rule}: <code>{finding.rule}</code>
                      </p>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-muted-foreground rounded-md border p-3 text-sm">
                  {copy.noFindings}
                </p>
              )}
              {result.report.findingCount >
              maximumVisibleSensitiveDataFindings ? (
                <p className="text-muted-foreground text-xs">{copy.showing}</p>
              ) : null}
              {result.report.truncated ? (
                <p className="text-xs text-amber-700 dark:text-amber-300">
                  {copy.truncated}
                </p>
              ) : null}
              <div className="mt-auto flex flex-wrap gap-2 border-t pt-3">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void copyReport()}
                >
                  <Clipboard />
                  {copy.copy}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    downloadText(
                      result.reportJson,
                      result.fileName,
                      "application/json;charset=utf-8",
                    );
                    toast.success(copy.downloaded);
                  }}
                >
                  <Download />
                  {copy.download}
                </Button>
              </div>
            </div>
          ) : (
            <p className="text-muted-foreground text-sm">{copy.empty}</p>
          )}
        </section>
      </div>
      <TextFileOverwriteDialog {...fileImport.overwriteDialogProps} />
    </div>
  );
}
