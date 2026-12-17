"use client";

import {
  Archive,
  Download,
  FilePlus2,
  PackageOpen,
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
import { Input } from "@/components/ui/input";
import type { Locale } from "@/lib/i18n/config";
import {
  archiveCreatorCopyFor,
  archiveCreatorErrorCopyFor,
} from "@/lib/i18n/tool-copy/archive-creator";
import {
  maximumArchiveCreationFileBytes,
  maximumArchiveCreationFiles,
  maximumArchiveCreationInputBytes,
  type ArchiveCreationFormat,
  type ArchiveCreationRequest,
  type CreatedArchive,
} from "@/lib/tools/archive-workflows/types";
import type { ToolError, ToolExecutor } from "@/lib/tools/types";
import {
  useToolFileInput,
  useToolFileOutput,
} from "@/components/layout/tool-workspace-provider";
import { downloadArchiveBlob } from "../archive-workflow-shared";
import { archiveCreationWorkerExecutor } from "../archive-workflow-worker-executor";
import {
  ToolErrorAlert,
  ToolResultCard,
  ToolResultEmpty,
} from "../tool-feedback-shared";

interface SelectedFile {
  id: number;
  file: File;
  path: string;
}

const formatNames: Record<ArchiveCreationFormat, string> = {
  zip: "ZIP",
  tar: "TAR",
  "tar-gzip": "TAR.GZ",
};

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  const errors = archiveCreatorErrorCopyFor(locale);
  if (error.code === "CANCELLED") return errors.cancelled;
  if (error.path === "timeout") return errors.timeout;
  if (error.path === "format") return errors.format;
  if (error.path === "output") return errors.output;
  if (error.path?.endsWith(".path")) return errors.path;
  return errors.fallback;
}

