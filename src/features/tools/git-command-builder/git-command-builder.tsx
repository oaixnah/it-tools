"use client";

import {
  Clipboard,
  Download,
  Eraser,
  Play,
  ShieldCheck,
  TerminalSquare,
  TriangleAlert,
} from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { useToolExecutionHistory } from "@/components/layout/tool-history-provider";
import {
  useToolPresetAdapter,
  useToolTextOutput,
} from "@/components/layout/tool-workspace-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  WorkspaceCodeEditor as CodeEditor,
  WorkspaceInput,
} from "@/features/tools/workspace-fields";
import type { Locale } from "@/lib/i18n/config";
import { buildGitCommands } from "@/lib/tools/git-workflow/git-command-builder";
import {
  gitCommandWorkflows,
  maximumGitWorkflowPathspecs,
  type GeneratedGitCommands,
  type GitCommandBuilderRequest,
  type GitCommandWorkflow,
} from "@/lib/tools/git-workflow/types";
import type { ToolError } from "@/lib/tools/types";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { getCodeLanguage } from "../data-format/editor-language";
import { getEditorHistoryControls } from "../editor-history";
import { copyText, downloadText } from "../text/text-tool-shared";

interface CommandState {
  workflow: GitCommandWorkflow;
  branch: string;
  startPoint: string;
  remote: string;
  baseBranch: string;
  message: string;
  pathspecText: string;
}

const defaultState: CommandState = {
  workflow: "create-branch",
  branch: "",
  startPoint: "",
  remote: "origin",
  baseBranch: "main",
  message: "",
  pathspecText: "",
};

const sampleState: CommandState = {
  workflow: "create-branch",
  branch: "feat/local-tools",
  startPoint: "main",
  remote: "origin",
  baseBranch: "main",
  message: "feat(git): add safe local commands",
  pathspecText:
    "src/lib/tools/git-workflow.ts\nsrc/features/tools/git-command-builder.tsx",
};

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    build: zh ? "生成 Git 命令" : "Build Git commands",
    sample: zh ? "载入示例" : "Load sample",
    reset: zh ? "重置" : "Reset",
    workflow: zh ? "工作流" : "Workflow",
    workflows: {
      "create-branch": zh ? "新建分支" : "Create branch",
      "stage-and-commit": zh ? "暂存并提交" : "Stage and commit",
      "update-from-remote": zh
        ? "从远端基线更新"
        : "Update from remote baseline",
      "publish-branch": zh ? "发布分支" : "Publish branch",
    } satisfies Record<GitCommandWorkflow, string>,
    branch: zh ? "分支名" : "Branch name",
    startPoint: zh ? "起点（可选）" : "Start point (optional)",
    remote: zh ? "远端别名" : "Remote alias",
    baseBranch: zh ? "基线分支" : "Base branch",
    message: zh ? "Conventional Commit 消息" : "Conventional Commit message",
    pathspecs: zh ? "路径（每行一项）" : "Pathspecs (one per line)",
    pathCount: zh ? "路径" : "paths",
    output: zh ? "POSIX Shell 命令" : "POSIX shell commands",
    copy: zh ? "复制命令" : "Copy commands",
    download: zh ? "下载脚本" : "Download script",
    copied: zh ? "已复制命令" : "Commands copied",
    copyFailed: zh ? "复制失败" : "Copy failed",
    downloaded: zh ? "已开始下载" : "Download started",
    empty: zh
      ? "选择工作流并填写必填字段后生成命令。"
      : "Choose a workflow and complete its required fields to build commands.",
    privacy: zh
      ? "只在当前浏览器生成文本；不读取仓库或 .git，不调用 Git，也不连接远端。历史仅在你启用后保存；安全预设不含分支、远端、路径或消息文本。"
      : "This browser only generates text. It does not read a repository or .git, invoke Git, or contact a remote. History is saved only if enabled; safe presets exclude branch, remote, path, and message text.",
    caution: zh
      ? "工具没有执行这些命令。请在真实仓库中逐行核对后再运行；结果不会包含 reset、clean、强制推送、凭据或内嵌远端 URL。"
      : "These commands have not been run. Review every line before using it in a real repository. Output never includes reset, clean, force pushes, credentials, or inline remote URLs.",
    limits: zh
      ? "输入最多 64 KiB、1,000 行、每行 512 字节和 100 个路径；固定下载名为 git-commands.sh。"
      : "Inputs are limited to 64 KiB, 1,000 lines, 512 bytes per line, and 100 paths. The fixed download name is git-commands.sh.",
  };
}

