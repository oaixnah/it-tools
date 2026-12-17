"use client";

import {
  Download,
  FileOutput,
  FileUp,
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
import type { Locale } from "@/lib/i18n/config";
import {
  pdfMetadataRemoverCopyFor,
  pdfMetadataRemoverErrorCopyFor,
} from "@/lib/i18n/tool-copy/pdf-metadata-remover";
import {
  maximumPdfFileBytes,
  type PdfMetadataRemoveResult,
  type PdfMetadataRemoveWorkerRequest,
} from "@/lib/tools/pdf-pages/types";
import type { ToolError, ToolExecutor } from "@/lib/tools/types";
import {
  useToolFileInput,
  useToolFileOutput,
} from "@/components/layout/tool-workspace-provider";
import { pdfMetadataRemoveWorkerExecutor } from "../pdf-pages-worker-executor";
import { downloadPdfBlob } from "../pdf-workbench-shared";
import {
  ToolErrorAlert,
  ToolResultCard,
  ToolResultEmpty,
} from "../tool-feedback-shared";

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  const errors = pdfMetadataRemoverErrorCopyFor(locale);
  if (error.path === "timeout") return errors.timeout;
  if (error.path === "output") return errors.output;
  if (error.path === "file") return errors.file;
  return errors.fallback;
}

export function PdfMetadataRemover({
  locale,
  executor = pdfMetadataRemoveWorkerExecutor,
}: {
  locale: Locale;
  executor?: ToolExecutor<
    PdfMetadataRemoveWorkerRequest,
    PdfMetadataRemoveResult
  >;
}) {
  const c = pdfMetadataRemoverCopyFor(locale);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const controllerRef = React.useRef<AbortController | null>(null);
  const [file, setFile] = React.useState<File | null>(null);
  const [result, setResult] = React.useState<PdfMetadataRemoveResult | null>(
    null,
  );
  const [error, setError] = React.useState<string | null>(null);
  const [running, setRunning] = React.useState(false);
  React.useEffect(() => () => controllerRef.current?.abort(), []);
  useToolFileInput(file, selectFile);
  useToolFileOutput(
    result
      ? {
          blob: result.blob,
          fileName: result.fileName,
          mediaType: "application/pdf",
        }
      : null,
  );
  function cancel() {
    controllerRef.current?.abort();
    controllerRef.current = null;
    setRunning(false);
  }
  function clear() {
    cancel();
    setFile(null);
    setResult(null);
    setError(null);
  }
  function selectFile(next: File) {
    cancel();
    if (next.size > maximumPdfFileBytes) {
      setFile(null);
      setResult(null);
      setError(c.fileTooLarge);
      return;
    }
    setFile(next);
    setResult(null);
    setError(null);
  }
  function chooseFile(event: React.ChangeEvent<HTMLInputElement>) {
    const next = event.target.files?.[0] ?? null;
    event.target.value = "";
    if (next) selectFile(next);
  }
  async function remove() {
    if (!file) return;
    cancel();
    const controller = new AbortController();
    controllerRef.current = controller;
    setRunning(true);
    setError(null);
    const next = await executor.execute(
      { task: "remove-metadata", file },
      { signal: controller.signal },
    );
    if (controller.signal.aborted) return;
    controllerRef.current = null;
    setRunning(false);
    if (!next.ok) {
      setResult(null);
      if (next.error.code !== "CANCELLED")
        setError(localizedError(next.error, locale));
      return;
    }
    setResult(next.value);
  }
  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-2">
      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>{c.inputTitle}</CardTitle>
          <CardDescription>{c.inputDescription}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <input
            ref={inputRef}
            className="sr-only"
            type="file"
            accept=".pdf,application/pdf"
            aria-label={c.choose}
            onChange={chooseFile}
          />
          <Button
            className="w-full"
            variant="outline"
            onClick={() => inputRef.current?.click()}
          >
            <FileUp />
            {file ? c.replace : c.choose}
          </Button>
          {file ? (
            <div className="bg-muted/35 rounded-md border p-3">
              <p className="font-mono text-sm break-all">{file.name}</p>
              <p className="text-muted-foreground mt-1 text-xs">
                {file.size.toLocaleString()} bytes
              </p>
            </div>
          ) : (
            <p className="text-muted-foreground text-sm">{c.empty}</p>
          )}
          <div className="flex flex-wrap gap-2">
            {running ? (
              <Button variant="destructive" onClick={cancel}>
                <Square />
                {c.cancel}
              </Button>
            ) : (
              <Button disabled={!file} onClick={() => void remove()}>
                <Play />
                {c.remove}
              </Button>
            )}
            <Button variant="ghost" disabled={!file && !result} onClick={clear}>
              <Trash2 />
              {c.clear}
            </Button>
          </div>
          <p className="flex items-start gap-2 text-xs text-emerald-700 dark:text-emerald-300">
            <ShieldCheck className="mt-0.5 size-4 shrink-0" />
            {c.privacy}
          </p>
          <p className="text-muted-foreground text-xs">{c.limits}</p>
          {error ? (
            <ToolErrorAlert variant="plain">{error}</ToolErrorAlert>
          ) : null}
        </CardContent>
      </Card>
      <ToolResultCard
        className="min-w-0"
        title={c.resultTitle}
        description={c.resultDescription}
      >
        {!result ? (
          <ToolResultEmpty>
            <FileOutput className="size-8" />
            {c.noResult}
          </ToolResultEmpty>
        ) : (
          <div className="space-y-4" data-testid="pdf-metadata-remove-result">
            <div className="flex flex-wrap gap-2">
              <Badge variant="local">
                {result.pageCount} {c.pages}
              </Badge>
              <Badge variant="outline">
                {result.removedInfo ? c.info : c.untouched}
              </Badge>
              <Badge variant="outline">
                {result.removedXmpMetadata ? c.xmp : c.untouched}
              </Badge>
              <Badge variant="outline">
                {result.outputBytes.toLocaleString()} bytes
              </Badge>
            </div>
            <p className="text-muted-foreground text-sm">{c.disclaimer}</p>
            <code className="bg-muted/35 block rounded-md border p-3 text-sm">
              {result.fileName}
            </code>
            <Button
              variant="outline"
              onClick={() => {
                downloadPdfBlob(result.blob, result.fileName);
                toast.success(c.downloaded);
              }}
            >
              <Download />
              {c.download}
            </Button>
          </div>
        )}
      </ToolResultCard>
    </div>
  );
}
