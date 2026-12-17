"use client";

import {
  Clipboard,
  Download,
  FileSearch,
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToolFileInput } from "@/components/layout/tool-workspace-provider";
import type { Locale } from "@/lib/i18n/config";
import {
  fileTypeConsistencyCopyFor,
  fileTypeInspectorCopyFor,
  fileTypeInspectorDiagnosticCopyFor,
  fileTypeInspectorErrorCopyFor,
} from "@/lib/i18n/tool-copy/file-type-inspector";
import type {
  FileTypeInspectionResult,
  FileTypeWorkerRequest,
} from "@/lib/tools/file-inspection/types";
import type { ToolError, ToolExecutor } from "@/lib/tools/types";
import { copyText, downloadText } from "../text/text-tool-shared";
import { FileTypeBatch } from "./file-type-batch";
import { fileInspectionWorkerExecutor } from "./worker-executor";
import {
  ToolErrorAlert,
  ToolResultCard,
  ToolResultEmpty,
} from "../tool-feedback-shared";

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  const errors = fileTypeInspectorErrorCopyFor(locale);
  if (error.code === "CANCELLED") return errors.cancelled;
  if (error.path === "timeout") return errors.timeout;
  if (error.path === "worker") return errors.worker;
  if (error.path === "file") return errors.file;
  return errors.fallback;
}

function ClaimValue({
  value,
  recognized,
  none,
  recognizedLabel,
  unrecognizedLabel,
}: {
  value: string | null;
  recognized: boolean;
  none: string;
  recognizedLabel: string;
  unrecognizedLabel: string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="font-mono text-sm">{value ?? none}</span>
      {value ? (
        <Badge variant="outline">
          {recognized ? recognizedLabel : unrecognizedLabel}
        </Badge>
      ) : null}
    </div>
  );
}