function validState(value: unknown): value is CommandState {
  if (!value || typeof value !== "object") return false;
  const state = value as Partial<CommandState>;
  return (
    gitCommandWorkflows.includes(state.workflow as GitCommandWorkflow) &&
    typeof state.branch === "string" &&
    typeof state.startPoint === "string" &&
    typeof state.remote === "string" &&
    typeof state.baseBranch === "string" &&
    typeof state.message === "string" &&
    typeof state.pathspecText === "string"
  );
}

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  if (error.code === "LIMIT_EXCEEDED")
    return "输入超过 64 KiB、1,000 行、每行 512 字节或 100 个路径的限制。";
  if (error.path === "remote") return "请输入远端别名，不能使用 URL。";
  if (error.path === "message")
    return "提交消息必须是有效的 Conventional Commit。";
  if (error.path?.startsWith("pathspecs"))
    return "路径必须位于仓库内，不能为空或包含父级跳转。";
  return "Git ref 格式无效；请检查分支名、起点或基线分支。";
}

function toRequest(state: CommandState): GitCommandBuilderRequest {
  return {
    schemaVersion: 1,
    workflow: state.workflow,
    branch: state.branch,
    startPoint: state.startPoint,
    remote: state.remote,
    baseBranch: state.baseBranch,
    message: state.message,
    pathspecs:
      state.pathspecText === ""
        ? []
        : state.pathspecText.replace(/\r\n?/gu, "\n").split("\n"),
  };
}

