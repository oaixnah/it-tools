"use client";

import {
  Clipboard,
  Download,
  FileText,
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
import { Textarea } from "@/components/ui/textarea";
import { useToolFileInput } from "@/components/layout/tool-workspace-provider";
import type { Locale } from "@/lib/i18n/config";
import {
  textEncodingInspectorCopyFor,
  textEncodingInspectorDiagnosticCopyFor,
  textEncodingInspectorErrorCopyFor,
  textEncodingInspectorEvidenceCopyFor,
} from "@/lib/i18n/tool-copy/text-encoding-inspector";
import type {
  TextEncodingInspectionResult,
  TextEncodingWorkerRequest,
} from "@/lib/tools/file-inspection/text-encoding-types";
import type { ToolError, ToolExecutor } from "@/lib/tools/types";
import { copyText, downloadText } from "../text/text-tool-shared";
import { textEncodingWorkerExecutor } from "./worker-executor";
import {
  ToolErrorAlert,
  ToolResultCard,
  ToolResultEmpty,
} from "../tool-feedback-shared";

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  const errors = textEncodingInspectorErrorCopyFor(locale);
  if (error.code === "CANCELLED") return errors.cancelled;
  if (error.path === "timeout") return errors.timeout;
  if (error.path === "worker") return errors.worker;
  if (error.path === "file") return errors.file;
  return errors.fallback;
}

export function TextEncodingInspector({
  locale,
  executor = textEncodingWorkerExecutor,
}: {
  locale: Locale;
  executor?: ToolExecutor<
    TextEncodingWorkerRequest,
    TextEncodingInspectionResult
  >;
}) {
  const copy = textEncodingInspectorCopyFor(locale);
  const evidenceCopy = textEncodingInspectorEvidenceCopyFor(locale);
  const diagnosticCopy = textEncodingInspectorDiagnosticCopyFor(locale);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const controllerRef = React.useRef<AbortController | null>(null);
  const [file, setFile] = React.useState<File | null>(null);
  const [result, setResult] =
    React.useState<TextEncodingInspectionResult | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [running, setRunning] = React.useState(false);

  React.useEffect(() => () => controllerRef.current?.abort(), []);

  useToolFileInput(file, selectFile);

  function selectFile(next: File) {
    controllerRef.current?.abort();
    setRunning(false);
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
      { task: "text-encoding", file },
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
  const primaryEvidence = result?.report.primary?.evidence ?? "none";

  return (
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
              <p className="text-muted-foreground text-xs">{copy.selected}</p>
              <p className="mt-1 font-mono text-sm break-all">{file.name}</p>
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
            <Button variant="ghost" onClick={clear} disabled={!file && !result}>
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
            <Badge variant={primaryEvidence === "bom" ? "local" : "outline"}>
              {evidenceCopy[primaryEvidence]}
            </Badge>
          ) : null
        }
      >
        {!result ? (
          <ToolResultEmpty className="min-h-56">
            <FileText className="size-8" />
            {copy.empty}
          </ToolResultEmpty>
        ) : (
          <div className="space-y-5">
            <dl className="grid gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-muted-foreground text-xs">
                  {copy.primary}
                </dt>
                <dd className="mt-1 font-mono text-sm">
                  {result.report.primary?.encoding ?? copy.none}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground text-xs">
                  {copy.evidence}
                </dt>
                <dd className="mt-1 text-sm">
                  {evidenceCopy[primaryEvidence]}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground text-xs">{copy.bom}</dt>
                <dd className="mt-1 font-mono text-sm">
                  {result.report.bom ?? copy.none}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground text-xs">
                  {copy.strictUtf8}
                </dt>
                <dd className="mt-1 text-sm">
                  {result.report.strictUtf8 ? copy.yes : copy.no}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground text-xs">
                  {copy.likelyBinary}
                </dt>
                <dd className="mt-1 text-sm">
                  {result.report.likelyBinary ? copy.yes : copy.no}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground text-xs">
                  {copy.previewMeta}
                </dt>
                <dd className="mt-1 font-mono text-sm">
                  {number.format(result.report.preview.characters)}
                </dd>
              </div>
            </dl>

            <section>
              <h3 className="text-sm font-semibold">{copy.candidates}</h3>
              {result.report.candidates.length ? (
                <ul className="mt-2 space-y-2">
                  {result.report.candidates.map((candidate, index) => (
                    <li
                      key={`${candidate.name}-${candidate.source}-${index}`}
                      className="bg-muted/35 rounded-md border p-3 text-sm"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <strong>{candidate.name}</strong>
                        <Badge variant="outline">{candidate.source}</Badge>
                      </div>
                      <p className="text-muted-foreground mt-1 text-xs">
                        {copy.confidence}: {candidate.confidence}
                        {candidate.language
                          ? ` · ${copy.language}: ${candidate.language}`
                          : ""}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-muted-foreground mt-2 text-sm">
                  {copy.none}
                </p>
              )}
            </section>

            <section>
              <h3 className="text-sm font-semibold">{copy.diagnostics}</h3>
              {result.report.diagnostics.length ? (
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
                  {result.report.diagnostics.map((item, index) => (
                    <li key={`${item.code}-${item.path}-${index}`}>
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

            <section>
              <h3 className="text-sm font-semibold">{copy.preview}</h3>
              <p className="text-muted-foreground mt-1 text-xs">
                {copy.previewDescription}
              </p>
              {result.preview === null ? (
                <p className="text-muted-foreground mt-2 text-sm">
                  {copy.unavailable}
                </p>
              ) : (
                <Textarea
                  className="mt-2 min-h-40 font-mono"
                  aria-label={copy.preview}
                  readOnly
                  value={result.preview}
                />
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
                    "text-encoding-report.json",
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
  );
}
