"use client";

import {
  ArrowDown,
  ArrowUp,
  Download,
  FilePlus2,
  Files,
  Play,
  ShieldCheck,
  Square,
  Trash2,
  X,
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
  pdfMergerCopyFor,
  pdfMergerErrorCopyFor,
} from "@/lib/i18n/tool-copy/pdf-merger";
import {
  maximumPdfFileBytes,
  maximumPdfFiles,
  maximumPdfTotalInputBytes,
  type PdfMergeResult,
  type PdfMergeWorkerRequest,
} from "@/lib/tools/pdf-pages/types";
import type { ToolError, ToolExecutor } from "@/lib/tools/types";
import { pdfMergeWorkerExecutor } from "../pdf-pages-worker-executor";
import { downloadPdfBlob } from "../pdf-workbench-shared";
import {
  ToolErrorAlert,
  ToolResultCard,
  ToolResultEmpty,
} from "../tool-feedback-shared";

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  const errors = pdfMergerErrorCopyFor(locale);
  if (error.code === "CANCELLED") return errors.cancelled;
  if (error.path === "timeout") return errors.timeout;
  if (error.path === "pages") return errors.pages;
  if (error.path === "output") return errors.output;
  if (error.path === "files") return errors.files;
  return errors.fallback;
}

export function PdfMerger({
  locale,
  executor = pdfMergeWorkerExecutor,
}: {
  locale: Locale;
  executor?: ToolExecutor<PdfMergeWorkerRequest, PdfMergeResult>;
}) {
  const copy = pdfMergerCopyFor(locale);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const controllerRef = React.useRef<AbortController | null>(null);
  const [files, setFiles] = React.useState<File[]>([]);
  const [result, setResult] = React.useState<PdfMergeResult | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [running, setRunning] = React.useState(false);
  const number = new Intl.NumberFormat(locale === "zh" ? "zh-CN" : "en");

  React.useEffect(() => () => controllerRef.current?.abort(), []);

  function chooseFiles(event: React.ChangeEvent<HTMLInputElement>) {
    const added = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (added.length === 0) return;
    const next = [...files, ...added];
    if (next.length > maximumPdfFiles) {
      setError(copy.tooMany);
      return;
    }
    if (next.some((file) => file.size > maximumPdfFileBytes)) {
      setError(copy.fileTooLarge);
      return;
    }
    if (
      next.reduce((total, file) => total + file.size, 0) >
      maximumPdfTotalInputBytes
    ) {
      setError(copy.totalTooLarge);
      return;
    }
    controllerRef.current?.abort();
    setRunning(false);
    setFiles(next);
    setResult(null);
    setError(null);
  }

  function move(index: number, direction: -1 | 1) {
    const destination = index + direction;
    if (destination < 0 || destination >= files.length) return;
    const next = [...files];
    [next[index], next[destination]] = [next[destination], next[index]];
    setFiles(next);
    setResult(null);
  }

  function remove(index: number) {
    setFiles(files.filter((_, candidate) => candidate !== index));
    setResult(null);
    setError(null);
  }

  async function merge() {
    if (files.length < 2) return;
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setRunning(true);
    setError(null);
    const next = await executor.execute(
      { task: "merge", files },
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
    setFiles([]);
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
            multiple
            accept=".pdf,application/pdf"
            aria-label={copy.choose}
            onChange={chooseFiles}
          />
          <Button
            className="w-full"
            variant="outline"
            onClick={() => inputRef.current?.click()}
          >
            <FilePlus2 />
            {copy.choose}
          </Button>
          {files.length === 0 ? (
            <p className="text-muted-foreground text-sm">{copy.empty}</p>
          ) : (
            <ol className="divide-y rounded-md border">
              {files.map((file, index) => (
                <li
                  key={`${file.name}-${file.size}-${file.lastModified}-${index}`}
                  className="flex min-w-0 items-center gap-2 px-3 py-2"
                >
                  <span className="text-muted-foreground w-5 shrink-0 text-xs">
                    {index + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-mono text-sm">
                      {file.name}
                    </span>
                    <span className="text-muted-foreground text-xs">
                      {number.format(file.size)} bytes
                    </span>
                  </span>
                  <Button
                    size="icon"
                    className="size-8"
                    variant="ghost"
                    disabled={index === 0}
                    aria-label={`${copy.moveUp}: ${file.name}`}
                    onClick={() => move(index, -1)}
                  >
                    <ArrowUp />
                  </Button>
                  <Button
                    size="icon"
                    className="size-8"
                    variant="ghost"
                    disabled={index === files.length - 1}
                    aria-label={`${copy.moveDown}: ${file.name}`}
                    onClick={() => move(index, 1)}
                  >
                    <ArrowDown />
                  </Button>
                  <Button
                    size="icon"
                    className="size-8"
                    variant="ghost"
                    aria-label={`${copy.remove}: ${file.name}`}
                    onClick={() => remove(index)}
                  >
                    <X />
                  </Button>
                </li>
              ))}
            </ol>
          )}
          <div className="flex flex-wrap gap-2">
            {running ? (
              <Button variant="destructive" onClick={cancel}>
                <Square />
                {copy.cancel}
              </Button>
            ) : (
              <Button disabled={files.length < 2} onClick={() => void merge()}>
                <Play />
                {copy.merge}
              </Button>
            )}
            <Button
              variant="ghost"
              disabled={files.length === 0}
              onClick={clear}
            >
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
            <Files className="size-8" />
            {copy.noResult}
          </ToolResultEmpty>
        ) : (
          <div className="space-y-5">
            <div className="flex flex-wrap gap-2">
              <Badge variant="local">
                {result.sourceFileCount} {copy.files}
              </Badge>
              <Badge variant="outline">
                {number.format(result.pageCount)} {copy.pages}
              </Badge>
              <Badge variant="outline">
                {number.format(result.outputBytes)} bytes
              </Badge>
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
