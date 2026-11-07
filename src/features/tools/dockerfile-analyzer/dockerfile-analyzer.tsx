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
  inspectDockerfile,
  maximumDockerfileInputBytes,
  redactDockerfileInspection,
} from "@/lib/tools/dockerfile/transform";
import type {
  DockerfileInspection,
  RedactedDockerfileInspection,
} from "@/lib/tools/dockerfile/types";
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
  "# syntax=docker/dockerfile:1",
  "FROM node:24-alpine AS build",
  "WORKDIR /app",
  "COPY package.json pnpm-lock.yaml ./",
  "RUN corepack enable && pnpm install --frozen-lockfile",
  "COPY . .",
  "RUN pnpm build",
  "",
  "FROM node:24-alpine",
  "WORKDIR /app",
  "COPY --from=build /app ./",
  "USER node",
  'CMD ["pnpm", "start"]',
].join("\n");

const filePolicy = {
  extensions: [".dockerfile"],
  fileNames: ["Dockerfile"],
  mimeTypes: ["text/plain"],
} as const satisfies StrictTextFilePolicy;

const diagnosticCopy: Record<string, { zh: string; en: string }> = {
  DOCKERFILE_NO_FROM: {
    zh: "Dockerfile 至少需要一条 FROM 指令。",
    en: "A Dockerfile requires at least one FROM instruction.",
  },
  DOCKERFILE_INSTRUCTION_BEFORE_FROM: {
    zh: "首条 FROM 之前只能出现 ARG 指令。",
    en: "Only ARG may appear before the first FROM instruction.",
  },
  DOCKERFILE_EMPTY_ARGUMENT: {
    zh: "Dockerfile 指令需要参数。",
    en: "Dockerfile instructions require an argument.",
  },
  DOCKERFILE_DANGLING_CONTINUATION: {
    zh: "最后一条指令的续行符后没有下一行。",
    en: "The final instruction has a continuation without another line.",
  },
  DOCKERFILE_UNTERMINATED_HEREDOC: {
    zh: "here-document 缺少结束分隔符。",
    en: "A here-document is missing its closing delimiter.",
  },
  DOCKERFILE_INVALID_FROM: {
    zh: "FROM 必须包含一个镜像和可选的阶段别名。",
    en: "FROM must contain one image and an optional stage alias.",
  },
  DOCKERFILE_UNKNOWN_INSTRUCTION: {
    zh: "标准分析器无法识别该指令。",
    en: "The instruction is not recognized by the standard analyzer.",
  },
  DOCKERFILE_DUPLICATE_STAGE_ALIAS: {
    zh: "构建阶段别名被重复声明。",
    en: "A build stage alias is declared more than once.",
  },
  DOCKERFILE_DUPLICATE_RUNTIME_INSTRUCTION: {
    zh: "该阶段中只有最后一条同类运行时指令会生效。",
    en: "Only the final instruction of this type takes effect in the stage.",
  },
  DOCKERFILE_SECRET_IN_ARG_OR_ENV: {
    zh: "ARG 或 ENV 可能包含密钥，报告中始终脱敏。",
    en: "ARG or ENV may contain a secret and is always redacted from reports.",
  },
  DOCKERFILE_UNTAGGED_BASE_IMAGE: {
    zh: "基础镜像没有显式标签或摘要。",
    en: "The base image has no explicit tag or digest.",
  },
  DOCKERFILE_LATEST_BASE_IMAGE: {
    zh: "基础镜像使用可变的 latest 标签。",
    en: "The base image uses the mutable latest tag.",
  },
  DOCKERFILE_ROOT_USER: {
    zh: "最终阶段显式选择了 root 用户。",
    en: "The final stage explicitly selects the root user.",
  },
  DOCKERFILE_REMOTE_ADD: {
    zh: "应审查远程 ADD 来源并验证完整性。",
    en: "Remote ADD sources should be reviewed and integrity-checked.",
  },
  DOCKERFILE_APT_UPDATE_SEPARATE: {
    zh: "请在同一条 RUN 中组合 apt-get update 与 apt-get install。",
    en: "Combine apt-get update and apt-get install in the same RUN instruction.",
  },
  DOCKERFILE_UNPINNED_BASE_IMAGE: {
    zh: "带标签的基础镜像未按摘要固定。",
    en: "The tagged base image is not pinned by digest.",
  },
  DOCKERFILE_DYNAMIC_BASE_IMAGE: {
    zh: "基础镜像由变量提供，无法静态确认。",
    en: "The base image is dynamic and cannot be verified statically.",
  },
  DOCKERFILE_MISSING_FINAL_USER: {
    zh: "最终阶段未显式选择非 root 用户。",
    en: "The final stage does not explicitly select a non-root user.",
  },
  DOCKERFILE_ADD_PREFER_COPY: {
    zh: "不需要解压或远程获取时，使用 COPY 更清晰。",
    en: "COPY is clearer when archive extraction or remote fetching is not needed.",
  },
  DOCKERFILE_RELATIVE_WORKDIR: {
    zh: "使用绝对 WORKDIR 可获得可预测的路径解析。",
    en: "Use an absolute WORKDIR for predictable path resolution.",
  },
  DOCKERFILE_SHELL_FORM_RUNTIME: {
    zh: "Exec 形式可提供更可预测的信号与参数处理。",
    en: "Exec form provides more predictable signal and argument handling.",
  },
};

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    analyze: zh ? "分析" : "Analyze",
    sample: zh ? "载入示例" : "Load sample",
    upload: zh ? "导入 Dockerfile" : "Upload Dockerfile",
    clear: zh ? "清空" : "Clear",
    source: zh ? "Dockerfile 输入" : "Dockerfile input",
    sourcePlaceholder: zh
      ? "粘贴 Dockerfile；内容不会上传"
      : "Paste a Dockerfile; content is never uploaded",
    notice: zh
      ? "静态分析仅在当前浏览器完成，不会构建镜像。所有指令参数默认隐藏，复制、下载、历史和工作区输出不包含原始参数。"
      : "Static analysis stays in this browser and never builds an image. All instruction arguments are hidden by default, and copy, download, history, and workspace output contain no original arguments.",
    results: zh ? "分析结果" : "Analysis results",
    instructions: zh ? "指令" : "Instructions",
    stages: zh ? "阶段" : "Stages",
    errors: zh ? "错误" : "Errors",
    warnings: zh ? "警告" : "Warnings",
    info: zh ? "提示" : "Info",
    diagnostics: zh ? "诊断" : "Diagnostics",
    noDiagnostics: zh ? "未发现问题。" : "No diagnostics found.",
    empty: zh
      ? "输入或导入 Dockerfile 后运行分析。"
      : "Enter or upload a Dockerfile, then run the analysis.",
    hidden: zh ? "已隐藏" : "hidden",
    notRetained: zh ? "历史未保留原参数" : "original argument not retained",
    reveal: zh ? "揭示指令参数" : "Reveal instruction argument",
    hide: zh ? "隐藏指令参数" : "Hide instruction argument",
    sensitive: zh ? "疑似敏感" : "possibly sensitive",
    global: zh ? "全局" : "global",
    stage: zh ? "阶段" : "stage",
    line: zh ? "行" : "line",
    lines: zh ? "行" : "lines",
    copyReport: zh ? "复制脱敏报告" : "Copy redacted report",
    downloadReport: zh ? "下载脱敏报告" : "Download redacted report",
    copyFailed: zh ? "复制失败" : "Copy failed",
    downloaded: zh ? "已开始下载" : "Download started",
    emptyInput: zh ? "请输入 Dockerfile 内容。" : "Enter Dockerfile content.",
    tooLarge: zh ? "输入不能超过 512 KiB。" : "Input is limited to 512 KiB.",
    invalidText: zh
      ? "文件必须是有效的 UTF-8 文本。"
      : "The file must contain valid UTF-8 text.",
    invalidInput: zh ? "Dockerfile 输入无效。" : "Invalid Dockerfile input.",
  };
}