export function FileTypeInspector({
  locale,
  executor = fileInspectionWorkerExecutor,
}: {
  locale: Locale;
  executor?: ToolExecutor<FileTypeWorkerRequest, FileTypeInspectionResult>;
}) {
  const copy = fileTypeInspectorCopyFor(locale);
  const consistencyCopy = fileTypeConsistencyCopyFor(locale);
  const diagnosticCopy = fileTypeInspectorDiagnosticCopyFor(locale);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const controllerRef = React.useRef<AbortController | null>(null);
  const [inputKind, setInputKind] = React.useState<"single" | "batch">(
    "single",
  );
  const [file, setFile] = React.useState<File | null>(null);
  const [result, setResult] = React.useState<FileTypeInspectionResult | null>(
    null,
  );
  const [error, setError] = React.useState<string | null>(null);
  const [running, setRunning] = React.useState(false);

  React.useEffect(() => () => controllerRef.current?.abort(), []);

  useToolFileInput(inputKind === "single" ? file : null, selectFile);

  function selectFile(next: File) {
    controllerRef.current?.abort();
    setRunning(false);
    setInputKind("single");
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
      { task: "file-type", file },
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

  const number = new Intl.NumberFormat(locale === "zh" ? "zh-CN" : "en");

  return (
    <div className="space-y-4">
      <div className="bg-muted/35 flex flex-wrap items-center gap-2 rounded-md border px-3 py-2">
        <label className="inline-flex items-center gap-1.5 text-xs">
          <span>{copy.inputType}</span>
          <Select
            value={inputKind}
            onValueChange={(value) => {
              clear();
              setInputKind(value as "single" | "batch");
            }}
          >
            <SelectTrigger aria-label={copy.inputType} controlSize="sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="single">{copy.singleFile}</SelectItem>
              <SelectItem value="batch">{copy.batchFiles}</SelectItem>
            </SelectContent>
          </Select>
        </label>
      </div>

      {inputKind === "batch" ? (
        <FileTypeBatch locale={locale} executor={executor} />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
          <Card>
            <CardHeader>
              <CardTitle>{copy.inputTitle}</CardTitle>
              <CardDescription>{copy.inputDescription}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <input
                ref={inputRef}
                className="sr-only"
                type="file"
                aria-label={copy.choose}
                onChange={chooseFile}
              />
              <Button
                className="w-full"
                variant="outline"
                onClick={() => inputRef.current?.click()}
              >
                <FileUp />
                {copy.choose}
              </Button>
              {file ? (
                <div className="bg-muted/35 rounded-md border p-3">
                  <p className="text-muted-foreground text-xs">
                    {copy.selected}
                  </p>
                  <p className="mt-1 font-mono text-sm break-all">
                    {file.name}
                  </p>
                  <p className="text-muted-foreground mt-1 text-xs">
                    {number.format(file.size)} bytes
                  </p>
                </div>
              ) : (
                <p className="text-muted-foreground text-sm">{copy.empty}</p>
              )}
              <div className="flex flex-wrap gap-2">
                {running ? (
                  <Button onClick={cancel} variant="destructive">
                    <Square />
                    {copy.cancel}
                  </Button>
                ) : (
                  <Button onClick={() => void inspect()} disabled={!file}>
                    <Play />
                    {copy.inspect}
                  </Button>
                )}
                <Button
                  variant="ghost"
                  onClick={clear}
                  disabled={!file && !result}
                >
                  <Trash2 />
                  {copy.clear}
                </Button>
              </div>
              <p className="flex items-start gap-2 text-xs text-emerald-700 dark:text-emerald-300">
                <ShieldCheck className="mt-0.5 size-4 shrink-0" />
                {copy.privacy}
              </p>
              {error ? (
                <ToolErrorAlert variant="plain">{error}</ToolErrorAlert>
              ) : null}
            </CardContent>
          </Card>

          <ToolResultCard
            title={copy.resultTitle}
            description={copy.resultDescription}
            headerExtra={
              result ? (
                <Badge
                  variant={
                    result.report.consistency === "matched"
                      ? "local"
                      : "outline"
                  }
                >
                  {consistencyCopy[result.report.consistency]}
                </Badge>
              ) : null
            }
          >
            {!result ? (
              <ToolResultEmpty className="min-h-56">
                <FileSearch className="size-8" />
                {copy.empty}
              </ToolResultEmpty>
            ) : (
              <div className="space-y-5">
                <dl className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <dt className="text-muted-foreground text-xs">
                      {copy.fileSize}
                    </dt>
                    <dd className="mt-1 font-mono text-sm">
                      {number.format(result.report.fileSize)} bytes
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground text-xs">
                      {copy.inspected}
                    </dt>
                    <dd className="mt-1 font-mono text-sm">
                      {number.format(result.report.magic.inspectedBytes)} bytes
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground text-xs">
                      {copy.extension}
                    </dt>
                    <dd className="mt-1">
                      <ClaimValue
                        value={result.report.extension.value}
                        recognized={result.report.extension.recognized}
                        none={copy.none}
                        recognizedLabel={copy.recognized}
                        unrecognizedLabel={copy.unrecognized}
                      />
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground text-xs">
                      {copy.mime}
                    </dt>
                    <dd className="mt-1">
                      <ClaimValue
                        value={result.report.declaredMime.value}
                        recognized={result.report.declaredMime.recognized}
                        none={copy.none}
                        recognizedLabel={copy.recognized}
                        unrecognizedLabel={copy.unrecognized}
                      />
                    </dd>
                  </div>
                </dl>

                <section>
                  <h3 className="text-sm font-semibold">{copy.magic}</h3>
                  {result.report.magic.matches.length ? (
                    <ul className="mt-2 space-y-2">
                      {result.report.magic.matches.map((item) => (
                        <li
                          key={`${item.typeId}-${item.offset}`}
                          className="bg-muted/35 rounded-md border p-3 text-sm"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <strong>{item.label}</strong>
                            <Badge variant="outline">{item.typeId}</Badge>
                          </div>
                          <p className="text-muted-foreground mt-1 font-mono text-xs">
                            {item.mime} · offset {item.offset} ·{" "}
                            {copy.confidence}: {item.confidence}
                          </p>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-muted-foreground mt-2 text-sm">
                      {copy.unknown}
                    </p>
                  )}
                </section>

                <section>
                  <h3 className="text-sm font-semibold">{copy.diagnostics}</h3>
                  {result.report.diagnostics.length ? (
                    <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
                      {result.report.diagnostics.map((item) => (
                        <li key={`${item.code}-${item.path}`}>
                          {diagnosticCopy[item.code]}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-muted-foreground mt-2 text-sm">
                      {copy.none}
                    </p>
                  )}
                </section>

                <div className="flex flex-wrap gap-2 border-t pt-4">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void copyText(result.reportJson, locale)}
                  >
                    <Clipboard />
                    {copy.copy}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      downloadText(
                        result.reportJson,
                        "file-type-report.json",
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
            )}
          </ToolResultCard>
        </div>
      )}
    </div>
  );
}
