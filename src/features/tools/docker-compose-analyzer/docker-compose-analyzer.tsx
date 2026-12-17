"use client";

import {
  Clipboard,
  Download,
  Eraser,
  Eye,
  EyeOff,
  FileUp,
  Play,
  ShieldCheck,
} from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { useToolExecutionHistory } from "@/components/layout/tool-history-provider";
import { useToolTextOutput } from "@/components/layout/tool-workspace-provider";
import { Button } from "@/components/ui/button";
import { WorkspaceCodeEditor as CodeEditor } from "@/features/tools/workspace-fields";
import type { Locale } from "@/lib/i18n/config";
import {
  dockerComposeAnalyzerCopyFor,
  dockerComposeAnalyzerDiagnosticCopyFor,
} from "@/lib/i18n/tool-copy/docker-compose-analyzer";
import {
  inspectDockerCompose,
  maximumDockerComposeInputBytes,
  redactDockerComposeInspection,
} from "@/lib/tools/docker-compose/transform";
import type {
  DockerComposeInspection,
  RedactedDockerComposeInspection,
} from "@/lib/tools/docker-compose/types";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import type { StrictTextFilePolicy } from "@/lib/tools/text/file-import";
import { getCodeLanguage } from "../data-format/editor-language";
import { getEditorHistoryControls } from "../editor-history";
import {
  strictTextFileErrorMessage,
  TextFileOverwriteDialog,
  useStrictTextFileImport,
} from "../text/strict-text-file-import";
import { copyText, downloadText } from "../text/text-tool-shared";
import { ToolErrorAlert } from "../tool-feedback-shared";

const sample = [
  "services:",
  "  web:",
  "    image: nginx:1.27-alpine",
  "    ports:",
  '      - "127.0.0.1:8080:80"',
  "    depends_on:",
  "      - api",
  "    networks:",
  "      - frontend",
  "  api:",
  "    image: node:24-alpine",
  "    environment:",
  "      NODE_ENV: production",
  "    volumes:",
  "      - app-data:/srv/data",
  "    networks:",
  "      - frontend",
  "networks:",
  "  frontend:",
  "volumes:",
  "  app-data:",
].join("\n");

const filePolicy = {
  extensions: [".yaml", ".yml"],
  mimeTypes: ["application/yaml", "text/yaml", "text/plain"],
} as const satisfies StrictTextFilePolicy;

function isRedactedInspection(
  value: unknown,
): value is RedactedDockerComposeInspection {
  if (!value || typeof value !== "object") return false;
  const inspection = value as Partial<RedactedDockerComposeInspection>;
  return (
    Array.isArray(inspection.services) &&
    inspection.services.every(
      (service) =>
        service &&
        typeof service.name === "string" &&
        typeof service.line === "number" &&
        typeof service.fieldCount === "number" &&
        typeof service.dependencyCount === "number" &&
        typeof service.networkCount === "number" &&
        typeof service.volumeCount === "number" &&
        typeof service.portCount === "number",
    ) &&
    Array.isArray(inspection.resources) &&
    inspection.resources.every(
      (resource) =>
        resource &&
        typeof resource.name === "string" &&
        typeof resource.line === "number" &&
        ["network", "volume", "secret", "config"].includes(resource.kind),
    ) &&
    Array.isArray(inspection.fields) &&
    inspection.fields.every(
      (field) =>
        field &&
        typeof field.path === "string" &&
        typeof field.label === "string" &&
        typeof field.line === "number" &&
        typeof field.column === "number" &&
        typeof field.sensitive === "boolean" &&
        !("value" in field),
    ) &&
    Array.isArray(inspection.diagnostics) &&
    typeof inspection.report === "string" &&
    Boolean(inspection.summary) &&
    typeof inspection.summary?.errors === "number" &&
    typeof inspection.summary?.warnings === "number" &&
    typeof inspection.summary?.info === "number"
  );
}

function localizeExecutionError(
  code: string,
  locale: Locale,
  fallback: string,
) {
  const copy = dockerComposeAnalyzerCopyFor(locale);
  if (code === "EMPTY_INPUT") return copy.emptyInput;
  if (code === "LIMIT_EXCEEDED") return copy.tooLarge;
  if (code === "INVALID_INPUT") return copy.invalidInput;
  return fallback;
}

type InspectionView = DockerComposeInspection | RedactedDockerComposeInspection;

