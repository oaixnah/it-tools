"use client";

import {
  ArchiveRestore,
  Download,
  FileArchive,
  FileInput,
  Play,
  ShieldCheck,
  Square,
  Trash2,
} from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { Locale } from "@/lib/i18n/config";
import {
  archiveEntryExtractorCopyFor,
  archiveEntryExtractorErrorCopyFor,
} from "@/lib/i18n/tool-copy/archive-entry-extractor";
import {
  maximumArchiveExtractionInputBytes,
  type ArchiveExtractionListing,
  type ArchiveExtractionRequest,
  type ArchiveExtractionResult,
  type ExtractedArchiveEntry,
} from "@/lib/tools/archive-workflows/types";
import type { ToolError, ToolExecutor } from "@/lib/tools/types";
import {
  useToolFileInput,
  useToolFileOutput,
} from "@/components/layout/tool-workspace-provider";
import { downloadArchiveBlob } from "../archive-workflow-shared";
import { archiveExtractionWorkerExecutor } from "../archive-workflow-worker-executor";
import {
  ToolErrorAlert,
  ToolResultCard,
  ToolResultEmpty,
} from "../tool-feedback-shared";

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  const errors = archiveEntryExtractorErrorCopyFor(locale);
  if (error.code === "CANCELLED") return errors.cancelled;
  if (error.path === "timeout") return errors.timeout;
  if (error.path === "entryIndex") return errors.entryIndex;
  if (error.path === "entries") return errors.entries;
  if (error.path === "format") return errors.format;
  return errors.fallback;
}

