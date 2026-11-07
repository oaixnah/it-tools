"use client";

import {
  BadgeCheck,
  Clipboard,
  Download,
  Eraser,
  FileJson2,
  Play,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { useToolExecutionHistory } from "@/components/layout/tool-history-provider";
import {
  useToolPresetAdapter,
  useToolTextOutput,
} from "@/components/layout/tool-workspace-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { compactCheckboxLabelClasses } from "@/components/ui/control-size";
import { WorkspaceCodeEditor as CodeEditor } from "@/features/tools/workspace-fields";
import type { Locale } from "@/lib/i18n/config";
import { validateConventionalCommit } from "@/lib/tools/git-workflow/conventional-commit";
import type {
  ConventionalCommitValidation,
  GitWorkflowDiagnostic,
} from "@/lib/tools/git-workflow/types";
import type { ToolError } from "@/lib/tools/types";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { getCodeLanguage } from "../data-format/editor-language";
import { getEditorHistoryControls } from "../editor-history";
import { copyText, downloadText } from "../text/text-tool-shared";

interface ValidatorState {
  message: string;
  showWarnings: boolean;
}

const defaultState: ValidatorState = { message: "", showWarnings: true };
const sample = [
  "feat(parser)!: support deterministic footer parsing",
  "",
  "Preserve body lines while parsing the final footer block.",
  "",
  "BREAKING CHANGE: legacy footer continuations are rejected",
  "Refs: #42",
].join("\n");

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    validate: zh ? "校验提交消息" : "Validate commit message",
    sample: zh ? "载入示例" : "Load sample",
    reset: zh ? "重置" : "Reset",
    input: zh ? "Conventional Commit 消息" : "Conventional Commit message",
    inputHelp: zh
      ? "最多 64 KiB、1,000 行、每行 512 字节；不会读取仓库或调用 Git。"
      : "Up to 64 KiB, 1,000 lines, and 512 bytes per line. No repository is read and Git is never invoked.",
    placeholder: "feat(parser): accept deterministic input",
    showWarnings: zh ? "显示长度与风格警告" : "Show length and style warnings",
    privacy: zh
      ? "所有解析都在当前浏览器完成，不访问 .git 或远端。历史仅在你启用后保存；安全预设不含提交消息文本。"
      : "All parsing stays in this browser; .git and remotes are never accessed. History is saved only if enabled, and safe presets exclude commit message text.",
    boundary: zh
      ? "结果只判断首版语法与团队约定，不证明变更内容、issue 关联或发布语义正确。"
      : "Results check only the version-one syntax and conventions. They do not prove the change, issue link, or release meaning is correct.",
    report: zh ? "校验报告" : "Validation report",
    valid: zh ? "有效" : "Valid",
    invalid: zh ? "需要修正" : "Needs changes",
    errors: zh ? "错误" : "errors",
    warnings: zh ? "警告" : "warnings",
    type: zh ? "类型" : "Type",
    scope: zh ? "范围" : "Scope",
    breaking: zh ? "破坏性变更" : "Breaking",
    yes: zh ? "是" : "Yes",
    no: zh ? "否" : "No",
    none: zh ? "无" : "None",
    diagnostics: zh ? "诊断" : "Diagnostics",
    noDiagnostics: zh ? "没有诊断。" : "No diagnostics.",
    copy: zh ? "复制 JSON" : "Copy JSON",
    download: zh ? "下载 JSON" : "Download JSON",
    copied: zh ? "已复制报告" : "Report copied",
    copyFailed: zh ? "复制失败" : "Copy failed",
    downloaded: zh ? "已开始下载" : "Download started",
    empty: zh
      ? "输入提交消息后运行校验。"
      : "Enter a commit message, then validate it.",
  };
}

function validState(value: unknown): value is ValidatorState {
  if (!value || typeof value !== "object") return false;
  const state = value as Partial<ValidatorState>;
  return (
    typeof state.message === "string" && typeof state.showWarnings === "boolean"
  );
}

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  if (error.code === "EMPTY_INPUT") return "请输入提交消息。";
  if (error.code === "LIMIT_EXCEEDED")
    return "提交消息不能超过 64 KiB、1,000 行或每行 512 字节。";
  return "提交消息必须是有效文本且不能包含 NUL 字节。";
}

