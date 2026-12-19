"use client";

import {
  Clipboard,
  Download,
  Eraser,
  FileText,
  Play,
  Plus,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { useToolExecutionHistory } from "@/components/layout/tool-history-provider";
import {
  useToolPresetAdapter,
  useToolTextOutput,
} from "@/components/layout/tool-workspace-provider";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { compactCheckboxLabelClasses } from "@/components/ui/control-size";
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
import {
  commitMessageBuilderCopyFor,
  commitMessageBuilderErrorCopyFor,
} from "@/lib/i18n/tool-copy/commit-message-builder";
import { buildCommitMessage } from "@/lib/tools/git-workflow/commit-message-builder";
import {
  conventionalCommitTypes,
  maximumGitWorkflowFooters,
  type CommitMessageBuilderRequest,
  type ConventionalCommitType,
  type GeneratedCommitMessage,
} from "@/lib/tools/git-workflow/types";
import type { ToolError } from "@/lib/tools/types";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { getCodeLanguage } from "../data-format/editor-language";
import { getEditorHistoryControls } from "../editor-history";
import { copyText, downloadText } from "../text/text-tool-shared";
import { ToolErrorAlert } from "../tool-feedback-shared";

interface BuilderState extends CommitMessageBuilderRequest {}

const defaultState: BuilderState = {
  schemaVersion: 1,
  type: "feat",
  scope: "",
  breaking: false,
  description: "",
  body: "",
  breakingDescription: "",
  footers: [],
};

const sampleState: BuilderState = {
  schemaVersion: 1,
  type: "feat",
  scope: "parser",
  breaking: true,
  description: "support deterministic footer parsing",
  body: "Preserve body lines while parsing the final footer block.",
  breakingDescription: "legacy footer continuations are rejected",
  footers: [{ token: "Refs", value: "#42" }],
};

function validState(value: unknown): value is BuilderState {
  if (!value || typeof value !== "object") return false;
  const state = value as Partial<BuilderState>;
  return (
    state.schemaVersion === 1 &&
    conventionalCommitTypes.includes(state.type as ConventionalCommitType) &&
    typeof state.scope === "string" &&
    typeof state.breaking === "boolean" &&
    typeof state.description === "string" &&
    typeof state.body === "string" &&
    typeof state.breakingDescription === "string" &&
    Array.isArray(state.footers) &&
    state.footers.every(
      (footer) =>
        footer &&
        typeof footer === "object" &&
        typeof footer.token === "string" &&
        typeof footer.value === "string",
    )
  );
}

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  const copy = commitMessageBuilderErrorCopyFor(locale);
  if (error.code === "EMPTY_INPUT") {
    if (error.path === "breakingDescription")
      return copy.emptyBreakingDescription;
    return copy.emptyDescription;
  }
  if (error.code === "LIMIT_EXCEEDED") return copy.limitExceeded;
  if (error.path === "scope") return copy.invalidScope;
  if (error.path?.startsWith("footers")) return copy.invalidFooters;
  if (error.path === "body") return copy.ambiguousBody;
  return copy.invalidField;
}

