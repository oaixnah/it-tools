"use client";

import {
  Clipboard,
  Download,
  Eraser,
  Eye,
  FileJson2,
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
import { formatLocalizedCopy } from "@/lib/i18n/copy";
import {
  svgSanitizerCopyFor,
  svgSanitizerErrorCopyFor,
  type SvgSanitizerCopy,
} from "@/lib/i18n/tool-copy/svg-sanitizer";
import { sanitizeSvg } from "@/lib/tools/svg-safety/sanitize";
import { svgTextFilePolicy } from "@/lib/tools/svg-safety/file-import";
import {
  maximumSvgDiagnostics,
  maximumSvgInputBytes,
  type SanitizedSvg,
} from "@/lib/tools/svg-safety/types";
import type { ToolError } from "@/lib/tools/types";
import {
  strictTextFileErrorMessage,
  TextFileOverwriteDialog,
  useStrictTextFileImport,
} from "../text/strict-text-file-import";
import { copyText, downloadText } from "../text/text-tool-shared";
import { ToolErrorAlert } from "../tool-feedback-shared";

const maximumVisibleDiagnostics = 500;
const sample = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="160" height="160">
  <defs>
    <linearGradient id="paint" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" fill="#2563eb" />
      <stop offset="1" fill="#7c3aed" />
    </linearGradient>
  </defs>
  <rect x="16" y="16" width="128" height="128" rx="28" fill="url(#paint)" />
  <path d="M48 82L70 104L114 56" fill="none" stroke="#ffffff" stroke-width="12" stroke-linecap="round" stroke-linejoin="round" />
</svg>`;

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  const errors = svgSanitizerErrorCopyFor(locale);
  if (error.code === "EMPTY_INPUT") return errors.empty;
  if (error.code === "LIMIT_EXCEEDED") return errors.limitExceeded;
  if (error.path === "root") return errors.root;
  return errors.fallback;
}

function viewCopy(ui: SvgSanitizerCopy) {
  return {
    ...ui,
    showing: formatLocalizedCopy(ui.showing, {
      visible: maximumVisibleDiagnostics,
      maximum: maximumSvgDiagnostics,
    }),
  };
}

function usePreviewUrl(result: SanitizedSvg | null) {
  const [url, setUrl] = React.useState("");
  React.useEffect(() => {
    if (!result) {
      setUrl("");
      return;
    }
    const next = URL.createObjectURL(
      new Blob([result.svg.content], { type: result.svg.mediaType }),
    );
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [result]);
  return url;
}

export function SvgSanitizer({ locale }: { locale: Locale }) {
  const copy = viewCopy(svgSanitizerCopyFor(locale));
  const [source, setSource] = React.useState("");
  const [result, setResult] = React.useState<SanitizedSvg | null>(null);
  const [error, setError] = React.useState<ToolError | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const previewUrl = usePreviewUrl(result);
  const fileImport = useStrictTextFileImport({
    locale,
    value: source,
    targetLabel: copy.source,
    policy: svgTextFilePolicy,
    maximumBytes: maximumSvgInputBytes,
    errorMessage: (fileError) =>
      fileError === "FILE_TOO_LARGE" ||
      fileError === "INVALID_UTF8" ||
      fileError === "READ_FAILED"
        ? copy.invalidFile
        : strictTextFileErrorMessage(fileError, locale),
    onImport: updateSource,
  });

  function updateSource(value: string) {
    setSource(value);
    setResult(null);
    setError(null);
    fileImport.clearFileError();
  }

  function run() {
    const next = sanitizeSvg(source);
    if (!next.ok) {
      setResult(null);
      setError(next.error);
      return;
    }
    setResult(next.value);
    setError(null);
  }

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-muted/20 flex flex-wrap gap-2 border-b p-3">
        <Button type="button" size="sm" onClick={run}>
          <Play />
          {copy.sanitize}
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
        <p className="text-muted-foreground pl-6">{copy.limits}</p>
      </div>
      <div className="block lg:grid lg:flex-1 lg:grid-cols-2 lg:divide-x">
        <section className="flex min-h-96 flex-col gap-2 p-3">
          <label
            htmlFor="svg-sanitizer-source"
            className="text-xs font-semibold"
          >
            {copy.source}
          </label>
          <Textarea
            id="svg-sanitizer-source"
            value={source}
            placeholder={copy.placeholder}
            className="min-h-96 flex-1 resize-none font-mono text-xs"
            spellCheck={false}
            aria-invalid={Boolean(error || fileImport.fileError)}
            onChange={(event) => updateSource(event.target.value)}
          />
          {fileImport.fileError ? (
            <ToolErrorAlert variant="plain">
              {fileImport.fileError}
            </ToolErrorAlert>
          ) : null}
          {error ? (
            <ToolErrorAlert variant="plain">
              {error.message === copy.invalidFile
                ? copy.invalidFile
                : localizedError(error, locale)}
            </ToolErrorAlert>
          ) : null}
        </section>

        <section className="flex min-h-96 flex-col">
          <div className="bg-muted/35 flex min-h-10 items-center gap-2 border-b px-3 py-2">
            <span className="mr-auto flex items-center gap-2 text-xs font-semibold">
              <Eye className="size-4" />
              {copy.result}
            </span>
            <Button
              size="sm"
              variant="ghost"
              disabled={!result}
              onClick={async () => {
                if (!result) return;
                await copyText(result.svg.content, locale);
              }}
            >
              <Clipboard />
              {copy.copySvg}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={!result}
              onClick={() => {
                if (!result) return;
                downloadText(
                  result.svg.content,
                  result.svg.fileName,
                  result.svg.mediaType,
                );
                toast.success(copy.downloaded);
              }}
            >
              <Download />
              {copy.downloadSvg}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={!result}
              onClick={() => {
                if (!result) return;
                downloadText(
                  result.report.content,
                  result.report.fileName,
                  result.report.mediaType,
                );
                toast.success(copy.downloaded);
              }}
            >
              <FileJson2 />
              {copy.downloadReport}
            </Button>
          </div>
          {result ? (
            <div
              className="flex flex-1 flex-col gap-4 overflow-auto p-3"
              data-testid="svg-sanitizer-result"
            >
              <div className="flex flex-wrap items-center gap-2">
                <strong>{copy.safe}</strong>
                <Badge variant="outline">
                  {result.changed ? copy.changed : copy.unchanged}
                </Badge>
              </div>
              <dl className="grid grid-cols-3 gap-2 text-center text-xs">
                <Metric
                  label={copy.elements}
                  value={result.analysis.removedElements}
                />
                <Metric
                  label={copy.attributes}
                  value={result.analysis.removedAttributes}
                />
                <Metric
                  label={copy.comments}
                  value={result.analysis.removedComments}
                />
              </dl>
              <div className="space-y-2">
                <h2 className="flex items-center gap-2 text-xs font-semibold">
                  <Eye className="size-4" />
                  {copy.preview}
                </h2>
                <div className="flex min-h-48 items-center justify-center overflow-hidden rounded-md border bg-[linear-gradient(45deg,var(--muted)_25%,transparent_25%,transparent_75%,var(--muted)_75%),linear-gradient(45deg,var(--muted)_25%,transparent_25%,transparent_75%,var(--muted)_75%)] bg-[length:24px_24px] bg-[position:0_0,12px_12px] p-4">
                  {previewUrl ? (
                    <img
                      src={previewUrl}
                      alt={copy.preview}
                      className="max-h-72 max-w-full"
                      referrerPolicy="no-referrer"
                    />
                  ) : null}
                </div>
              </div>
              <div className="space-y-2">
                <h2 className="text-xs font-semibold">{copy.diagnostics}</h2>
                {result.diagnostics.length ? (
                  <ol className="max-h-56 divide-y overflow-auto rounded-md border">
                    {result.diagnostics
                      .slice(0, maximumVisibleDiagnostics)
                      .map((item, index) => (
                        <li
                          key={`${item.code}-${index}`}
                          className="p-2 text-xs"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <code>{item.code}</code>
                            <span className="text-muted-foreground">
                              {item.path}
                            </span>
                          </div>
                          <p className="mt-1">{item.message}</p>
                        </li>
                      ))}
                  </ol>
                ) : (
                  <p className="text-muted-foreground text-xs">
                    {copy.noDiagnostics}
                  </p>
                )}
                <p className="text-muted-foreground text-xs">{copy.showing}</p>
              </div>
              <div className="space-y-2">
                <h2 className="text-xs font-semibold">{copy.output}</h2>
                <pre
                  className="bg-muted/35 max-h-80 overflow-auto rounded-md border p-3 text-xs"
                  aria-label={copy.output}
                  tabIndex={0}
                >
                  <code>{result.svg.content}</code>
                </pre>
              </div>
            </div>
          ) : (
            <p className="text-muted-foreground m-auto max-w-md p-6 text-center text-sm">
              {copy.empty}
            </p>
          )}
        </section>
      </div>
      <TextFileOverwriteDialog {...fileImport.overwriteDialogProps} />
    </div>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-md border p-2">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-lg font-semibold">{value}</dd>
    </div>
  );
}