function diagnosticMessage(item: GitWorkflowDiagnostic, locale: Locale) {
  if (locale === "en") return item.message;
  const messages: Record<string, string> = {
    INVALID_HEADER: "首行必须使用 <类型>[可选范围][!]: <描述>。",
    UNSUPPORTED_TYPE: "提交类型不在首版内置目录中。",
    HEADER_TOO_LONG: "首行超过 100 个 UTF-16 代码单元。",
    DESCRIPTION_TOO_LONG: "描述超过 72 个 UTF-16 代码单元。",
    DESCRIPTION_TRAILING_PERIOD: "描述按约定不以句点结尾。",
    MISSING_BLANK_LINE: "正文或 footer 与首行之间必须有空行。",
    TOO_MANY_FOOTERS: "Footer 不能超过 100 项。",
    EMPTY_FOOTER_VALUE: "Footer 必须包含值。",
    DUPLICATE_FOOTER: "Footer Token 重复。",
    BREAKING_DETAIL_MISSING:
      "破坏性首行应使用 BREAKING CHANGE footer 说明细节。",
  };
  return messages[item.code] ?? item.message;
}

export function ConventionalCommitValidator({ locale }: { locale: Locale }) {
  const copy = copyFor(locale);
  const [state, setState] = React.useState(defaultState);
  const [result, setResult] =
    React.useState<ConventionalCommitValidation | null>(null);
  const [error, setError] = React.useState<ToolError | null>(null);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  useToolTextOutput(result?.artifact.content ?? "");

  const clearResult = React.useCallback(() => {
    setResult(null);
    setError(null);
  }, []);

  useToolPresetAdapter({
    kind: "conventional-commit-validator",
    version: 1,
    capture: () => ({ showWarnings: state.showWarnings }),
    apply: (value) => {
      if (
        !value ||
        typeof value !== "object" ||
        typeof (value as { showWarnings?: unknown }).showWarnings !== "boolean"
      )
        return false;
      setState((current) => ({
        ...current,
        showWarnings: (value as { showWarnings: boolean }).showWarnings,
      }));
      clearResult();
      return true;
    },
  });

  React.useEffect(
    () =>
      registerRestore({
        kind: "conventional-commit-validator",
        hasContent: () => state.message !== "" || Boolean(result),
        restore: (snapshot: ToolHistorySnapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "conventional-commit-validator" ||
            !validState(snapshot.state)
          )
            return;
          const next = validateConventionalCommit(snapshot.state.message);
          setState(snapshot.state);
          setResult(next.ok ? next.value : null);
          setError(next.ok ? null : next.error);
        },
      }),
    [registerRestore, result, state.message],
  );

  function update(patch: Partial<ValidatorState>) {
    setState((current) => ({ ...current, ...patch }));
    clearResult();
  }

  function validate() {
    const startedAt = Date.now();
    const next = validateConventionalCommit(state.message);
    if (!next.ok) {
      setResult(null);
      setError(next.error);
      return;
    }
    setResult(next.value);
    setError(null);
    void recordSuccess({
      action: "validate",
      startedAt,
      input: { bytes: next.value.artifact.inputBytes },
      output: {
        valid: next.value.valid,
        errors: next.value.summary.errors,
        warnings: next.value.summary.warnings,
      },
      detail: `${next.value.valid ? "valid" : "invalid"} · ${next.value.summary.errors} errors · ${next.value.summary.warnings} warnings`,
      snapshot: {
        version: 1,
        kind: "conventional-commit-validator",
        state,
      },
    });
  }

  const visibleDiagnostics =
    result?.diagnostics.filter(
      (item) => state.showWarnings || item.severity === "error",
    ) ?? [];

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-muted/20 flex flex-wrap gap-2 border-b p-3">
        <Button size="sm" onClick={validate}>
          <Play />
          {copy.validate}
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            setState({ message: sample, showWarnings: true });
            clearResult();
          }}
        >
          {copy.sample}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            setState(defaultState);
            clearResult();
          }}
        >
          <Eraser />
          {copy.reset}
        </Button>
      </div>
      <div className="space-y-1 border-b px-3 py-2 text-xs">
        <p className="flex items-start gap-2 text-emerald-700 dark:text-emerald-300">
          <ShieldCheck className="mt-0.5 size-4 shrink-0" />
          {copy.privacy}
        </p>
        <p className="text-muted-foreground pl-6">{copy.boundary}</p>
      </div>
      <div className="block lg:grid lg:flex-1 lg:grid-cols-2 lg:divide-x">
        <section className="flex min-h-96 flex-col gap-3 p-3">
          <label className="flex flex-1 flex-col gap-2 text-xs font-semibold">
            <span id="conventional-commit-message-label">{copy.input}</span>
            <CodeEditor
              ariaLabelledBy="conventional-commit-message-label"
              value={state.message}
              placeholder={copy.placeholder}
              language={getCodeLanguage("plain-text")}
              languageName="plain-text"
              className="min-h-80 flex-1 text-xs"
              ariaInvalid={Boolean(error)}
              historyControls={getEditorHistoryControls(locale)}
              onChange={(message) => update({ message })}
            />
          </label>
          <span className="text-muted-foreground text-xs">
            {copy.inputHelp}
          </span>
          <label className={compactCheckboxLabelClasses}>
            <Checkbox
              aria-label={copy.showWarnings}
              checked={state.showWarnings}
              onCheckedChange={(value) =>
                update({ showWarnings: value === true })
              }
            />
            {copy.showWarnings}
          </label>
          {error ? (
            <p role="alert" className="text-destructive text-sm">
              {localizedError(error, locale)}
            </p>
          ) : null}
        </section>

        <section className="flex min-h-96 flex-col">
          <div className="bg-muted/35 flex min-h-10 items-center gap-2 border-b px-3 py-2">
            <span className="mr-auto flex items-center gap-2 text-xs font-semibold">
              <FileJson2 className="size-4" />
              {copy.report}
            </span>
            <Button
              size="sm"
              variant="ghost"
              disabled={!result}
              onClick={async () => {
                if (!result) return;
                try {
                  await copyText(result.artifact.content, locale);
                  toast.success(copy.copied);
                } catch {
                  toast.error(copy.copyFailed);
                }
              }}
            >
              <Clipboard />
              {copy.copy}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={!result}
              onClick={() => {
                if (!result) return;
                downloadText(
                  result.artifact.content,
                  result.artifact.fileName,
                  "application/json;charset=utf-8",
                );
                toast.success(copy.downloaded);
              }}
            >
              <Download />
              {copy.download}
            </Button>
          </div>
          {result ? (
            <div
              className="flex flex-1 flex-col gap-4 overflow-auto p-3"
              data-testid="conventional-commit-result"
            >
              <div className="flex flex-wrap items-center gap-2">
                {result.valid ? (
                  <BadgeCheck className="size-5 text-emerald-600" />
                ) : (
                  <TriangleAlert className="size-5 text-amber-600" />
                )}
                <strong>{result.valid ? copy.valid : copy.invalid}</strong>
                <Badge variant="outline">
                  {result.summary.errors} {copy.errors}
                </Badge>
                <Badge variant="outline">
                  {result.summary.warnings} {copy.warnings}
                </Badge>
              </div>
              {result.parsed ? (
                <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 rounded-md border p-3 text-xs">
                  <dt className="text-muted-foreground">{copy.type}</dt>
                  <dd>{result.parsed.type}</dd>
                  <dt className="text-muted-foreground">{copy.scope}</dt>
                  <dd>{result.parsed.scope ?? copy.none}</dd>
                  <dt className="text-muted-foreground">{copy.breaking}</dt>
                  <dd>{result.parsed.breaking ? copy.yes : copy.no}</dd>
                </dl>
              ) : null}
              <div className="space-y-2">
                <h2 className="text-xs font-semibold">{copy.diagnostics}</h2>
                {visibleDiagnostics.length ? (
                  <ol className="divide-y rounded-md border">
                    {visibleDiagnostics.map((item, index) => (
                      <li key={`${item.code}-${index}`} className="p-3 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="outline">{item.severity}</Badge>
                          <code>{item.code}</code>
                          <span className="text-muted-foreground">
                            {item.line}:{item.column}
                          </span>
                        </div>
                        <p className="mt-1">
                          {diagnosticMessage(item, locale)}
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
              <pre
                className="bg-muted/35 max-h-80 overflow-auto rounded-md border p-3 text-xs"
                aria-label={copy.report}
                tabIndex={0}
              >
                <code>{result.artifact.content}</code>
              </pre>
            </div>
          ) : (
            <p className="text-muted-foreground m-auto max-w-md p-6 text-center text-sm">
              {copy.empty}
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
