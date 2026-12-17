"use client";

import {
  Archive,
  Clipboard,
  Download,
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
  archiveInspectorCopyFor,
  archiveInspectorDiagnosticCopyFor,
  archiveInspectorErrorCopyFor,
} from "@/lib/i18n/tool-copy/archive-inspector";
import type {
  ArchiveInspectionResult,
  ArchiveWorkerRequest,
} from "@/lib/tools/file-inspection/archive-types";
import type { ToolError, ToolExecutor } from "@/lib/tools/types";
import { useToolFileInput } from "@/components/layout/tool-workspace-provider";
import { copyText, downloadText } from "../text/text-tool-shared";
import { archiveInspectionWorkerExecutor } from "./worker-executor";
import {
  ToolErrorAlert,
  ToolResultCard,
  ToolResultEmpty,
} from "../tool-feedback-shared";

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  const errors = archiveInspectorErrorCopyFor(locale);
  if (error.code === "CANCELLED") return errors.cancelled;
  if (error.path === "timeout") return errors.timeout;
  if (error.path === "worker") return errors.worker;
  if (error.path === "metadata") return errors.metadata;
  if (error.path === "file") return errors.file;
  return errors.fallback;
}

export function ArchiveInspector({
  locale,
  executor = archiveInspectionWorkerExecutor,
}: {
  locale: Locale;
  executor?: ToolExecutor<ArchiveWorkerRequest, ArchiveInspectionResult>;
}) {
  const copy = archiveInspectorCopyFor(locale);
  const diagnosticCopy = archiveInspectorDiagnosticCopyFor(locale);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const controllerRef = React.useRef<AbortController | null>(null);
  const [file, setFile] = React.useState<File | null>(null);
  const [result, setResult] = React.useState<ArchiveInspectionResult | null>(
    null,
  );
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
      { task: "archive", file },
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
  const report = result?.report;

  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,0.72fr)_minmax(0,1.28fr)]">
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
            accept=".zip,.tar,.tgz,.gz,application/zip,application/gzip,application/x-tar"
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
        headerExtra={
          report ? <Badge variant="outline">{report.format}</Badge> : null
        }
      >
        {!report ? (
          <ToolResultEmpty className="min-h-56">
            <Archive className="size-8" />
            {copy.empty}
          </ToolResultEmpty>
        ) : (
          <div className="min-w-0 space-y-5">
            <dl className="grid gap-3 text-sm sm:grid-cols-2 xl:grid-cols-3">
              {[
                [copy.format, report.format],
                [copy.fileSize, `${number.format(report.fileSize)} bytes`],
                [
                  copy.inspectedBytes,
                  `${number.format(report.inspectedBytes)} bytes`,
                ],
                [
                  copy.declaredEntries,
                  report.declaredEntryCount === null
                    ? copy.unknown
                    : number.format(report.declaredEntryCount),
                ],
                [copy.listedEntries, number.format(report.listedEntryCount)],
                [
                  copy.encryptedEntries,
                  number.format(report.encryptedEntryCount),
                ],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-muted-foreground text-xs">{label}</dt>
                  <dd className="mt-1 font-mono">{value}</dd>
                </div>
              ))}
            </dl>

            <section>
              <h3 className="text-sm font-semibold">{copy.entries}</h3>
              {report.entries.length ? (
                <div
                  className="mt-2 max-h-[28rem] overflow-auto rounded-md border"
                  role="region"
                  aria-label={copy.entryTable}
                  tabIndex={0}
                >
                  <table className="w-full min-w-[52rem] text-left text-sm">
                    <thead className="bg-muted sticky top-0">
                      <tr>
                        <th className="px-3 py-2">#</th>
                        <th className="px-3 py-2">{copy.path}</th>
                        <th className="px-3 py-2">{copy.kind}</th>
                        <th className="px-3 py-2">{copy.size}</th>
                        <th className="px-3 py-2">{copy.compressed}</th>
                        <th className="px-3 py-2">{copy.method}</th>
                        <th className="px-3 py-2">{copy.modified}</th>
                        <th className="px-3 py-2">{copy.encrypted}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.entries.map((entry) => (
                        <tr
                          key={entry.index}
                          className="border-t"
                          data-testid="archive-entry"
                        >
                          <td className="px-3 py-2 font-mono">
                            {entry.index + 1}
                          </td>
                          <td className="max-w-80 px-3 py-2 font-mono break-all">
                            {entry.path ?? copy.none}
                          </td>
                          <td className="px-3 py-2">{entry.kind}</td>
                          <td className="px-3 py-2 font-mono">
                            {entry.uncompressedSize === null
                              ? copy.unknown
                              : number.format(entry.uncompressedSize)}
                          </td>
                          <td className="px-3 py-2 font-mono">
                            {entry.compressedSize === null
                              ? copy.unknown
                              : number.format(entry.compressedSize)}
                          </td>
                          <td className="px-3 py-2">{entry.method}</td>
                          <td className="px-3 py-2 font-mono">
                            {entry.modifiedAt ?? copy.unknown}
                          </td>
                          <td className="px-3 py-2">
                            {entry.encrypted ? copy.yes : copy.no}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-muted-foreground mt-2 text-sm">
                  {copy.none}
                </p>
              )}
            </section>

            <section>
              <h3 className="text-sm font-semibold">{copy.diagnostics}</h3>
              {report.diagnostics.length ? (
                <ul className="mt-2 space-y-2">
                  {report.diagnostics.map((item, index) => (
                    <li
                      key={`${item.code}-${item.entryIndex ?? "file"}-${index}`}
                      className="bg-muted/35 rounded-md border p-3 text-sm"
                    >
                      <Badge variant="outline">{item.code}</Badge>
                      <p className="mt-2">{diagnosticCopy[item.code]}</p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-muted-foreground mt-2 text-sm">
                  {copy.none}
                </p>
              )}
            </section>

            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                onClick={() => void copyText(result.reportJson, locale)}
              >
                <Clipboard />
                {copy.copy}
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  downloadText(
                    result.reportJson,
                    "archive-report.json",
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
