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
import { Input } from "@/components/ui/input";
import type { Locale } from "@/lib/i18n/config";
import {
  pdfPageOrganizerCopyFor,
  pdfPageOrganizerErrorCopyFor,
} from "@/lib/i18n/tool-copy/pdf-page-organizer";
import {
  maximumPdfFileBytes,
  type PdfOrganizeResult,
  type PdfOrganizeWorkerRequest,
} from "@/lib/tools/pdf-pages/types";
import type { ToolError, ToolExecutor } from "@/lib/tools/types";
import { pdfOrganizeWorkerExecutor } from "../pdf-pages-worker-executor";
import { downloadPdfBlob } from "../pdf-workbench-shared";
import {
  ToolErrorAlert,
  ToolResultCard,
  ToolResultEmpty,
} from "../tool-feedback-shared";

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  const errors = pdfPageOrganizerErrorCopyFor(locale);
  if (error.code === "CANCELLED") return errors.cancelled;
  if (error.path === "timeout") return errors.timeout;
  if (error.path?.startsWith("instructions")) return errors.instructions;
  if (error.path === "output") return errors.output;
  if (error.path === "file") return errors.file;
  return errors.fallback;
}

export function PdfPageOrganizer({
  locale,
  executor = pdfOrganizeWorkerExecutor,
}: {
  locale: Locale;
  executor?: ToolExecutor<PdfOrganizeWorkerRequest, PdfOrganizeResult>;
}) {
  const copy = pdfPageOrganizerCopyFor(locale);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const controllerRef = React.useRef<AbortController | null>(null);
  const [file, setFile] = React.useState<File | null>(null);
  const [instructions, setInstructions] = React.useState("1");
  const [result, setResult] = React.useState<PdfOrganizeResult | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [running, setRunning] = React.useState(false);
  const number = new Intl.NumberFormat(locale === "zh" ? "zh-CN" : "en");

  React.useEffect(() => () => controllerRef.current?.abort(), []);

  function chooseFile(event: React.ChangeEvent<HTMLInputElement>) {
    const next = event.target.files?.[0] ?? null;
    event.target.value = "";
    controllerRef.current?.abort();
    setRunning(false);
    if (next && next.size > maximumPdfFileBytes) {
      setFile(null);
      setResult(null);
      setError(copy.fileTooLarge);
      return;
    }
    setFile(next);
    setResult(null);
    setError(null);
  }

  async function organize() {
    if (!file || !instructions.trim()) return;
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setRunning(true);
    setError(null);
    const next = await executor.execute(
      { task: "organize", file, instructions },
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
    setInstructions("1");
    setResult(null);
    setError(null);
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
          <label className="block space-y-2 text-sm font-medium">
            <span>{copy.instructions}</span>
            <Input
              value={instructions}
              placeholder={copy.placeholder}
              aria-label={copy.instructions}
              onChange={(event) => {
                setInstructions(event.target.value);
                setResult(null);
                setError(null);
              }}
            />
            <span className="text-muted-foreground block text-xs font-normal">
              {copy.instructionsHelp}
            </span>
          </label>
          <div className="flex flex-wrap gap-2">
            {running ? (
              <Button variant="destructive" onClick={cancel}>
                <Square />
                {copy.cancel}
              </Button>
            ) : (
              <Button
                disabled={!file || !instructions.trim()}
                onClick={() => void organize()}
              >
                <Play />
                {copy.organize}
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
            <FileOutput className="size-8" />
            {copy.noResult}
          </ToolResultEmpty>
        ) : (
          <div className="space-y-5">
            <div className="flex flex-wrap gap-2">
              <Badge variant="local">
                {number.format(result.sourcePageCount)} {copy.sourcePages}
              </Badge>
              <Badge variant="outline">
                {number.format(result.outputPageCount)} {copy.outputPages}
              </Badge>
              <Badge variant="outline">
                {number.format(result.outputBytes)} bytes
              </Badge>
            </div>
            <div>
              <h2 className="text-muted-foreground mb-2 text-xs font-semibold">
                {copy.order}
              </h2>
              <ol className="bg-muted/35 max-h-40 space-y-1 overflow-auto rounded-md border p-3 font-mono text-xs">
                {result.pages.map((page, index) => (
                  <li key={`${index}-${page.sourcePage}`}>
                    {copy.output} {index + 1} ← {copy.source} {page.sourcePage}{" "}
                    · {copy.rotate} +{page.rotation}° · {copy.final}{" "}
                    {page.outputRotation}°
                  </li>
                ))}
              </ol>
            </div>
            <code className="bg-muted/35 block rounded-md border p-3 text-sm">
              {result.fileName}
            </code>
            <Button
              variant="outline"
              onClick={() => {
                downloadPdfBlob(result.blob, result.fileName);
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
