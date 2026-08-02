"use client";

import {
  CircleCheck,
  CircleHelp,
  CircleX,
  Clipboard,
  Download,
  FileUp,
  Play,
  ShieldCheck,
  Square,
} from "lucide-react";
import * as React from "react";

import { useToolExecutionHistory } from "@/components/layout/tool-history-provider";
import { useToolPresetAdapter } from "@/components/layout/tool-workspace-provider";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { compactCheckboxLabelClasses } from "@/components/ui/control-size";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea as BaseTextarea } from "@/components/ui/textarea";
import { WorkspaceTextarea as Textarea } from "@/features/tools/workspace-fields";
import type { Locale } from "@/lib/i18n/config";
import { hashFileByteLimit } from "@/lib/tools/hash-hmac/transform";
import type { HashInput } from "@/lib/tools/hash-hmac/types";
import {
  sriAlgorithms,
  type SriAlgorithm,
  type SriMode,
  type SriRequest,
  type SriResult,
} from "@/lib/tools/sri-integrity/types";
import type { ToolError, ToolExecutor } from "@/lib/tools/types";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { copyText, downloadText } from "../text/text-tool-shared";
import { SriFileBatch, type SriBatchCompletion } from "./sri-file-batch";
import { sriWorkerExecutor } from "./worker-executor";

const inputKinds = ["text", "file", "batch"] as const;
type InputKind = (typeof inputKinds)[number];

interface SafeSettings {
  mode: SriMode;
  inputKind: InputKind;
  algorithms: SriAlgorithm[];
}

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    mode: zh ? "模式" : "Mode",
    generateMode: zh ? "生成" : "Generate",
    verifyMode: zh ? "校验" : "Verify",
    inputType: zh ? "输入类型" : "Input type",
    text: zh ? "文本" : "Text",
    file: zh ? "文件" : "File",
    batch: zh ? "批量文件" : "File batch",
    algorithms: zh ? "生成算法" : "Generation algorithms",
    source: zh ? "资源文本（UTF-8）" : "Resource text (UTF-8)",
    sourcePlaceholder: zh
      ? "输入资源的精确文本；空文本也是有效输入。"
      : "Enter the resource's exact text; empty text is also valid.",
    chooseFile: zh ? "选择文件" : "Choose file",
    noFile: zh
      ? "尚未选择文件（最大 50 MiB）"
      : "No file selected (50 MiB max)",
    metadata: "SRI metadata",
    metadataPlaceholder: zh
      ? "例如 sha384-Base64Digest；多个 token 使用空白分隔。"
      : "For example, sha384-Base64Digest; separate multiple tokens with whitespace.",
    runGenerate: zh ? "生成 metadata" : "Generate metadata",
    runVerify: zh ? "校验 metadata" : "Verify metadata",
    running: zh ? "正在计算…" : "Calculating…",
    cancel: zh ? "取消" : "Cancel",
    output: zh ? "计算出的 SRI metadata" : "Computed SRI metadata",
    outputPlaceholder: zh
      ? "计算结果将在这里显示。"
      : "Computed metadata will appear here.",
    copy: zh ? "复制" : "Copy",
    download: zh ? "下载" : "Download",
    privacy: zh
      ? "文本和文件仅在此浏览器中由 Web Crypto 处理，不会上传或抓取远程 URL。"
      : "Text and files are processed only in this browser with Web Crypto; nothing is uploaded and remote URLs are not fetched.",
    generated: zh ? "SRI metadata 已生成" : "SRI metadata generated",
    matched: zh ? "最强算法的 metadata 匹配" : "Strongest metadata matches",
    mismatched: zh
      ? "最强算法的 metadata 不匹配"
      : "Strongest metadata does not match",
    unverifiable: zh
      ? "没有可支持的 SRI 算法，未执行有效校验"
      : "No supported SRI algorithm was found; nothing was verified",
    strongest: zh ? "最强算法" : "Strongest algorithm",
    candidates: zh ? "同强度候选" : "Candidates at this strength",
    ignored: zh ? "忽略的未知 token" : "Ignored unknown tokens",
    bytes: zh ? "输入字节" : "Input bytes",
    chooseFileError: zh ? "请先选择文件。" : "Choose a file first.",
    fileTooLarge: zh
      ? "文件不能超过 50 MiB。"
      : "Files must not exceed 50 MiB.",
    fileReadError: zh
      ? "无法读取所选文件。"
      : "The selected file could not be read.",
  };
}

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  if (error.code === "CANCELLED") return "SRI 计算已取消。";
  if (error.path === "metadata") return "校验模式需要有效的 SRI metadata。";
  if (error.path === "algorithms") return "至少选择一种 SRI 算法。";
  if (error.path === "input")
    return error.code === "LIMIT_EXCEEDED"
      ? "文本不能超过 5 MiB，文件不能超过 50 MiB。"
      : "输入数据无效。";
  if (error.path === "timeout") return "SRI 计算超过 30 秒安全时限。";
  if (error.path === "worker") return "SRI Worker 无法完成计算。";
  if (error.path === "crypto") return "浏览器 Web Crypto 不可用。";
  return "SRI 计算失败。";
}

