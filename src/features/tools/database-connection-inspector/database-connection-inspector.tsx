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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { WorkspaceCodeEditor as CodeEditor } from "@/features/tools/workspace-fields";
import type { Locale } from "@/lib/i18n/config";
import {
  databaseConnectionInspectorCopyFor,
  databaseConnectionInspectorDiagnosticCopyFor,
} from "@/lib/i18n/tool-copy/database-connection-inspector";
import { databaseDialects } from "@/lib/tools/database/types";
import {
  inspectConnectionString,
  maximumConnectionStringInputBytes,
  redactConnectionStringInspection,
} from "@/lib/tools/database-connection/transform";
import type {
  ConnectionStringInspection,
  DatabaseDialect,
  RedactedConnectionStringInspection,
} from "@/lib/tools/database-connection/types";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import type { StrictTextFilePolicy } from "@/lib/tools/text/file-import";
import { getCodeLanguage } from "../data-format/editor-language";
import { getEditorHistoryControls } from "../editor-history";
import {
  TextFileOverwriteDialog,
  useStrictTextFileImport,
} from "../text/strict-text-file-import";
import { copyText, downloadText } from "../text/text-tool-shared";
import { ToolErrorAlert } from "../tool-feedback-shared";

const samples: Record<DatabaseDialect, string> = {
  postgresql:
    "postgresql://app_user:replace-me@db.example.test:5432/app?sslmode=require",
  mysql:
    "mysql://app_user:replace-me@db.example.test:3306/app?ssl-mode=VERIFY_IDENTITY",
  mariadb: "mariadb://app_user:replace-me@db.example.test:3306/app?ssl=true",
  sqlite: "file:/var/data/app.sqlite?mode=ro&cache=shared",
  sqlserver:
    "Server=db.example.test;Initial Catalog=app;User ID=app_user;Password=replace-me;Encrypt=True;TrustServerCertificate=False;",
};

const filePolicy = {
  extensions: [".txt", ".conf"],
  mimeTypes: ["text/plain"],
} as const satisfies StrictTextFilePolicy;

function isRedactedInspection(
  value: unknown,
): value is RedactedConnectionStringInspection {
  if (!value || typeof value !== "object") return false;
  const inspection = value as Partial<RedactedConnectionStringInspection>;
  return (
    inspection.schemaVersion === 1 &&
    databaseDialects.includes(inspection.dialect as DatabaseDialect) &&
    Array.isArray(inspection.components) &&
    inspection.components.every(
      (component) =>
        component &&
        typeof component === "object" &&
        typeof component.key === "string" &&
        typeof component.normalizedKey === "string" &&
        typeof component.category === "string" &&
        typeof component.sensitive === "boolean" &&
        typeof component.sourceOrder === "number" &&
        !("value" in component),
    ) &&
    Array.isArray(inspection.diagnostics) &&
    typeof inspection.report === "string" &&
    typeof inspection.summary?.errors === "number" &&
    typeof inspection.summary?.warnings === "number" &&
    typeof inspection.summary?.info === "number"
  );
}

type InspectionView =
  ConnectionStringInspection | RedactedConnectionStringInspection;

