"use client";

import {
  Clipboard,
  Download,
  FileUp,
  Play,
  Square,
  Trash2,
} from "lucide-react";
import * as React from "react";

import { useToolExecutionHistory } from "@/components/layout/tool-history-provider";
import { useToolPresetAdapter } from "@/components/layout/tool-workspace-provider";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  WorkspaceCodeEditor as CodeEditor,
  WorkspaceTextarea as Textarea,
} from "@/features/tools/workspace-fields";
import type { Locale } from "@/lib/i18n/config";
import type {
  EncodingRequest,
  EncodingResponse,
} from "@/lib/tools/encoding/types";
import type { ToolExecutor } from "@/lib/tools/types";
import type { StrictTextFilePolicy } from "@/lib/tools/text/file-import";
import { encodingWorkerExecutor } from "../encoding/worker-executor";
import { formatBytes } from "../encoding/shared";
import { getCodeLanguage } from "../data-format/editor-language";
import { getEditorHistoryControls } from "../editor-history";
import {
  TextFileOverwriteDialog,
  useStrictTextFileImport,
} from "../text/strict-text-file-import";
import { copyText } from "../text/text-tool-shared";

const punycodeTextFilePolicy = {
  extensions: [".txt", ".csv", ".tsv", ".url", ".uri", ".idn"],
  mimeTypes: [
    "text/plain",
    "text/csv",
    "text/tab-separated-values",
    "text/uri-list",
  ],
  mimePrefixes: ["text/"],
} as const satisfies StrictTextFilePolicy;

function downloadText(text: string) {
  const anchor = document.createElement("a");
  anchor.href = URL.createObjectURL(
    new Blob([text], { type: "text/plain;charset=utf-8" }),
  );
  anchor.download = "punycode-result.txt";
  anchor.click();
  URL.revokeObjectURL(anchor.href);
}

