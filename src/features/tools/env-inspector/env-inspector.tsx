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
  inspectDotenv,
  maximumDotenvInputBytes,
  redactDotenvInspection,
} from "@/lib/tools/dotenv/transform";
import type {
  DotenvInspection,
  RedactedDotenvInspection,
} from "@/lib/tools/dotenv/types";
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

const sample = [
  "# Application environment",
  "APP_NAME=Example",
  "NODE_ENV=production",
  "PUBLIC_URL=https://example.test",
  "DATABASE_URL=postgres://user:password@example.test/app",
  "export API_TOKEN='replace-me'",
].join("\n");

const filePolicy = {
  extensions: [".env"],
  mimeTypes: ["text/plain"],
} as const satisfies StrictTextFilePolicy;

const diagnosticCopy: Record<string, { zh: string; en: string }> = {
  DOTENV_INVALID_LINE: {
    zh: "赋值行必须包含等号。",
    en: "Assignments require an equals sign.",
  },
  DOTENV_INVALID_KEY: {
    zh: "环境变量名无效。",
    en: "The environment variable name is invalid.",
  },
  DOTENV_DUPLICATE_KEY: {
    zh: "变量重复赋值；常见 dotenv 加载器会采用最后一个值。",
    en: "The variable is assigned more than once; common dotenv loaders use the last value.",
  },
  DOTENV_EMPTY_VALUE: {
    zh: "变量值为空。",
    en: "The variable has an empty value.",
  },
  DOTENV_UNCLOSED_QUOTE: {
    zh: "引号值必须在同一行闭合。",
    en: "Quoted values must close on the same line.",
  },
  DOTENV_TRAILING_CONTENT: {
    zh: "引号值后只能出现空白或注释。",
    en: "Only whitespace or a comment may follow a quoted value.",
  },
  DOTENV_SENSITIVE_VALUE: {
    zh: "该变量可能包含敏感配置，报告中始终脱敏。",
    en: "This variable may contain sensitive configuration and is always redacted from reports.",
  },
  DOTENV_NO_ENTRIES: {
    zh: "没有找到环境变量赋值。",
    en: "No environment variable assignments were found.",
  },
};

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    analyze: zh ? "检查" : "Inspect",
    sample: zh ? "载入示例" : "Load sample",
    upload: zh ? "导入 .env 文件" : "Upload .env file",
    clear: zh ? "清空" : "Clear",
    source: zh ? "dotenv 输入" : "dotenv input",
    sourcePlaceholder: zh
      ? "粘贴 .env 内容；值不会上传"
      : "Paste .env content; values are never uploaded",
    notice: zh
      ? "所有检查均在当前浏览器完成。所有值默认隐藏，复制、下载、历史和工作区输出不包含任何原始值。"
      : "Inspection stays in this browser. All values are hidden by default, and copy, download, history, and workspace output contain no original values.",
    results: zh ? "检查结果" : "Inspection results",
    entries: zh ? "变量" : "Entries",
    errors: zh ? "错误" : "Errors",
    warnings: zh ? "警告" : "Warnings",
    info: zh ? "提示" : "Info",
    diagnostics: zh ? "诊断" : "Diagnostics",
    noDiagnostics: zh ? "未发现问题。" : "No diagnostics found.",
    empty: zh
      ? "输入或导入 dotenv 内容后运行检查。"
      : "Enter or upload dotenv content, then run the inspection.",
    hidden: zh ? "已隐藏" : "hidden",
    notRetained: zh ? "历史未保留原值" : "original value not retained",
    reveal: zh ? "揭示变量值" : "Reveal variable value",
    hide: zh ? "隐藏变量值" : "Hide variable value",
    exported: zh ? "export 前缀" : "export prefix",
    sensitive: zh ? "疑似敏感" : "possibly sensitive",
    line: zh ? "行" : "line",
    copyReport: zh ? "复制脱敏报告" : "Copy redacted report",
    downloadReport: zh ? "下载脱敏报告" : "Download redacted report",
    copyFailed: zh ? "复制失败" : "Copy failed",
    downloaded: zh ? "已开始下载" : "Download started",
    emptyInput: zh ? "请输入 dotenv 内容。" : "Enter dotenv content.",
    tooLarge: zh ? "输入不能超过 512 KiB。" : "Input is limited to 512 KiB.",
    invalidText: zh
      ? "文件必须是有效的 UTF-8 文本。"
      : "The file must contain valid UTF-8 text.",
    invalidInput: zh ? "dotenv 输入无效。" : "Invalid dotenv input.",
  };
}

