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
  databaseDialectLabels,
  databaseDialects,
} from "@/lib/tools/database/types";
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

const diagnosticCopy: Record<string, { zh: string; en: string }> = {
  CONNECTION_DUPLICATE_KEY: {
    zh: "连接参数重复出现。",
    en: "A connection parameter is specified more than once.",
  },
  CONNECTION_EMBEDDED_PASSWORD: {
    zh: "连接串包含内嵌密码。",
    en: "The connection string contains an embedded password.",
  },
  CONNECTION_IGNORED_CREDENTIALS: {
    zh: "集成安全优先于内嵌的 SQL 用户名和密码。",
    en: "Integrated security takes precedence over embedded SQL credentials.",
  },
  CONNECTION_IGNORED_FRAGMENT: {
    zh: "SQLite 会忽略 URI 片段。",
    en: "SQLite ignores URI fragments.",
  },
  CONNECTION_INVALID_FRAGMENT: {
    zh: "连接 URI 不能包含片段。",
    en: "Connection URIs cannot contain a fragment.",
  },
  CONNECTION_INVALID_PERCENT_ENCODING: {
    zh: "百分号转义必须包含两个十六进制数字。",
    en: "Percent escapes must contain exactly two hexadecimal digits.",
  },
  CONNECTION_INVALID_PORT: {
    zh: "端口必须是 1 到 65535 之间的整数。",
    en: "A port must be an integer from 1 through 65535.",
  },
  CONNECTION_INVALID_SYNTAX: {
    zh: "连接串语法无效。",
    en: "The connection string syntax is invalid.",
  },
  CONNECTION_MISSING_ENDPOINT: {
    zh: "首版契约要求一个网络主机。",
    en: "The version 1 contract requires one network host.",
  },
  CONNECTION_PERSIST_SECURITY_INFO: {
    zh: "配置允许安全敏感的连接信息在连接后继续可用。",
    en: "Security-sensitive connection information is configured to remain available.",
  },
  CONNECTION_TLS_DISABLED: {
    zh: "传输加密被显式关闭或设为可选。",
    en: "Transport encryption is explicitly disabled or optional.",
  },
  CONNECTION_TRUST_BYPASS: {
    zh: "服务器证书信任校验被显式绕过。",
    en: "Server certificate trust validation is explicitly bypassed.",
  },
  CONNECTION_UNCLOSED_QUOTE: {
    zh: "引号或花括号值没有正确闭合。",
    en: "A quoted or braced value is not closed correctly.",
  },
  CONNECTION_UNKNOWN_OPTION: {
    zh: "该参数结构有效，但未检查其驱动专用语义。",
    en: "The option is structurally valid, but its driver-specific semantics were not evaluated.",
  },
  CONNECTION_UNSUPPORTED_AUTHORITY: {
    zh: "SQLite file URI 的 authority 只能为空或 localhost。",
    en: "SQLite file URI authority must be empty or localhost.",
  },
  CONNECTION_UNSUPPORTED_MULTI_HOST: {
    zh: "首版不支持多主机、故障转移或负载均衡连接串。",
    en: "Multi-host, failover, and load-balanced connection strings are outside version 1.",
  },
  CONNECTION_UNSUPPORTED_STYLE: {
    zh: "连接串样式不属于所选数据库的首版契约。",
    en: "The connection string style is outside the selected database's version 1 contract.",
  },
};

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    inspect: zh ? "检查" : "Inspect",
    sample: zh ? "载入示例" : "Load sample",
    upload: zh ? "导入连接串文件" : "Upload connection string file",
    clear: zh ? "清空" : "Clear",
    dialect: zh ? "数据库方言" : "Database dialect",
    source: zh ? "数据库连接串" : "Database connection string",
    sourcePlaceholder: zh
      ? "粘贴连接串；所有值默认隐藏且不会上传"
      : "Paste a connection string; all values stay hidden and are never uploaded",
    notice: zh
      ? "所有解析均在当前浏览器完成。组件值默认隐藏；复制、下载、历史和工作区输出只包含脱敏结构。工具不会连接数据库或验证凭据。"
      : "Parsing stays in this browser. Component values are hidden by default; copy, download, history, and workspace output contain only redacted structure. The tool never connects to a database or validates credentials.",
    results: zh ? "检查结果" : "Inspection results",
    components: zh ? "组件" : "Components",
    errors: zh ? "错误" : "Errors",
    warnings: zh ? "警告" : "Warnings",
    info: zh ? "提示" : "Info",
    diagnostics: zh ? "诊断" : "Diagnostics",
    noDiagnostics: zh ? "未发现问题。" : "No diagnostics found.",
    empty: zh
      ? "选择数据库方言、输入或导入连接串后运行检查。"
      : "Choose a database dialect, enter or upload a connection string, then run the inspection.",
    hidden: zh ? "已隐藏" : "hidden",
    notRetained: zh ? "原始值未保留" : "original value not retained",
    reveal: zh ? "揭示组件值" : "Reveal component value",
    hide: zh ? "隐藏组件值" : "Hide component value",
    sensitive: zh ? "敏感" : "sensitive",
    copyReport: zh ? "复制脱敏报告" : "Copy redacted report",
    downloadReport: zh ? "下载脱敏报告" : "Download redacted report",
    copyFailed: zh ? "复制失败" : "Copy failed",
    downloaded: zh ? "已开始下载" : "Download started",
    emptyInput: zh
      ? "请输入数据库连接串。"
      : "Enter a database connection string.",
    tooLarge: zh ? "输入不能超过 512 KiB。" : "Input is limited to 512 KiB.",
    invalidText: zh
      ? "文件必须是有效的 UTF-8 文本。"
      : "The file must contain valid UTF-8 text.",
    invalidInput: zh
      ? "数据库连接串输入无效。"
      : "Invalid database connection input.",
    dialectNames: databaseDialectLabels,
    categoryNames: {
      endpoint: zh ? "端点" : "endpoint",
      database: zh ? "数据库" : "database",
      authentication: zh ? "认证" : "authentication",
      option: zh ? "选项" : "option",
      file: zh ? "文件" : "file",
    },
    severityNames: {
      error: zh ? "错误" : "error",
      warning: zh ? "警告" : "warning",
      info: zh ? "提示" : "info",
    },
  };
}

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
  const copy = copyFor(locale);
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
    try {
      await copyText(inspection.report, locale);
    } catch {
      toast.error(copy.copyFailed);
    }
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