export function CommitMessageBuilder({ locale }: { locale: Locale }) {
  const copy = commitMessageBuilderCopyFor(locale);
  const [state, setState] = React.useState<BuilderState>(defaultState);
  const [result, setResult] = React.useState<GeneratedCommitMessage | null>(
    null,
  );
  const [error, setError] = React.useState<ToolError | null>(null);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  useToolTextOutput(result?.message ?? "");

  const clearResult = React.useCallback(() => {
    setResult(null);
    setError(null);
  }, []);

  useToolPresetAdapter({
    kind: "commit-message-builder",
    version: 1,
    capture: () => ({ type: state.type, breaking: state.breaking }),
    apply: (value) => {
      if (!value || typeof value !== "object") return false;
      const preset = value as { type?: unknown; breaking?: unknown };
      if (
        !conventionalCommitTypes.includes(
          preset.type as ConventionalCommitType,
        ) ||
        typeof preset.breaking !== "boolean"
      )
        return false;
      setState((current) => ({
        ...current,
        type: preset.type as ConventionalCommitType,
        breaking: preset.breaking as boolean,
      }));
      clearResult();
      return true;
    },
  });

  React.useEffect(
    () =>
      registerRestore({
        kind: "commit-message-builder",
        hasContent: () => state.description !== "" || Boolean(result),
        restore: (snapshot: ToolHistorySnapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "commit-message-builder" ||
            !validState(snapshot.state)
          )
            return;
          const next = buildCommitMessage(snapshot.state);
          setState(snapshot.state);
          setResult(next.ok ? next.value : null);
          setError(next.ok ? null : next.error);
        },
      }),
    [registerRestore, result, state.description],
  );

  function update(patch: Partial<BuilderState>) {
    setState((current) => ({ ...current, ...patch }));
    clearResult();
  }

  function build() {
    const startedAt = Date.now();
    const next = buildCommitMessage(state);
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
        type: state.type,
        breaking: state.breaking,
        footers: state.footers.length,
        bytes: next.value.artifact.inputBytes,
      },
      output: { bytes: next.value.artifact.outputBytes, valid: true },
      detail: `${state.type}${state.scope ? `(${state.scope})` : ""} · ${next.value.artifact.outputBytes} B`,
      snapshot: {
        version: 1,
        kind: "commit-message-builder",
        state,
      },
    });
  }

  function updateFooter(
    index: number,
    patch: Partial<BuilderState["footers"][number]>,
  ) {
    update({
      footers: state.footers.map((footer, footerIndex) =>
        footerIndex === index ? { ...footer, ...patch } : footer,
      ),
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
        <p className="text-muted-foreground pl-6">{copy.limits}</p>
      </div>
      <div className="block lg:grid lg:flex-1 lg:grid-cols-2 lg:divide-x">
        <section className="flex min-h-96 flex-col gap-4 p-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-xs font-semibold">
              <span>{copy.type}</span>
              <Select
                value={state.type}
                onValueChange={(value) =>
                  update({ type: value as ConventionalCommitType })
                }
              >
                <SelectTrigger aria-label={copy.type} controlSize="sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {conventionalCommitTypes.map((type) => (
                    <SelectItem key={type} value={type}>
                      {type}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </label>
            <label className="flex flex-col gap-1 text-xs font-semibold">
              <span>{copy.scope}</span>
              <Input
                controlSize="sm"
                aria-label={copy.scope}
                value={state.scope}
                placeholder="parser"
                aria-invalid={hasError("scope")}
                onChange={(event) => update({ scope: event.target.value })}
              />
            </label>
          </div>
          <label className="flex flex-col gap-1 text-xs font-semibold">
            <span>{copy.description}</span>
            <WorkspaceInput
              controlSize="sm"
              aria-label={copy.description}
              value={state.description}
              placeholder="add deterministic parsing"
              aria-invalid={hasError("description")}
              onChange={(event) => update({ description: event.target.value })}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-semibold">
            <span id="commit-message-body-label">{copy.body}</span>
            <CodeEditor
              ariaLabelledBy="commit-message-body-label"
              value={state.body}
              language={getCodeLanguage("plain-text")}
              languageName="plain-text"
              className="min-h-28 text-xs"
              ariaInvalid={hasError("body")}
              historyControls={getEditorHistoryControls(locale)}
              onChange={(body) => update({ body })}
            />
          </label>
          <label className={compactCheckboxLabelClasses}>
            <Checkbox
              aria-label={copy.breaking}
              checked={state.breaking}
              onCheckedChange={(value) => update({ breaking: value === true })}
            />
            {copy.breaking}
          </label>
          {state.breaking ? (
            <label className="flex flex-col gap-1 text-xs font-semibold">
              <span>{copy.breakingDescription}</span>
              <Input
                controlSize="sm"
                aria-label={copy.breakingDescription}
                value={state.breakingDescription}
                aria-invalid={hasError("breakingDescription")}
                onChange={(event) =>
                  update({ breakingDescription: event.target.value })
                }
              />
            </label>
          ) : null}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-semibold">
                {copy.footers} ({state.footers.length}/
                {maximumGitWorkflowFooters})
              </h2>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={state.footers.length >= maximumGitWorkflowFooters}
                onClick={() =>
                  update({
                    footers: [...state.footers, { token: "", value: "" }],
                  })
                }
              >
                <Plus />
                {copy.addFooter}
              </Button>
            </div>
            {state.footers.map((footer, index) => (
              <div
                key={index}
                className="grid gap-2 rounded-md border p-2 sm:grid-cols-[minmax(7rem,0.7fr)_minmax(10rem,1fr)_auto]"
              >
                <Input
                  controlSize="sm"
                  aria-label={`${copy.token} ${index + 1}`}
                  value={footer.token}
                  placeholder="Refs"
                  aria-invalid={hasError(`footers.${index}.token`)}
                  onChange={(event) =>
                    updateFooter(index, { token: event.target.value })
                  }
                />
                <Input
                  controlSize="sm"
                  aria-label={`${copy.value} ${index + 1}`}
                  value={footer.value}
                  placeholder="#42"
                  aria-invalid={hasError(`footers.${index}.value`)}
                  onChange={(event) =>
                    updateFooter(index, { value: event.target.value })
                  }
                />
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  aria-label={`${copy.removeFooter} ${index + 1}`}
                  onClick={() =>
                    update({
                      footers: state.footers.filter(
                        (_, footerIndex) => footerIndex !== index,
                      ),
                    })
                  }
                >
                  <Trash2 />
                </Button>
              </div>
            ))}
          </div>
          {error ? (
            <ToolErrorAlert variant="plain">
              {localizedError(error, locale)}
            </ToolErrorAlert>
          ) : null}
        </section>

        <section className="flex min-h-96 flex-col">
          <div className="bg-muted/35 flex min-h-10 items-center gap-2 border-b px-3 py-2">
            <span className="mr-auto flex items-center gap-2 text-xs font-semibold">
              <FileText className="size-4" />
              {copy.output}
            </span>
            <Button
              size="sm"
              variant="ghost"
              disabled={!result}
              onClick={async () => {
                if (!result) return;
                await copyText(result.message, locale);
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
                  "text/plain;charset=utf-8",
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
              data-testid="commit-message-result"
            >
              <p className="text-sm font-medium text-emerald-700 dark:text-emerald-300">
                {copy.verified}
              </p>
              <pre
                className="bg-muted/35 min-h-48 overflow-auto rounded-md border p-3 text-xs whitespace-pre-wrap"
                aria-label={copy.output}
                tabIndex={0}
              >
                <code>{result.message}</code>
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