export function PunycodeConverter({
  locale,
  executor = encodingWorkerExecutor,
}: {
  locale: Locale;
  executor?: ToolExecutor<EncodingRequest, EncodingResponse>;
}) {
  const zh = locale === "zh";
  const [operation, setOperation] = React.useState<"encode" | "decode">(
    "encode",
  );
  const [source, setSource] = React.useState("");
  const [sourceWasImported, setSourceWasImported] = React.useState(false);
  const [result, setResult] = React.useState<Extract<
    EncodingResponse,
    { kind: "punycode" }
  > | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [running, setRunning] = React.useState(false);
  const fileRef = React.useRef<HTMLInputElement>(null);
  const controllerRef = React.useRef<AbortController | null>(null);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  const sourceLabel = zh ? "域名或标签" : "Domain or label";
  const fileImport = useStrictTextFileImport({
    locale,
    value: source,
    targetLabel: sourceLabel,
    policy: punycodeTextFilePolicy,
    onImport: (value) => {
      setSource(value);
      setSourceWasImported(true);
      resetResult();
    },
  });

  useToolPresetAdapter({
    kind: "punycode-converter",
    version: 1,
    capture: () => ({ operation }),
    apply: (value) => {
      if (!value || typeof value !== "object") return false;
      const next = (value as Record<string, unknown>).operation;
      if (next !== "encode" && next !== "decode") return false;
      setOperation(next);
      return true;
    },
  });

  React.useEffect(
    () =>
      registerRestore({
        kind: "punycode-converter",
        hasContent: () => Boolean(source || result),
        restore: (snapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "punycode-converter" ||
            !snapshot.state ||
            typeof snapshot.state !== "object"
          )
            return;
          const state = snapshot.state as Record<string, unknown>;
          if (state.operation === "encode" || state.operation === "decode")
            setOperation(state.operation);
          if (typeof state.source === "string") setSource(state.source);
          setSourceWasImported(false);
          const restored = state.result as EncodingResponse | undefined;
          setResult(restored?.kind === "punycode" ? restored : null);
        },
      }),
    [registerRestore, result, source],
  );

  function resetResult() {
    setResult(null);
    setError(null);
  }

  async function run() {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setRunning(true);
    setError(null);
    const startedAt = Date.now();
    const request: EncodingRequest = {
      kind: "punycode",
      operation,
      text: source,
    };
    const next = await executor.execute(request, { signal: controller.signal });
    if (controller.signal.aborted) return;
    setRunning(false);
    if (!next.ok) {
      setResult(null);
      setError(next.error.message);
      return;
    }
    if (next.value.kind !== "punycode") return;
    setResult(next.value);
    if (sourceWasImported) return;
    await recordSuccess({
      action: operation,
      startedAt,
      input: request,
      output: next.value,
      detail: `${next.value.labels.length} ${zh ? "个标签" : "labels"} · ${formatBytes(next.value.stats.inputBytes)}`,
      snapshot: {
        version: 1,
        kind: "punycode-converter",
        state: { operation, source, result: next.value },
      },
    });
  }

  function clear() {
    controllerRef.current?.abort();
    fileImport.clearFileError();
    setSource("");
    setSourceWasImported(false);
    setResult(null);
    setError(null);
    setRunning(false);
  }

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-muted/20 flex flex-wrap items-center gap-3 border-b p-3 text-sm">
        <label className="inline-flex items-center gap-2">
          <span className="shrink-0">{zh ? "操作" : "Operation"}</span>
          <Select
            value={operation}
            onValueChange={(value) => {
              setOperation(value as typeof operation);
              resetResult();
            }}
          >
            <SelectTrigger
              aria-label={zh ? "操作" : "Operation"}
              controlSize="sm"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="encode">{zh ? "编码" : "Encode"}</SelectItem>
              <SelectItem value="decode">{zh ? "解码" : "Decode"}</SelectItem>
            </SelectContent>
          </Select>
        </label>
        <Button
          size="sm"
          variant="outline"
          onClick={() => fileRef.current?.click()}
        >
          <FileUp />
          {zh ? "选择文件" : "Choose file"}
        </Button>
        <input
          ref={fileRef}
          className="sr-only"
          type="file"
          accept={fileImport.accept}
          aria-label={zh ? "选择输入文件" : "Choose input file"}
          onChange={(event) => void fileImport.upload(event)}
        />
        <Button
          size="sm"
          disabled={running || !source}
          onClick={() => void run()}
        >
          <Play />
          {operation === "encode"
            ? zh
              ? "编码"
              : "Encode"
            : zh
              ? "解码"
              : "Decode"}
        </Button>
        {running ? (
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              controllerRef.current?.abort();
              setRunning(false);
            }}
          >
            <Square />
            {zh ? "取消" : "Cancel"}
          </Button>
        ) : null}
        <Button size="sm" variant="ghost" onClick={clear}>
          <Trash2 />
          {zh ? "清空" : "Clear"}
        </Button>
      </div>
      <p className="border-b px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
        {zh
          ? "此工具检查 Punycode 与 DNS 基础结构，但不判断域名可注册性、同形异义风险或完整 UTS #46 策略。"
          : "This tool checks Punycode and basic DNS structure, not registrability, confusables, or the full UTS #46 policy."}
      </p>
      {fileImport.fileError ? (
        <p
          role="alert"
          className="border-b px-3 py-2 text-xs text-red-600 dark:text-red-400"
        >
          {fileImport.fileError}
        </p>
      ) : null}
      {error ? (
        <p
          role="alert"
          className="border-b px-3 py-2 text-xs text-red-600 dark:text-red-400"
        >
          {error}
        </p>
      ) : null}
      {result?.warnings.map((warning) => (
        <p
          key={warning}
          className="border-b px-3 py-2 text-xs text-amber-700 dark:text-amber-300"
        >
          {warning}
        </p>
      ))}
      <div className="grid flex-1 lg:grid-cols-2 lg:divide-x">
        <section className="flex min-h-80 min-w-0 flex-col p-3">
          <label
            id="punycode-input-label"
            className="mb-2 text-xs font-semibold"
          >
            {zh ? "域名或标签" : "Domain or label"}
          </label>
          <CodeEditor
            ariaLabelledBy="punycode-input-label"
            className="min-h-64 flex-1"
            value={source}
            onChange={(next) => {
              fileImport.clearFileError();
              setSource(next);
              setSourceWasImported(false);
              resetResult();
            }}
            workspacePersistenceDisabled={sourceWasImported}
            language={getCodeLanguage("plain-text")}
            languageName="plain-text"
            historyControls={getEditorHistoryControls(locale)}
          />
        </section>
        <section className="flex min-h-80 min-w-0 flex-col p-3">
          <div className="mb-2 flex items-center gap-1">
            <label
              htmlFor="punycode-output"
              className="mr-auto text-xs font-semibold"
            >
              {zh ? "输出" : "Output"}
            </label>
            <Button
              size="sm"
              variant="ghost"
              disabled={!result}
              onClick={() => result && void copyText(result.text, locale)}
            >
              <Clipboard />
              {zh ? "复制" : "Copy"}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={!result}
              onClick={() => result && downloadText(result.text)}
            >
              <Download />
              {zh ? "下载" : "Download"}
            </Button>
          </div>
          <Textarea
            id="punycode-output"
            aria-label={zh ? "输出" : "Output"}
            className="bg-muted/20 min-h-64 flex-1 resize-none font-mono text-sm"
            readOnly
            value={result?.text ?? ""}
          />
          {result ? (
            <p className="text-muted-foreground mt-2 text-xs">
              {formatBytes(result.stats.inputBytes)} →{" "}
              {formatBytes(result.stats.outputBytes)}
            </p>
          ) : null}
        </section>
      </div>
      {result ? (
        <section className="border-t p-3">
          <h2 className="mb-2 text-sm font-semibold">
            {zh ? "标签映射" : "Label mapping"}
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-muted-foreground">
                <tr>
                  <th className="px-2 py-1">{zh ? "输入" : "Input"}</th>
                  <th className="px-2 py-1">{zh ? "输出" : "Output"}</th>
                  <th className="px-2 py-1">ACE</th>
                  <th className="px-2 py-1">{zh ? "字节" : "Bytes"}</th>
                </tr>
              </thead>
              <tbody>
                {result.labels.map((label, index) => (
                  <tr key={`${label.input}-${index}`} className="border-t">
                    <td className="px-2 py-1 font-mono">{label.input}</td>
                    <td className="px-2 py-1 font-mono">{label.output}</td>
                    <td className="px-2 py-1">
                      {label.ace ? (zh ? "是" : "Yes") : zh ? "否" : "No"}
                    </td>
                    <td className="px-2 py-1">{label.asciiBytes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
      <TextFileOverwriteDialog {...fileImport.overwriteDialogProps} />
    </div>
  );
}