export function DatabaseConnectionInspector({ locale }: { locale: Locale }) {
  const copy = databaseConnectionInspectorCopyFor(locale);
  const diagnosticCopy = databaseConnectionInspectorDiagnosticCopyFor(locale);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [dialect, setDialect] = React.useState<DatabaseDialect>("postgresql");
  const [source, setSource] = React.useState("");
  const [inspection, setInspection] = React.useState<InspectionView | null>(
    null,
  );
  const [error, setError] = React.useState<string | null>(null);
  const [sourceWasImported, setSourceWasImported] = React.useState(false);
  const [revealed, setRevealed] = React.useState<Set<number>>(new Set());
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  useToolTextOutput(inspection?.report ?? "");
  const fileImport = useStrictTextFileImport({
    locale,
    value: source,
    targetLabel: copy.source,
    policy: filePolicy,
    maximumBytes: maximumConnectionStringInputBytes,
    errorMessage: (fileError) =>
      fileError === "FILE_TOO_LARGE" ? copy.tooLarge : copy.invalidText,
    onImport: (value) => {
      setSource(value);
      setSourceWasImported(true);
      resetResult();
    },
  });

  const resetResult = React.useCallback(() => {
    setInspection(null);
    setError(null);
    setRevealed(new Set());
  }, []);

  function updateSource(next: string) {
    setSource(next);
    setSourceWasImported(false);
    fileImport.clearFileError();
    resetResult();
  }

  function updateDialect(next: DatabaseDialect) {
    setDialect(next);
    resetResult();
  }

  React.useEffect(
    () =>
      registerRestore({
        kind: "database-connection-inspector",
        hasContent: () => Boolean(source || inspection),
        restore: (snapshot: ToolHistorySnapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "database-connection-inspector" ||
            !isRedactedInspection(snapshot.state)
          )
            return;
          setDialect(snapshot.state.dialect);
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
    const result = inspectConnectionString({ dialect, source });
    if (!result.ok) {
      setInspection(null);
      setRevealed(new Set());
      setError(
        result.error.code === "EMPTY_INPUT"
          ? copy.emptyInput
          : result.error.code === "LIMIT_EXCEEDED"
            ? copy.tooLarge
            : copy.invalidInput,
      );
      return;
    }
    setInspection(result.value);
    setError(null);
    setRevealed(new Set());
    const redacted = redactConnectionStringInspection(result.value);
    if (sourceWasImported) return;
    void recordSuccess({
      action: "inspect",
      startedAt,
      input: {
        dialect,
        bytes: new TextEncoder().encode(source).byteLength,
      },
      output: {
        style: redacted.style,
        components: redacted.components.length,
        summary: redacted.summary,
        report: redacted.report,
      },
      detail: `${copy.dialectNames[dialect]} · ${redacted.components.length} components · ${redacted.summary.errors} errors`,
      snapshot: {
        version: 1,
        kind: "database-connection-inspector",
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
    downloadText(inspection.report, "database-connection-inspection.txt");
    toast.success(copy.downloaded);
  }

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-muted/20 flex flex-wrap gap-2 border-b p-3">
        <Button type="button" size="sm" onClick={run}>
          <Play />
          {copy.inspect}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => updateSource(samples[dialect])}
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
          <div className="grid gap-2 sm:grid-cols-[12rem_1fr] sm:items-end">
            <label className="grid gap-1 text-xs font-semibold">
              {copy.dialect}
              <Select
                value={dialect}
                onValueChange={(value) =>
                  updateDialect(value as DatabaseDialect)
                }
              >
                <SelectTrigger controlSize="sm" aria-label={copy.dialect}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {databaseDialects.map((item) => (
                    <SelectItem key={item} value={item}>
                      {copy.dialectNames[item]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </label>
            <h2
              id="database-connection-source-label"
              className="text-xs font-semibold sm:pb-2"
            >
              {copy.source}
            </h2>
          </div>
          <CodeEditor
            ariaLabelledBy="database-connection-source-label"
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
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[
                  [copy.components, inspection.components.length],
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
                <h3 className="mb-2 text-xs font-semibold">
                  {copy.components}
                </h3>
                <ol className="divide-y rounded-md border">
                  {inspection.components.map((component, index) => {
                    const hasValue = "value" in component;
                    const visible = hasValue && revealed.has(index);
                    return (
                      <li
                        key={`${component.sourceOrder}-${component.key}`}
                        className="flex items-center gap-2 px-3 py-2 text-xs"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <code className="font-semibold">
                              {component.key}
                            </code>
                            <span className="bg-muted rounded px-1.5 py-0.5">
                              {
                                copy.categoryNames[
                                  component.category as keyof typeof copy.categoryNames
                                ]
                              }
                            </span>
                            {component.sensitive ? (
                              <span className="rounded bg-amber-500/10 px-1.5 py-0.5 text-amber-800 dark:text-amber-200">
                                {copy.sensitive}
                              </span>
                            ) : null}
                          </div>
                          <p className="mt-1 font-mono text-[11px] break-all">
                            {visible
                              ? (
                                  component as ConnectionStringInspection["components"][number]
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
                        key={`${item.code}-${item.path ?? "global"}-${index}`}
                        className="rounded-md border px-3 py-2 text-xs"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold uppercase">
                            {copy.severityNames[item.severity]}
                          </span>
                          <code>{item.code}</code>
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