function isRedactedInspection(
  value: unknown,
): value is RedactedDockerfileInspection {
  if (!value || typeof value !== "object") return false;
  const inspection = value as Partial<RedactedDockerfileInspection>;
  return (
    Array.isArray(inspection.instructions) &&
    inspection.instructions.every(
      (instruction) =>
        instruction &&
        typeof instruction === "object" &&
        typeof instruction.keyword === "string" &&
        typeof instruction.line === "number" &&
        typeof instruction.endLine === "number" &&
        (instruction.stage === null || typeof instruction.stage === "number") &&
        typeof instruction.sensitive === "boolean" &&
        typeof instruction.multiline === "boolean" &&
        !("argument" in instruction),
    ) &&
    typeof inspection.stageCount === "number" &&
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

type InspectionView = DockerfileInspection | RedactedDockerfileInspection;

export function DockerfileAnalyzer({ locale }: { locale: Locale }) {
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
    maximumBytes: maximumDockerfileInputBytes,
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
        kind: "dockerfile-analyzer",
        hasContent: () => Boolean(source || inspection),
        restore: (snapshot: ToolHistorySnapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "dockerfile-analyzer" ||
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
    const result = inspectDockerfile(source);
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
    const redacted = redactDockerfileInspection(result.value);
    if (sourceWasImported) return;
    void recordSuccess({
      action: "analyze",
      startedAt,
      input: {
        bytes: new TextEncoder().encode(source).byteLength,
      },
      output: {
        instructions: redacted.instructions.length,
        stages: redacted.stageCount,
        summary: redacted.summary,
        report: redacted.report,
      },
      detail: `${redacted.instructions.length} instructions · ${redacted.stageCount} stages · ${redacted.summary.errors} errors · ${redacted.summary.warnings} warnings`,
      snapshot: {
        version: 1,
        kind: "dockerfile-analyzer",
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
    downloadText(inspection.report, "dockerfile-analysis.txt");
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
            id="dockerfile-analyzer-source-label"
            className="text-xs font-semibold"
          >
            {copy.source}
          </h2>
          <CodeEditor
            ariaLabelledBy="dockerfile-analyzer-source-label"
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
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                {[
                  [copy.instructions, inspection.instructions.length],
                  [copy.stages, inspection.stageCount],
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
                  {copy.instructions}
                </h3>
                <ol className="divide-y rounded-md border">
                  {inspection.instructions.map((instruction, index) => {
                    const hasArgument = "argument" in instruction;
                    const visible = hasArgument && revealed.has(index);
                    const location =
                      instruction.endLine > instruction.line
                        ? `${copy.lines} ${instruction.line}-${instruction.endLine}`
                        : `${copy.line} ${instruction.line}`;
                    return (
                      <li
                        key={`${instruction.line}-${instruction.keyword}-${index}`}
                        className="flex items-center gap-2 px-3 py-2 text-xs"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <code className="font-semibold">
                              {instruction.keyword}
                            </code>
                            <span className="text-muted-foreground">
                              {location}
                            </span>
                            <span className="rounded bg-sky-500/10 px-1.5 py-0.5 text-sky-800 dark:text-sky-200">
                              {instruction.stage === null
                                ? copy.global
                                : `${copy.stage} ${instruction.stage + 1}`}
                            </span>
                            {instruction.sensitive ? (
                              <span className="rounded bg-amber-500/10 px-1.5 py-0.5 text-amber-800 dark:text-amber-200">
                                {copy.sensitive}
                              </span>
                            ) : null}
                          </div>
                          <p className="mt-1 font-mono text-[11px] break-all whitespace-pre-wrap">
                            {visible
                              ? (
                                  instruction as DockerfileInspection["instructions"][number]
                                ).argument
                              : `[${hasArgument ? copy.hidden : copy.notRetained}]`}
                          </p>
                        </div>
                        {hasArgument ? (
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