export function ArchiveCreator({
  locale,
  executor = archiveCreationWorkerExecutor,
}: {
  locale: Locale;
  executor?: ToolExecutor<ArchiveCreationRequest, CreatedArchive>;
}) {
  const copy = archiveCreatorCopyFor(locale);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const nextId = React.useRef(1);
  const controllerRef = React.useRef<AbortController | null>(null);
  const [files, setFiles] = React.useState<SelectedFile[]>([]);
  const [format, setFormat] = React.useState<ArchiveCreationFormat>("zip");
  const [result, setResult] = React.useState<CreatedArchive | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [running, setRunning] = React.useState(false);
  const number = new Intl.NumberFormat(locale === "zh" ? "zh-CN" : "en");

  React.useEffect(() => () => controllerRef.current?.abort(), []);
  useToolFileInput(files[0]?.file ?? null, selectTransferredFile);
  useToolFileOutput(
    result
      ? {
          blob: result.blob,
          fileName: result.fileName,
          mediaType: result.mimeType,
        }
      : null,
  );

  function selectTransferredFile(file: File) {
    controllerRef.current?.abort();
    setRunning(false);
    if (file.size > maximumArchiveCreationFileBytes) {
      setError(copy.fileTooLarge);
      return;
    }
    setFiles([
      {
        id: nextId.current++,
        file,
        path: file.name,
      },
    ]);
    setResult(null);
    setError(null);
  }

  function chooseFiles(event: React.ChangeEvent<HTMLInputElement>) {
    const added = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (added.length === 0) return;
    if (files.length + added.length > maximumArchiveCreationFiles) {
      setError(copy.tooMany);
      return;
    }
    if (added.some((file) => file.size > maximumArchiveCreationFileBytes)) {
      setError(copy.fileTooLarge);
      return;
    }
    if (
      [...files.map((entry) => entry.file), ...added].reduce(
        (sum, file) => sum + file.size,
        0,
      ) > maximumArchiveCreationInputBytes
    ) {
      setError(copy.totalTooLarge);
      return;
    }
    const next = added.map((file) => ({
      id: nextId.current++,
      file,
      path: file.webkitRelativePath || file.name,
    }));
    controllerRef.current?.abort();
    setRunning(false);
    setFiles((current) => [...current, ...next]);
    setResult(null);
    setError(null);
  }

  function updatePath(id: number, path: string) {
    setFiles((current) =>
      current.map((entry) => (entry.id === id ? { ...entry, path } : entry)),
    );
    setResult(null);
    setError(null);
  }

  function remove(id: number) {
    setFiles((current) => current.filter((entry) => entry.id !== id));
    setResult(null);
    setError(null);
  }

  function clear() {
    controllerRef.current?.abort();
    controllerRef.current = null;
    setRunning(false);
    setFiles([]);
    setFormat("zip");
    setResult(null);
    setError(null);
  }

  async function create() {
    if (files.length === 0) return;
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setRunning(true);
    setError(null);
    const next = await executor.execute(
      {
        task: "archive-create",
        format,
        files: files.map(({ file, path }) => ({ file, path })),
      },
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
          <CardTitle>{copy.inputTitle}</CardTitle>
          <CardDescription>{copy.inputDescription}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <input
            ref={inputRef}
            className="sr-only"
            type="file"
            multiple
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
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">{copy.format}</legend>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(formatNames) as ArchiveCreationFormat[]).map(
                (candidate) => (
                  <Button
                    key={candidate}
                    type="button"
                    variant={format === candidate ? "default" : "outline"}
                    aria-pressed={format === candidate}
                    onClick={() => {
                      setFormat(candidate);
                      setResult(null);
                      setError(null);
                    }}
                  >
                    {formatNames[candidate]}
                  </Button>
                ),
              )}
            </div>
          </fieldset>
          {files.length === 0 ? (
            <p className="text-muted-foreground text-sm">{copy.empty}</p>
          ) : (
            <ol className="divide-y rounded-md border">
              {files.map((entry, index) => (
                <li key={entry.id} className="space-y-2 px-3 py-3">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="text-muted-foreground w-5 shrink-0 text-xs">
                      {index + 1}
                    </span>
                    <span className="min-w-0 flex-1 truncate font-mono text-sm">
                      {entry.file.name}
                    </span>
                    <span className="text-muted-foreground shrink-0 text-xs">
                      {number.format(entry.file.size)} bytes
                    </span>
                    <Button
                      size="icon"
                      className="size-8"
                      variant="ghost"
                      aria-label={`${copy.remove}: ${entry.file.name}`}
                      onClick={() => remove(entry.id)}
                    >
                      <X />
                    </Button>
                  </div>
                  <Input
                    value={entry.path}
                    aria-label={`${copy.path}: ${entry.file.name}`}
                    onChange={(event) =>
                      updatePath(entry.id, event.target.value)
                    }
                  />
                </li>
              ))}
            </ol>
          )}
          <div className="flex flex-wrap gap-2">
            {running ? (
              <Button
                variant="destructive"
                onClick={() => {
                  controllerRef.current?.abort();
                  controllerRef.current = null;
                  setRunning(false);
                }}
              >
                <Square />
                {copy.cancel}
              </Button>
            ) : (
              <Button
                disabled={files.length === 0}
                onClick={() => void create()}
              >
                <Play />
                {copy.create}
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
            <PackageOpen className="size-8" />
            {copy.noResult}
          </ToolResultEmpty>
        ) : (
          <div className="space-y-5">
            <div className="flex flex-wrap gap-2">
              <Badge variant="local">
                {number.format(result.entryCount)} {copy.files}
              </Badge>
              <Badge variant="outline">{formatNames[result.format]}</Badge>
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
                downloadArchiveBlob(result.blob, result.fileName);
                toast.success(copy.downloaded);
              }}
            >
              <Download />
              {copy.download}
            </Button>
            <p className="text-muted-foreground flex items-center gap-2 text-xs">
              <Archive className="size-4" />
              {number.format(result.inputBytes)} →{" "}
              {number.format(result.outputBytes)} bytes
            </p>
          </div>
        )}
      </ToolResultCard>
    </div>
  );
}