export function ArchiveEntryExtractor({
  locale,
  executor = archiveExtractionWorkerExecutor,
}: {
  locale: Locale;
  executor?: ToolExecutor<ArchiveExtractionRequest, ArchiveExtractionResult>;
}) {
  const copy = archiveEntryExtractorCopyFor(locale);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const controllerRef = React.useRef<AbortController | null>(null);
  const [file, setFile] = React.useState<File | null>(null);
  const [listing, setListing] = React.useState<ArchiveExtractionListing | null>(
    null,
  );
  const [selectedIndex, setSelectedIndex] = React.useState<number | null>(null);
  const [result, setResult] = React.useState<ExtractedArchiveEntry | null>(
    null,
  );
  const [error, setError] = React.useState<string | null>(null);
  const [running, setRunning] = React.useState<"list" | "extract" | null>(null);
  const number = new Intl.NumberFormat(locale === "zh" ? "zh-CN" : "en");

  React.useEffect(() => () => controllerRef.current?.abort(), []);
  useToolFileInput(file, selectFile);
  useToolFileOutput(
    result
      ? {
          blob: result.blob,
          fileName: result.fileName,
          mediaType: result.mimeType,
        }
      : null,
  );

  function cancel() {
    controllerRef.current?.abort();
    controllerRef.current = null;
    setRunning(null);
  }

  function selectFile(next: File) {
    if (next.size > maximumArchiveExtractionInputBytes) {
      setError(copy.fileTooLarge);
      return;
    }
    cancel();
    setFile(next);
    setListing(null);
    setSelectedIndex(null);
    setResult(null);
    setError(null);
  }

  function chooseFile(event: React.ChangeEvent<HTMLInputElement>) {
    const next = event.target.files?.[0] ?? null;
    event.target.value = "";
    if (next) selectFile(next);
  }

  function clear() {
    cancel();
    setFile(null);
    setListing(null);
    setSelectedIndex(null);
    setResult(null);
    setError(null);
  }

  async function execute(request: ArchiveExtractionRequest) {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setRunning(request.action);
    setError(null);
    const next = await executor.execute(request, { signal: controller.signal });
    if (controller.signal.aborted) return;
    controllerRef.current = null;
    setRunning(null);
    if (!next.ok) {
      if (request.action === "list") {
        setListing(null);
        setSelectedIndex(null);
      }
      setResult(null);
      if (next.error.code !== "CANCELLED")
        setError(localizedError(next.error, locale));
      return;
    }
    if (next.value.kind === "listing") {
      setListing(next.value);
      setSelectedIndex(next.value.entries[0]?.index ?? null);
      setResult(null);
    } else {
      setResult(next.value);
    }
  }

  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-2">
      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>{copy.inputTitle}</CardTitle>
          <CardDescription>{copy.inputDescription}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <input
            ref={inputRef}
            className="sr-only"
            type="file"
            accept=".zip,.tar,.gz,.tgz,application/zip,application/x-tar,application/gzip"
            aria-label={copy.choose}
            onChange={chooseFile}
          />
          <Button
            className="w-full"
            variant="outline"
            onClick={() => inputRef.current?.click()}
          >
            <FileInput />
            {copy.choose}
          </Button>
          {file ? (
            <div className="rounded-md border px-3 py-2">
              <p className="truncate font-mono text-sm">{file.name}</p>
              <p className="text-muted-foreground text-xs">
                {number.format(file.size)} bytes
              </p>
            </div>
          ) : (
            <p className="text-muted-foreground text-sm">{copy.noFile}</p>
          )}
          <div className="flex flex-wrap gap-2">
            {running ? (
              <Button variant="destructive" onClick={cancel}>
                <Square />
                {copy.cancel}
              </Button>
            ) : (
              <Button
                disabled={!file}
                onClick={() =>
                  file &&
                  void execute({
                    task: "archive-extract",
                    action: "list",
                    file,
                  })
                }
              >
                <ArchiveRestore />
                {copy.inspect}
              </Button>
            )}
            <Button variant="ghost" disabled={!file} onClick={clear}>
              <Trash2 />
              {copy.clear}
            </Button>
          </div>
          <p className="flex items-start gap-2 text-xs text-emerald-700 dark:text-emerald-300">
            <ShieldCheck className="mt-0.5 size-4 shrink-0" />
            {copy.privacy}
          </p>
          <p className="text-muted-foreground text-xs">{copy.limits}</p>
          {error ? (
            <ToolErrorAlert variant="plain">{error}</ToolErrorAlert>
          ) : null}

          <fieldset className="space-y-2">
            <legend className="font-medium">{copy.entriesTitle}</legend>
            {!listing ? (
              <p className="text-muted-foreground text-sm">{copy.noEntries}</p>
            ) : (
              <div
                role="region"
                aria-label={copy.entriesTitle}
                tabIndex={0}
                className="max-h-72 divide-y overflow-auto rounded-md border"
              >
                {listing.entries.map((entry) => {
                  const id = `archive-entry-${entry.index}`;
                  return (
                    <label
                      key={entry.index}
                      htmlFor={id}
                      className="flex cursor-pointer items-start gap-3 px-3 py-2"
                    >
                      <Input
                        id={id}
                        type="radio"
                        name="archive-entry"
                        className="mt-1 size-4 w-4 shrink-0 cursor-pointer p-0 shadow-none"
                        checked={selectedIndex === entry.index}
                        onChange={() => {
                          setSelectedIndex(entry.index);
                          setResult(null);
                          setError(null);
                        }}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block font-mono text-sm break-all">
                          {entry.path ?? copy.gzipPayload}
                        </span>
                        <span className="text-muted-foreground text-xs">
                          {number.format(entry.bytes)} bytes
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          </fieldset>
          <Button
            disabled={!file || selectedIndex === null || running !== null}
            onClick={() =>
              file &&
              selectedIndex !== null &&
              void execute({
                task: "archive-extract",
                action: "extract",
                file,
                entryIndex: selectedIndex,
              })
            }
          >
            <Play />
            {copy.extract}
          </Button>
        </CardContent>
      </Card>

      <ToolResultCard
        className="min-w-0"
        title={copy.resultTitle}
        description={copy.resultDescription}
      >
        {!result ? (
          <ToolResultEmpty>
            <FileArchive className="size-8" />
            {copy.noResult}
          </ToolResultEmpty>
        ) : (
          <div className="space-y-5" data-testid="archive-extraction-result">
            <div className="flex flex-wrap gap-2">
              <Badge variant="local">{result.format}</Badge>
              <Badge variant="outline">
                {number.format(result.outputBytes)} bytes
              </Badge>
            </div>
            {result.sourcePath ? (
              <p className="font-mono text-sm break-all">{result.sourcePath}</p>
            ) : null}
            <code className="bg-muted/35 block rounded-md border p-3 text-sm">
              {result.fileName}
            </code>
            <Button
              variant="outline"
              onClick={() => {
                downloadArchiveBlob(result.blob, result.fileName);
                toast.success(copy.downloaded);
              }}
            >
              <Download />
              {copy.download}
            </Button>
          </div>
        )}
      </ToolResultCard>
    </div>
  );
}