export function DockerComposeAnalyzer({ locale }: { locale: Locale }) {
  const copy = dockerComposeAnalyzerCopyFor(locale);
  const diagnosticCopy = dockerComposeAnalyzerDiagnosticCopyFor(locale);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [source, setSource] = React.useState("");
  const [inspection, setInspection] = React.useState<InspectionView | null>(
    null,
  );
  const [error, setError] = React.useState<string | null>(null);
  const [sourceWasImported, setSourceWasImported] = React.useState(false);
  const [revealed, setRevealed] = React.useState<Set<number>>(new Set());
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  useToolTextOutput(inspection?.report ?? "");

  const resetResult = React.useCallback(() => {
    setInspection(null);
    setError(null);
    setRevealed(new Set());
  }, []);
  const fileImport = useStrictTextFileImport({
    locale,
    value: source,
    targetLabel: copy.source,
    policy: filePolicy,
    maximumBytes: maximumDockerComposeInputBytes,
    errorMessage: (fileError) =>
      fileError === "FILE_TOO_LARGE"
        ? copy.tooLarge
        : fileError === "INVALID_UTF8" || fileError === "READ_FAILED"
          ? copy.invalidText
          : strictTextFileErrorMessage(fileError, locale),
    onImport: (value) => {
      setSource(value);
      setSourceWasImported(true);
      resetResult();
    },
  });

  function updateSource(next: string) {
    setSource(next);
    setSourceWasImported(false);
    fileImport.clearFileError();
    resetResult();
  }

  React.useEffect(
    () =>
      registerRestore({
        kind: "docker-compose-analyzer",
        hasContent: () => Boolean(source || inspection),
        restore: (snapshot: ToolHistorySnapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "docker-compose-analyzer" ||
            !isRedactedInspection(snapshot.state)
          ) {
            return;
          }
          setSource("");
          setSourceWasImported(false);
          setInspection(snapshot.state);
          setError(null);
          setRevealed(new Set());
        },
      }),
    [inspection, registerRestore, source],
  );

  function run() {
    const startedAt = Date.now();
    const result = inspectDockerCompose(source);
    if (!result.ok) {
      setInspection(null);
      setError(
        localizeExecutionError(result.error.code, locale, result.error.message),
      );
      setRevealed(new Set());
      return;
    }
    setInspection(result.value);
    setError(null);
    setRevealed(new Set());
    const redacted = redactDockerComposeInspection(result.value);
    if (sourceWasImported) return;
    void recordSuccess({
      action: "analyze",
      startedAt,
      input: {
        bytes: new TextEncoder().encode(source).byteLength,
      },
      output: {
        services: redacted.services.length,
        resources: redacted.resources.length,
        fields: redacted.fields.length,
        summary: redacted.summary,
        report: redacted.report,
      },
      detail: `${redacted.services.length} services · ${redacted.resources.length} resources · ${redacted.summary.errors} errors · ${redacted.summary.warnings} warnings`,
      snapshot: {
        version: 1,
        kind: "docker-compose-analyzer",
        state: redacted,
      },
    });
  }

  function clear() {
    setSource("");
    setSourceWasImported(false);
    fileImport.clearFileError();
    resetResult();
  }

  async function copyReport() {
    if (!inspection) return;
    await copyText(inspection.report, locale);
  }

  function downloadReport() {
    if (!inspection) return;
    downloadText(inspection.report, "docker-compose-analysis.txt");
    toast.success(copy.downloaded);
  }

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-muted/20 flex flex-wrap gap-2 border-b p-3">
        <Button type="button" size="sm" onClick={run}>
          <Play />
          {copy.analyze}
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
        <Button type="button" size="sm" variant="ghost" onClick={clear}>
          <Eraser />
          {copy.clear}
        </Button>
      </div>

      <p className="flex items-start gap-2 border-b px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" />
        {copy.notice}
      </p>

      <div className="grid flex-1 lg:grid-cols-2 lg:divide-x">
        <section className="flex min-h-96 flex-col gap-3 p-3">
          <h2
            id="docker-compose-analyzer-source-label"
            className="text-xs font-semibold"
          >
            {copy.source}
          </h2>
          <CodeEditor
            ariaLabelledBy="docker-compose-analyzer-source-label"
            value={source}
            placeholder={copy.sourcePlaceholder}
            language={getCodeLanguage("plain-text")}
            languageName="plain-text"
            className="min-h-80 flex-1 text-xs"
            historyControls={getEditorHistoryControls(locale)}
            workspacePersistenceDisabled={sourceWasImported}
            onChange={updateSource}
          />
          {fileImport.fileError ? (
            <ToolErrorAlert variant="banner">
              {fileImport.fileError}
            </ToolErrorAlert>
          ) : null}
          {error ? (
            <ToolErrorAlert variant="banner">{error}</ToolErrorAlert>
          ) : null}
        </section>

        <section className="flex min-h-96 flex-col gap-4 p-3">
          <h2 className="text-xs font-semibold">{copy.results}</h2>
          {inspection ? (
            <>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-6">
                {[
                  [copy.services, inspection.services.length],
                  [copy.resources, inspection.resources.length],
                  [copy.fields, inspection.fields.length],
                  [copy.errors, inspection.summary.errors],
                  [copy.warnings, inspection.summary.warnings],
                  [copy.info, inspection.summary.info],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-md border p-2">
                    <p className="text-muted-foreground text-[11px]">{label}</p>
                    <p className="mt-1 text-lg font-semibold">{value}</p>
                  </div>
                ))}
              </div>

              <div>
                <h3 className="mb-2 text-xs font-semibold">{copy.services}</h3>
                <div className="flex flex-wrap gap-2">
                  {inspection.services.map((service) => (
                    <span
                      key={service.name}
                      className="rounded-md border px-2 py-1 text-xs"
                    >
                      <code>{service.name}</code>{" "}
                      <span className="text-muted-foreground">
                        {copy.line} {service.line}
                      </span>
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="mb-2 text-xs font-semibold">{copy.fields}</h3>
                <ol className="max-h-96 divide-y overflow-auto rounded-md border">
                  {inspection.fields.map((field, index) => {
                    const hasValue = "value" in field;
                    const visible = hasValue && revealed.has(index);
                    return (
                      <li
                        key={`${field.path}-${field.line}-${index}`}
                        className="flex items-center gap-2 px-3 py-2 text-xs"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <code className="break-all">{field.path}</code>
                            <span className="text-muted-foreground">
                              {copy.line} {field.line}:{field.column}
                            </span>
                            {field.sensitive ? (
                              <span className="rounded bg-amber-500/10 px-1.5 py-0.5 text-amber-800 dark:text-amber-200">
                                {copy.sensitive}
                              </span>
                            ) : null}
                          </div>
                          <p className="mt-1 font-mono text-[11px] break-all whitespace-pre-wrap">
                            {visible
                              ? (
                                  field as DockerComposeInspection["fields"][number]
                                ).value
                              : `[${hasValue ? copy.hidden : copy.notRetained}]`}
                          </p>
                        </div>
                        {hasValue ? (
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            aria-label={visible ? copy.hide : copy.reveal}
                            onClick={() =>
                              setRevealed((current) => {
                                const next = new Set(current);
                                if (next.has(index)) next.delete(index);
                                else next.add(index);
                                return next;
                              })
                            }
                          >
                            {visible ? <EyeOff /> : <Eye />}
                          </Button>
                        ) : null}
                      </li>
                    );
                  })}
                </ol>
              </div>

              <div>
                <h3 className="mb-2 text-xs font-semibold">
                  {copy.diagnostics}
                </h3>
                {inspection.diagnostics.length ? (
                  <ol className="space-y-1">
                    {inspection.diagnostics.map((item, index) => (
                      <li
                        key={`${item.code}-${item.location?.line ?? 0}-${index}`}
                        className="rounded-md border px-3 py-2 text-xs"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold uppercase">
                            {item.severity}
                          </span>
                          <code>{item.code}</code>
                          {item.location ? (
                            <span className="text-muted-foreground">
                              {copy.line} {item.location.line}:
                              {item.location.column}
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-1">
                          {diagnosticCopy[item.code] ?? item.message}
                        </p>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="text-muted-foreground text-xs">
                    {copy.noDiagnostics}
                  </p>
                )}
              </div>

              <div className="mt-auto flex flex-wrap gap-2 border-t pt-3">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void copyReport()}
                >
                  <Clipboard />
                  {copy.copyReport}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={downloadReport}
                >
                  <Download />
                  {copy.downloadReport}
                </Button>
              </div>
            </>
          ) : (
            <p className="text-muted-foreground text-sm">{copy.empty}</p>
          )}
        </section>
      </div>
      <TextFileOverwriteDialog {...fileImport.overwriteDialogProps} />
    </div>
  );
}