export function GitCommandBuilder({ locale }: { locale: Locale }) {
  const copy = copyFor(locale);
  const [state, setState] = React.useState<CommandState>(defaultState);
  const [result, setResult] = React.useState<GeneratedGitCommands | null>(null);
  const [error, setError] = React.useState<ToolError | null>(null);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  useToolTextOutput(result?.artifact.content ?? "");

  const clearResult = React.useCallback(() => {
    setResult(null);
    setError(null);
  }, []);

  useToolPresetAdapter({
    kind: "git-command-builder",
    version: 1,
    capture: () => ({ workflow: state.workflow }),
    apply: (value) => {
      if (!value || typeof value !== "object") return false;
      const workflow = (value as { workflow?: unknown }).workflow;
      if (!gitCommandWorkflows.includes(workflow as GitCommandWorkflow))
        return false;
      setState((current) => ({
        ...current,
        workflow: workflow as GitCommandWorkflow,
      }));
      clearResult();
      return true;
    },
  });

  React.useEffect(
    () =>
      registerRestore({
        kind: "git-command-builder",
        hasContent: () =>
          state.branch !== "" ||
          state.message !== "" ||
          state.pathspecText !== "" ||
          Boolean(result),
        restore: (snapshot: ToolHistorySnapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "git-command-builder" ||
            !validState(snapshot.state)
          )
            return;
          const next = buildGitCommands(toRequest(snapshot.state));
          setState(snapshot.state);
          setResult(next.ok ? next.value : null);
          setError(next.ok ? null : next.error);
        },
      }),
    [registerRestore, result, state.branch, state.message, state.pathspecText],
  );

  function update(patch: Partial<CommandState>) {
    setState((current) => ({ ...current, ...patch }));
    clearResult();
  }

  function build() {
    const startedAt = Date.now();
    const request = toRequest(state);
    const next = buildGitCommands(request);
    if (!next.ok) {
      setResult(null);
      setError(next.error);
      return;
    }
    setResult(next.value);
    setError(null);
    void recordSuccess({
      action: "build",
      startedAt,
      input: {
        workflow: state.workflow,
        paths: request.pathspecs.length,
        bytes: next.value.artifact.inputBytes,
      },
      output: {
        commands: next.value.commands.length,
        bytes: next.value.artifact.outputBytes,
      },
      detail: `${copy.workflows[state.workflow]} · ${next.value.commands.length}`,
      snapshot: {
        version: 1,
        kind: "git-command-builder",
        state,
      },
    });
  }

  const hasError = (path: string) =>
    Boolean(
      error && (error.path === path || error.path?.startsWith(`${path}.`)),
    );

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-muted/20 flex flex-wrap gap-2 border-b p-3">
        <Button size="sm" onClick={build}>
          <Play />
          {copy.build}
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            setState(sampleState);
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
        <p className="flex items-start gap-2 text-amber-700 dark:text-amber-300">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" />
          {copy.caution}
        </p>
        <p className="text-muted-foreground pl-6">{copy.limits}</p>
      </div>
      <div className="block lg:grid lg:flex-1 lg:grid-cols-2 lg:divide-x">
        <section className="flex min-h-96 flex-col gap-4 p-3">
          <label className="flex flex-col gap-1 text-xs font-semibold">
            <span>{copy.workflow}</span>
            <Select
              value={state.workflow}
              onValueChange={(value) =>
                update({ workflow: value as GitCommandWorkflow })
              }
            >
              <SelectTrigger aria-label={copy.workflow} controlSize="sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {gitCommandWorkflows.map((workflow) => (
                  <SelectItem key={workflow} value={workflow}>
                    {copy.workflows[workflow]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>

          {state.workflow === "create-branch" ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={copy.branch} error={hasError("branch")}>
                <WorkspaceInput
                  controlSize="sm"
                  aria-label={copy.branch}
                  value={state.branch}
                  placeholder="feat/local-tools"
                  aria-invalid={hasError("branch")}
                  onChange={(event) => update({ branch: event.target.value })}
                />
              </Field>
              <Field label={copy.startPoint} error={hasError("startPoint")}>
                <Input
                  controlSize="sm"
                  aria-label={copy.startPoint}
                  value={state.startPoint}
                  placeholder="main"
                  aria-invalid={hasError("startPoint")}
                  onChange={(event) =>
                    update({ startPoint: event.target.value })
                  }
                />
              </Field>
            </div>
          ) : null}

          {state.workflow === "stage-and-commit" ? (
            <>
              <Field
                label={copy.message}
                labelId="git-command-message-label"
                error={hasError("message")}
              >
                <CodeEditor
                  ariaLabelledBy="git-command-message-label"
                  value={state.message}
                  language={getCodeLanguage("plain-text")}
                  languageName="plain-text"
                  className="min-h-40 text-xs"
                  placeholder="feat(parser): add deterministic parsing"
                  ariaInvalid={hasError("message")}
                  historyControls={getEditorHistoryControls(locale)}
                  onChange={(message) => update({ message })}
                />
              </Field>
              <Field
                label={copy.pathspecs}
                labelId="git-command-pathspecs-label"
                error={hasError("pathspecs")}
              >
                <CodeEditor
                  ariaLabelledBy="git-command-pathspecs-label"
                  value={state.pathspecText}
                  language={getCodeLanguage("plain-text")}
                  languageName="plain-text"
                  className="min-h-32 text-xs"
                  placeholder={"src/tool.ts\ndocs/guide.md"}
                  ariaInvalid={hasError("pathspecs")}
                  historyControls={getEditorHistoryControls(locale)}
                  onChange={(pathspecText) => update({ pathspecText })}
                />
              </Field>
              <p className="text-muted-foreground text-xs">
                {state.pathspecText === ""
                  ? 0
                  : state.pathspecText.replace(/\r\n?/gu, "\n").split("\n")
                      .length}
                /{maximumGitWorkflowPathspecs} {copy.pathCount}
              </p>
            </>
          ) : null}

          {state.workflow === "update-from-remote" ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={copy.remote} error={hasError("remote")}>
                <Input
                  controlSize="sm"
                  aria-label={copy.remote}
                  value={state.remote}
                  placeholder="origin"
                  aria-invalid={hasError("remote")}
                  onChange={(event) => update({ remote: event.target.value })}
                />
              </Field>
              <Field label={copy.baseBranch} error={hasError("baseBranch")}>
                <WorkspaceInput
                  controlSize="sm"
                  aria-label={copy.baseBranch}
                  value={state.baseBranch}
                  placeholder="main"
                  aria-invalid={hasError("baseBranch")}
                  onChange={(event) =>
                    update({ baseBranch: event.target.value })
                  }
                />
              </Field>
            </div>
          ) : null}

          {state.workflow === "publish-branch" ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={copy.remote} error={hasError("remote")}>
                <Input
                  controlSize="sm"
                  aria-label={copy.remote}
                  value={state.remote}
                  placeholder="origin"
                  aria-invalid={hasError("remote")}
                  onChange={(event) => update({ remote: event.target.value })}
                />
              </Field>
              <Field label={copy.branch} error={hasError("branch")}>
                <WorkspaceInput
                  controlSize="sm"
                  aria-label={copy.branch}
                  value={state.branch}
                  placeholder="feat/local-tools"
                  aria-invalid={hasError("branch")}
                  onChange={(event) => update({ branch: event.target.value })}
                />
              </Field>
            </div>
          ) : null}

          {error ? (
            <p role="alert" className="text-destructive text-sm">
              {localizedError(error, locale)}
            </p>
          ) : null}
        </section>

        <section className="flex min-h-96 flex-col">
          <div className="bg-muted/35 flex min-h-10 items-center gap-2 border-b px-3 py-2">
            <span className="mr-auto flex items-center gap-2 text-xs font-semibold">
              <TerminalSquare className="size-4" />
              {copy.output}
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
                  "text/x-shellscript;charset=utf-8",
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
              className="flex flex-1 flex-col gap-3 overflow-auto p-3"
              data-testid="git-command-result"
            >
              <p className="text-sm font-medium">
                {copy.workflows[result.workflow]} · {result.commands.length}
              </p>
              <pre
                className="bg-muted/35 min-h-48 overflow-auto rounded-md border p-3 text-xs whitespace-pre-wrap"
                aria-label={copy.output}
                tabIndex={0}
              >
                <code>{result.artifact.content}</code>
              </pre>
              <p className="text-muted-foreground text-xs">
                {result.artifact.inputBytes} B → {result.artifact.outputBytes} B
              </p>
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

function Field({
  label,
  labelId,
  error,
  children,
}: {
  label: string;
  labelId?: string;
  error: boolean;
  children: React.ReactNode;
}) {
  return (
    <label
      className="flex flex-col gap-1 text-xs font-semibold"
      data-field-error={error || undefined}
    >
      <span id={labelId}>{label}</span>
      {children}
    </label>
  );
}