function isRedactedInspection(
  value: unknown,
): value is RedactedDotenvInspection {
  if (!value || typeof value !== "object") return false;
  const inspection = value as Partial<RedactedDotenvInspection>;
  return (
    Array.isArray(inspection.entries) &&
    inspection.entries.every(
      (entry) =>
        entry &&
        typeof entry === "object" &&
        typeof entry.key === "string" &&
        typeof entry.line === "number" &&
        typeof entry.column === "number" &&
        typeof entry.exported === "boolean" &&
        typeof entry.sensitive === "boolean" &&
        !("value" in entry),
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
  const copy = copyFor(locale);
  if (code === "EMPTY_INPUT") return copy.emptyInput;
  if (code === "LIMIT_EXCEEDED") return copy.tooLarge;
  if (code === "INVALID_INPUT") return copy.invalidInput;
  return fallback;
}

type InspectionView = DotenvInspection | RedactedDotenvInspection;

export function EnvInspector({ locale }: { locale: Locale }) {
  const copy = copyFor(locale);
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
    maximumBytes: maximumDotenvInputBytes,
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
        kind: "env-inspector",
        hasContent: () => Boolean(source || inspection),
        restore: (snapshot: ToolHistorySnapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "env-inspector" ||
            !isRedactedInspection(snapshot.state)
          )
            return;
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
    const result = inspectDotenv(source);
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
    const redacted = redactDotenvInspection(result.value);
    if (sourceWasImported) return;
    void recordSuccess({
      action: "analyze",
      startedAt,
      input: {
        bytes: new TextEncoder().encode(source).byteLength,
      },
      output: {
        entries: redacted.entries.length,
        summary: redacted.summary,
        report: redacted.report,
      },
      detail: `${redacted.entries.length} entries · ${redacted.summary.errors} errors · ${redacted.summary.warnings} warnings`,
      snapshot: {
        version: 1,
        kind: "env-inspector",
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
    try {
      await copyText(inspection.report, locale);
    } catch {
      toast.error(copy.copyFailed);
    }
  }

  function downloadReport() {
    if (!inspection) return;
    downloadText(inspection.report, "env-inspection.txt");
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
          <h2 id="env-inspector-source-label" className="text-xs font-semibold">
            {copy.source}
          </h2>
          <CodeEditor
            ariaLabelledBy="env-inspector-source-label"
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
            <p
              role="alert"
              className="border-destructive/40 bg-destructive/5 text-destructive rounded-md border p-3 text-xs"
            >
              {fileImport.fileError}
            </p>
          ) : null}
          {error ? (
            <p
              role="alert"
              className="border-destructive/40 bg-destructive/5 text-destructive rounded-md border p-3 text-xs"
            >
              {error}
            </p>
          ) : null}
        </section>

        <section className="flex min-h-96 flex-col gap-4 p-3">
          <h2 className="text-xs font-semibold">{copy.results}</h2>
          {inspection ? (
            <>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[
                  [copy.entries, inspection.entries.length],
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
                <h3 className="mb-2 text-xs font-semibold">{copy.entries}</h3>
                <ol className="divide-y rounded-md border">
                  {inspection.entries.map((entry, index) => {
                    const hasValue = "value" in entry;
                    const visible = hasValue && revealed.has(index);
                    return (
                      <li
                        key={`${entry.line}-${entry.key}-${index}`}
                        className="flex items-center gap-2 px-3 py-2 text-xs"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <code className="font-semibold">{entry.key}</code>
                            <span className="text-muted-foreground">
                              {copy.line} {entry.line}
                            </span>
                            {entry.exported ? (
                              <span className="rounded bg-sky-500/10 px-1.5 py-0.5 text-sky-800 dark:text-sky-200">
                                {copy.exported}
                              </span>
                            ) : null}
                            {entry.sensitive ? (
                              <span className="rounded bg-amber-500/10 px-1.5 py-0.5 text-amber-800 dark:text-amber-200">
                                {copy.sensitive}
                              </span>
                            ) : null}
                          </div>
                          <p className="mt-1 font-mono text-[11px] break-all">
                            {visible
                              ? (entry as DotenvInspection["entries"][number])
                                  .value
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
                          {diagnosticCopy[item.code]?.[locale] ?? item.message}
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
