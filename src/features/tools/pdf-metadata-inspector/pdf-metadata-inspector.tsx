"use client";

import {
  Clipboard,
  Download,
  FileJson2,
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
  pdfMetadataInspectorCopyFor,
  pdfMetadataInspectorErrorCopyFor,
} from "@/lib/i18n/tool-copy/pdf-metadata-inspector";
import {
  maximumPdfFileBytes,
  type PdfMetadataInspectResult,
  type PdfMetadataInspectWorkerRequest,
} from "@/lib/tools/pdf-pages/types";
import type { ToolError, ToolExecutor } from "@/lib/tools/types";
import { useToolFileInput } from "@/components/layout/tool-workspace-provider";
import { pdfMetadataInspectWorkerExecutor } from "../pdf-pages-worker-executor";
import { copyText, downloadText } from "../text/text-tool-shared";
import {
  ToolErrorAlert,
  ToolResultCard,
  ToolResultEmpty,
} from "../tool-feedback-shared";

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  const errors = pdfMetadataInspectorErrorCopyFor(locale);
  if (error.code === "CANCELLED") return errors.cancelled;
  if (error.path === "timeout") return errors.timeout;
  if (error.path === "output") return errors.output;
  if (error.path === "file") return errors.file;
  return errors.fallback;
}

export function PdfMetadataInspector({
  locale,
  executor = pdfMetadataInspectWorkerExecutor,
}: {
  locale: Locale;
  executor?: ToolExecutor<
    PdfMetadataInspectWorkerRequest,
    PdfMetadataInspectResult
  >;
}) {
  const copy = pdfMetadataInspectorCopyFor(locale);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const controllerRef = React.useRef<AbortController | null>(null);
  const [file, setFile] = React.useState<File | null>(null);
  const [result, setResult] = React.useState<PdfMetadataInspectResult | null>(
    null,
  );
  const [error, setError] = React.useState<string | null>(null);
  const [running, setRunning] = React.useState(false);
  const number = new Intl.NumberFormat(locale === "zh" ? "zh-CN" : "en");

  React.useEffect(() => () => controllerRef.current?.abort(), []);

  useToolFileInput(file, selectFile);

  function selectFile(next: File) {
    controllerRef.current?.abort();
    setRunning(false);
    if (next.size > maximumPdfFileBytes) {
      setFile(null);
      setResult(null);
      setError(copy.fileTooLarge);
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

  async function inspect() {
    if (!file) return;
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setRunning(true);
    setError(null);
    const next = await executor.execute(
      { task: "inspect-metadata", file },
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

  const fields = result
    ? (Object.keys(copy.fields) as (keyof typeof copy.fields)[]).map((key) => ({
        label: copy.fields[key],
        value: result.report[key],
      }))
    : [];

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
            accept=".pdf,application/pdf"
            aria-label={copy.choose}
            onChange={chooseFile}
          />
          <Button
            className="w-full"
            variant="outline"
            onClick={() => inputRef.current?.click()}
          >
            <FileUp />
            {file ? copy.replace : copy.choose}
          </Button>
          {file ? (
            <div className="bg-muted/35 rounded-md border p-3">
              <p className="font-mono text-sm break-all">{file.name}</p>
              <p className="text-muted-foreground mt-1 text-xs">
                {number.format(file.size)} bytes
              </p>
            </div>
          ) : (
            <p className="text-muted-foreground text-sm">{copy.empty}</p>
          )}
          <div className="flex flex-wrap gap-2">
            {running ? (
              <Button variant="destructive" onClick={cancel}>
                <Square />
                {copy.cancel}
              </Button>
            ) : (
              <Button disabled={!file} onClick={() => void inspect()}>
                <Play />
                {copy.inspect}
              </Button>
            )}
            <Button variant="ghost" disabled={!file && !result} onClick={clear}>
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
        </CardContent>
      </Card>

      <ToolResultCard
        className="min-w-0"
        title={copy.resultTitle}
        description={copy.resultDescription}
      >
        {!result ? (
          <ToolResultEmpty>
            <FileJson2 className="size-8" />
            {copy.noResult}
          </ToolResultEmpty>
        ) : (
          <div className="space-y-4" data-testid="pdf-metadata-report">
            <div className="flex flex-wrap gap-2">
              <Badge variant="local">
                {number.format(result.report.pageCount)} {copy.pages}
              </Badge>
              <Badge variant="outline">
                {copy.xmp}:{" "}
                {result.report.hasXmpMetadata ? copy.present : copy.absent}
              </Badge>
            </div>
            <dl className="divide-y rounded-md border">
              {fields.map((field) => (
                <div
                  key={field.label}
                  className="grid gap-1 p-3 sm:grid-cols-3"
                >
                  <dt className="text-muted-foreground text-xs font-semibold">
                    {field.label}
                  </dt>
                  <dd className="text-sm break-words sm:col-span-2">
                    {field.value ?? copy.none}
                  </dd>
                </div>
              ))}
            </dl>
            <code className="bg-muted/35 block rounded-md border p-3 text-sm">
              {result.fileName}
            </code>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                onClick={async () => {
                  await copyText(result.reportJson, locale);
                }}
              >
                <Clipboard />
                {copy.copy}
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  downloadText(
                    result.reportJson,
                    result.fileName,
                    "application/json",
                  );
                  toast.success(copy.downloaded);
                }}
              >
                <Download />
                {copy.download}
              </Button>
            </div>
          </div>
        )}
      </ToolResultCard>
    </div>
  );
}