function isMember<T extends string>(
  values: readonly T[],
  value: unknown,
): value is T {
  return typeof value === "string" && values.includes(value as T);
}

function validResult(value: unknown): value is SriResult {
  if (!value || typeof value !== "object") return false;
  const result = value as Partial<SriResult>;
  return (
    (result.mode === "generate" || result.mode === "verify") &&
    Array.isArray(result.digests) &&
    result.digests.every(
      (digest) =>
        isMember(sriAlgorithms, digest.algorithm) &&
        typeof digest.digest === "string" &&
        typeof digest.metadata === "string",
    ) &&
    typeof result.text === "string" &&
    typeof result.byteLength === "number" &&
    Number.isFinite(result.byteLength) &&
    result.byteLength >= 0 &&
    typeof result.downloadName === "string" &&
    (result.fileName === undefined || typeof result.fileName === "string") &&
    (result.verification === undefined ||
      ((result.verification.status === "matched" ||
        result.verification.status === "mismatched" ||
        result.verification.status === "unverifiable") &&
        typeof result.verification.candidateCount === "number" &&
        typeof result.verification.ignoredTokenCount === "number"))
  );
}

export function SriIntegrityTool({
  locale,
  executor = sriWorkerExecutor,
}: {
  locale: Locale;
  executor?: ToolExecutor<SriRequest, SriResult>;
}) {
  const copy = copyFor(locale);
  const [mode, setMode] = React.useState<SriMode>("generate");
  const [inputKind, setInputKind] = React.useState<InputKind>("text");
  const [algorithms, setAlgorithms] = React.useState<SriAlgorithm[]>([
    "sha384",
  ]);
  const [source, setSource] = React.useState("");
  const [file, setFile] = React.useState<File | null>(null);
  const [metadata, setMetadata] = React.useState("");
  const [result, setResult] = React.useState<SriResult | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [running, setRunning] = React.useState(false);
  const [batchHasContent, setBatchHasContent] = React.useState(false);
  const [batchEpoch, setBatchEpoch] = React.useState(0);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const abortRef = React.useRef<AbortController | null>(null);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();

  const settings = React.useMemo<SafeSettings>(
    () => ({ mode, inputKind, algorithms }),
    [algorithms, inputKind, mode],
  );

  const applySettings = React.useCallback((value: unknown) => {
    if (!value || typeof value !== "object") return false;
    const next = value as Partial<SafeSettings>;
    if (
      (next.mode !== "generate" && next.mode !== "verify") ||
      !isMember(inputKinds, next.inputKind) ||
      (next.mode === "verify" && next.inputKind === "batch") ||
      !Array.isArray(next.algorithms) ||
      next.algorithms.length === 0 ||
      next.algorithms.some((algorithm) => !isMember(sriAlgorithms, algorithm))
    ) {
      return false;
    }
    setMode(next.mode);
    setInputKind(next.inputKind);
    setAlgorithms(
      sriAlgorithms.filter((algorithm) => next.algorithms!.includes(algorithm)),
    );
    setFile(null);
    setResult(null);
    setError(null);
    setBatchEpoch((value) => value + 1);
    return true;
  }, []);

  const recordBatchSuccess = React.useCallback(
    async (startedAt: number, summary: SriBatchCompletion) => {
      if (summary.succeeded === 0) return;
      await recordSuccess({
        action: "generate",
        startedAt,
        input: {
          mode: "generate",
          inputKind: "batch",
          algorithms,
          files: summary.total,
          byteLength: summary.inputBytes,
        },
        output: {
          succeeded: summary.succeeded,
          failed: summary.failed,
          cancelled: summary.cancelled,
        },
        detail: `Generate SRI · ${summary.total} files`,
        snapshot: {
          version: 1,
          kind: "sri-integrity",
          state: { settings },
        },
      });
    },
    [algorithms, recordSuccess, settings],
  );

  useToolPresetAdapter({
    kind: "sri-integrity",
    version: 1,
    capture: () => settings,
    apply: applySettings,
  });

  React.useEffect(
    () =>
      registerRestore({
        kind: "sri-integrity",
        hasContent: () =>
          Boolean(
            source || file || metadata || result?.text || batchHasContent,
          ),
        restore: (snapshot: ToolHistorySnapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "sri-integrity" ||
            !snapshot.state ||
            typeof snapshot.state !== "object"
          ) {
            return;
          }
          const state = snapshot.state as Record<string, unknown>;
          if (!applySettings(state.settings)) return;
          setSource(
            typeof state.sourceText === "string" ? state.sourceText : "",
          );
          setMetadata(typeof state.metadata === "string" ? state.metadata : "");
          setResult(validResult(state.result) ? state.result : null);
        },
      }),
    [
      applySettings,
      batchHasContent,
      file,
      metadata,
      registerRestore,
      result?.text,
      source,
    ],
  );

  React.useEffect(() => () => abortRef.current?.abort(), []);

  function clearResult() {
    setResult(null);
    setError(null);
  }

  function toggleAlgorithm(algorithm: SriAlgorithm, checked: boolean) {
    if (checked) {
      setAlgorithms((current) =>
        sriAlgorithms.filter(
          (candidate) => candidate === algorithm || current.includes(candidate),
        ),
      );
    } else if (algorithms.length > 1) {
      setAlgorithms((current) =>
        current.filter((candidate) => candidate !== algorithm),
      );
    }
    clearResult();
  }

  async function run() {
    if (running || inputKind === "batch") return;
    let input: HashInput;
    if (inputKind === "file") {
      if (!file) {
        setError(copy.chooseFileError);
        return;
      }
      if (file.size > hashFileByteLimit) {
        setError(copy.fileTooLarge);
        return;
      }
      try {
        input = {
          kind: "file",
          bytes: new Uint8Array(await file.arrayBuffer()),
          fileName: file.name,
        };
      } catch {
        setError(copy.fileReadError);
        return;
      }
    } else {
      input = { kind: "text", text: source };
    }

    const request: SriRequest =
      mode === "generate"
        ? { mode, input, algorithms }
        : { mode, input, metadata };
    const controller = new AbortController();
    abortRef.current = controller;
    setRunning(true);
    setError(null);
    const startedAt = Date.now();
    const next = await executor.execute(request, { signal: controller.signal });
    if (abortRef.current === controller) abortRef.current = null;
    setRunning(false);
    if (!next.ok) {
      setResult(null);
      setError(localizedError(next.error, locale));
      return;
    }
    setResult(next.value);
    await recordSuccess({
      action: mode === "generate" ? "generate" : "verify",
      startedAt,
      input: {
        mode,
        inputKind,
        algorithms: mode === "generate" ? algorithms : undefined,
        byteLength: next.value.byteLength,
        fileName: input.kind === "file" ? input.fileName : undefined,
      },
      output: {
        text: next.value.text,
        verification: next.value.verification,
      },
      detail: `${mode === "generate" ? "Generate" : "Verify"} SRI · ${next.value.byteLength} B`,
      snapshot: {
        version: 1,
        kind: "sri-integrity",
        state: {
          settings,
          sourceText: input.kind === "text" ? source : undefined,
          metadata: mode === "verify" ? metadata : undefined,
          result: next.value,
        },
      },
    });
  }

  function selectFile(selected: File | undefined) {
    if (!selected) return;
    if (selected.size > hashFileByteLimit) {
      setFile(null);
      setError(copy.fileTooLarge);
      setResult(null);
      return;
    }
    setFile(selected);
    clearResult();
  }

  const verification = result?.verification;

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col">
      <div className="bg-muted/35 flex flex-wrap items-center gap-3 border-b px-3 py-2">
        <label className="inline-flex items-center gap-1.5 text-xs">
          <span>{copy.mode}</span>
          <Select
            value={mode}
            onValueChange={(value) => {
              const nextMode = value as SriMode;
              setMode(nextMode);
              if (nextMode === "verify" && inputKind === "batch") {
                setInputKind("text");
              }
              clearResult();
            }}
          >
            <SelectTrigger aria-label={copy.mode} controlSize="sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="generate">{copy.generateMode}</SelectItem>
              <SelectItem value="verify">{copy.verifyMode}</SelectItem>
            </SelectContent>
          </Select>
        </label>
        <label className="inline-flex items-center gap-1.5 text-xs">
          <span>{copy.inputType}</span>
          <Select
            value={inputKind}
            onValueChange={(value) => {
              setInputKind(value as InputKind);
              setFile(null);
              clearResult();
            }}
          >
            <SelectTrigger aria-label={copy.inputType} controlSize="sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {inputKinds
                .filter((value) => mode === "generate" || value !== "batch")
                .map((value) => (
                  <SelectItem key={value} value={value}>
                    {copy[value]}
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
        </label>
        {mode === "generate" ? (
          <fieldset className="flex items-center gap-2 text-xs">
            <legend className="sr-only">{copy.algorithms}</legend>
            <span>{copy.algorithms}</span>
            {sriAlgorithms.map((algorithm) => (
              <label key={algorithm} className={compactCheckboxLabelClasses}>
                <Checkbox
                  aria-label={algorithm}
                  checked={algorithms.includes(algorithm)}
                  onCheckedChange={(checked) =>
                    toggleAlgorithm(algorithm, checked === true)
                  }
                />
                {algorithm}
              </label>
            ))}
          </fieldset>
        ) : null}
        {inputKind !== "batch" ? (
          <>
            <Button size="sm" disabled={running} onClick={() => void run()}>
              <Play />
              {running
                ? copy.running
                : mode === "generate"
                  ? copy.runGenerate
                  : copy.runVerify}
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={!running}
              onClick={() => abortRef.current?.abort()}
            >
              <Square />
              {copy.cancel}
            </Button>
          </>
        ) : null}
      </div>

      <p className="text-muted-foreground flex items-center gap-2 border-b px-3 py-2 text-xs">
        <ShieldCheck className="text-primary size-3.5 shrink-0" />
        {copy.privacy}
      </p>

      {error ? (
        <p
          role="alert"
          className="border-b px-3 py-2 text-xs text-red-600 dark:text-red-400"
        >
          {error}
        </p>
      ) : null}

      {inputKind === "batch" ? (
        <SriFileBatch
          key={batchEpoch}
          locale={locale}
          algorithms={algorithms}
          executor={executor}
          onCompleted={recordBatchSuccess}
          onHasContentChange={setBatchHasContent}
        />
      ) : (
        <div className="grid flex-1 lg:grid-cols-2">
          <section className="flex min-h-[380px] flex-col border-b p-3 lg:border-r lg:border-b-0">
            {inputKind === "text" ? (
              <>
                <label
                  className="mb-2 text-xs font-semibold"
                  htmlFor="sri-source"
                >
                  {copy.source}
                </label>
                <Textarea
                  id="sri-source"
                  aria-label={copy.source}
                  className="bg-muted/20 min-h-56 flex-1 resize-none font-mono text-sm"
                  value={source}
                  spellCheck={false}
                  placeholder={copy.sourcePlaceholder}
                  onChange={(event) => {
                    setSource(event.target.value);
                    clearResult();
                  }}
                />
              </>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center rounded-md border border-dashed p-6 text-center">
                <FileUp className="text-muted-foreground size-9" />
                <p className="text-muted-foreground mt-3 text-xs">
                  {file
                    ? `${file.name} · ${file.size.toLocaleString()} B`
                    : copy.noFile}
                </p>
                <Button
                  className="mt-4"
                  size="sm"
                  variant="outline"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <FileUp />
                  {copy.chooseFile}
                </Button>
                <input
                  ref={fileInputRef}
                  className="hidden"
                  type="file"
                  aria-label={copy.chooseFile}
                  onChange={(event) => selectFile(event.target.files?.[0])}
                />
              </div>
            )}

            {mode === "verify" ? (
              <>
                <label
                  className="mt-3 text-xs font-semibold"
                  htmlFor="sri-metadata"
                >
                  {copy.metadata}
                </label>
                <BaseTextarea
                  id="sri-metadata"
                  aria-label={copy.metadata}
                  className="bg-muted/20 mt-2 min-h-28 resize-y font-mono text-sm"
                  value={metadata}
                  spellCheck={false}
                  placeholder={copy.metadataPlaceholder}
                  onChange={(event) => {
                    setMetadata(event.target.value);
                    clearResult();
                  }}
                />
              </>
            ) : null}
          </section>

          <section className="flex min-h-[380px] flex-col p-3">
            <div className="mb-2 flex flex-wrap items-center gap-1">
              <label
                className="mr-auto text-xs font-semibold"
                htmlFor="sri-output"
              >
                {copy.output}
              </label>
              <Button
                size="sm"
                variant="ghost"
                disabled={!result?.text}
                onClick={() => void copyText(result?.text ?? "", locale)}
              >
                <Clipboard />
                {copy.copy}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                disabled={!result?.text}
                onClick={() =>
                  result && downloadText(result.text, result.downloadName)
                }
              >
                <Download />
                {copy.download}
              </Button>
            </div>
            <Textarea
              id="sri-output"
              aria-label={copy.output}
              className="bg-muted/20 min-h-56 resize-none font-mono text-sm"
              value={result?.text ?? ""}
              readOnly
              spellCheck={false}
              placeholder={copy.outputPlaceholder}
            />
            {result ? (
              <div className="mt-3 rounded-md border p-3 text-xs">
                <p className="flex items-center gap-2 font-medium">
                  {verification?.status === "matched" ? (
                    <CircleCheck className="size-4 text-green-600" />
                  ) : verification?.status === "mismatched" ? (
                    <CircleX className="size-4 text-red-600" />
                  ) : verification?.status === "unverifiable" ? (
                    <CircleHelp className="size-4 text-amber-600" />
                  ) : (
                    <CircleCheck className="size-4 text-green-600" />
                  )}
                  {verification?.status === "matched"
                    ? copy.matched
                    : verification?.status === "mismatched"
                      ? copy.mismatched
                      : verification?.status === "unverifiable"
                        ? copy.unverifiable
                        : copy.generated}
                </p>
                {verification?.strongestAlgorithm ? (
                  <p className="text-muted-foreground mt-2">
                    {copy.strongest}: {verification.strongestAlgorithm} ·{" "}
                    {copy.candidates}: {verification.candidateCount}
                    {verification.ignoredTokenCount
                      ? ` · ${copy.ignored}: ${verification.ignoredTokenCount}`
                      : ""}
                  </p>
                ) : verification?.ignoredTokenCount ? (
                  <p className="text-muted-foreground mt-2">
                    {copy.ignored}: {verification.ignoredTokenCount}
                  </p>
                ) : null}
                <p className="text-muted-foreground mt-2">
                  {copy.bytes}: {result.byteLength.toLocaleString()}
                  {result.fileName ? ` · ${result.fileName}` : ""}
                </p>
              </div>
            ) : null}
          </section>
        </div>
      )}
    </div>
  );
}
