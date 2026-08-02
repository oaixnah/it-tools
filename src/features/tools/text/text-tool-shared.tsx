"use client";

import {
  Clipboard,
  Download,
  Eraser,
  FileUp,
  LoaderCircle,
} from "lucide-react";
import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { WorkspaceTextarea as Textarea } from "@/features/tools/workspace-fields";
import type { Locale } from "@/lib/i18n/config";
import type { ToolError, ToolExecutor } from "@/lib/tools/types";
import {
  getStrictTextFileAccept,
  readStrictTextFile,
  type StrictTextFilePolicy,
} from "@/lib/tools/text/file-import";
import type { TextToolRequest, TextToolResponse } from "@/lib/tools/text/types";
import { maxTextInputBytes } from "@/lib/tools/text/types";
import { textWorkerExecutor } from "./worker-executor";
import {
  strictTextFileErrorMessage,
  TextFileOverwriteDialog,
} from "./strict-text-file-import";

const commonTextFilePolicy = {
  extensions: [".txt", ".md", ".markdown", ".log", ".csv"],
  mimeTypes: ["text/plain", "text/markdown", "text/x-markdown", "text/csv"],
  mimePrefixes: ["text/"],
} as const satisfies StrictTextFilePolicy;

export const commonLabels = {
  zh: {
    input: "输入",
    output: "输出",
    example: "示例",
    upload: "上传文本文件",
    clear: "清空",
    copy: "复制",
    download: "下载",
    copied: "已复制",
    downloaded: "已开始下载",
    processing: "实时处理中…",
    empty: "输入文本后将在这里实时显示结果。",
    fileError: "无法读取该文本文件。",
  },
  en: {
    input: "Input",
    output: "Output",
    example: "Example",
    upload: "Upload text file",
    clear: "Clear",
    copy: "Copy",
    download: "Download",
    copied: "Copied",
    downloaded: "Download started",
    processing: "Updating…",
    empty: "Enter text to see the result update here.",
    fileError: "This text file could not be read.",
  },
} as const;

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  if (error.code === "LIMIT_EXCEEDED") return "文本输入不能超过 5 MiB。";
  if (error.code === "CANCELLED") return "处理已取消。";
  if (error.message.includes("binary")) return "输入疑似包含二进制数据。";
  if (error.message.includes("Filter")) return "请输入筛选文本。";
  if (error.message.includes("Search")) return "请输入查找文本。";
  if (error.message.includes("prefix")) return "请输入前缀或后缀。";
  if (error.message.includes("integer")) return "起始编号必须是整数。";
  return "处理文本时发生错误。";
}

export function useTextToolExecution(
  request: TextToolRequest,
  locale: Locale,
  executor: ToolExecutor<
    TextToolRequest,
    TextToolResponse
  > = textWorkerExecutor,
) {
  const [result, setResult] = React.useState<TextToolResponse | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [processing, setProcessing] = React.useState(false);

  React.useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setProcessing(true);
      void executor
        .execute(request, { signal: controller.signal })
        .then((next) => {
          if (controller.signal.aborted) return;
          setProcessing(false);
          if (next.ok) {
            setResult(next.value);
            setError(null);
          } else if (next.error.code !== "CANCELLED") {
            setResult(null);
            setError(localizedError(next.error, locale));
          }
        });
    }, 120);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [executor, locale, request]);

  return { result, error, processing };
}

export async function readTextFile(file: File) {
  if (file.size > maxTextInputBytes) {
    throw new Error("Text input must not exceed 5 MiB.");
  }
  const text = await file.text();
  if (text.includes("\0")) {
    throw new Error("The input appears to contain binary data.");
  }
  if (new TextEncoder().encode(text).byteLength > maxTextInputBytes) {
    throw new Error("Text input must not exceed 5 MiB.");
  }
  return text;
}

export function downloadText(
  text: string,
  fileName: string,
  type = "text/plain;charset=utf-8",
) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function InputPanel({
  locale,
  value,
  onChange,
  onExample,
  onImport,
  workspacePersistenceDisabled = false,
  label,
}: {
  locale: Locale;
  value: string;
  onChange: (value: string) => void;
  onExample: () => void;
  onImport?: (value: string) => void;
  workspacePersistenceDisabled?: boolean;
  label?: string;
}) {
  const t = commonLabels[locale];
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [fileError, setFileError] = React.useState<string | null>(null);
  const [pendingFileText, setPendingFileText] = React.useState<string | null>(
    null,
  );

  function applyImport(text: string) {
    (onImport ?? onChange)(text);
    setFileError(null);
  }

  async function upload(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (files.length === 0) return;
    const result = await readStrictTextFile(files, commonTextFilePolicy);
    if (!result.ok) {
      setFileError(strictTextFileErrorMessage(result.error, locale));
      return;
    }
    setFileError(null);
    if (value.length > 0) setPendingFileText(result.text);
    else applyImport(result.text);
  }
  return (
    <section className="flex min-h-[360px] flex-col">
      <div className="bg-muted/35 flex min-h-10 flex-wrap items-center gap-1 border-b px-2 py-1.5">
        <span id="text-input-label" className="mr-auto text-xs font-semibold">
          {label ?? t.input}
        </span>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            setFileError(null);
            onExample();
          }}
        >
          {t.example}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => inputRef.current?.click()}
        >
          <FileUp />
          {t.upload}
        </Button>
        <input
          ref={inputRef}
          className="sr-only"
          type="file"
          accept={getStrictTextFileAccept(commonTextFilePolicy)}
          aria-label={t.upload}
          onChange={(event) => void upload(event)}
        />
        <Button
          size="sm"
          variant="ghost"
          disabled={!value}
          onClick={() => {
            setFileError(null);
            onChange("");
          }}
        >
          <Eraser />
          {t.clear}
        </Button>
      </div>
      {fileError ? (
        <p
          role="alert"
          className="border-b px-3 py-2 text-xs text-red-600 dark:text-red-400"
        >
          {fileError}
        </p>
      ) : null}
      <Textarea
        aria-labelledby="text-input-label"
        value={value}
        onChange={(event) => {
          setFileError(null);
          onChange(event.target.value);
        }}
        workspacePersistenceDisabled={workspacePersistenceDisabled}
        className="min-h-[320px] flex-1 resize-none rounded-none border-0 p-3 font-mono text-xs shadow-none focus-visible:ring-0"
        spellCheck={false}
      />
      <TextFileOverwriteDialog
        locale={locale}
        open={pendingFileText !== null}
        targetLabel={label ?? t.input}
        onCancel={() => setPendingFileText(null)}
        onReplace={() => {
          if (pendingFileText !== null) applyImport(pendingFileText);
          setPendingFileText(null);
        }}
      />
    </section>
  );
}

export function OutputPanel({
  locale,
  value,
  error,
  processing,
  onCopy,
  onDownload,
  label,
}: {
  locale: Locale;
  value: string;
  error: string | null;
  processing: boolean;
  onCopy: () => void;
  onDownload: () => void;
  label?: string;
}) {
  const t = commonLabels[locale];
  const disabled = processing || Boolean(error) || !value;
  return (
    <section className="flex min-h-[360px] flex-col">
      <div className="bg-muted/35 flex min-h-10 items-center gap-2 border-b px-2 py-1.5">
        <span id="text-output-label" className="mr-auto text-xs font-semibold">
          {label ?? t.output}
        </span>
        {processing ? (
          <span
            role="status"
            className="text-muted-foreground flex items-center gap-1 text-[11px]"
          >
            <LoaderCircle className="size-3 animate-spin" />
            {t.processing}
          </span>
        ) : null}
        <Button size="sm" variant="ghost" disabled={disabled} onClick={onCopy}>
          <Clipboard />
          {t.copy}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          disabled={disabled}
          onClick={onDownload}
        >
          <Download />
          {t.download}
        </Button>
      </div>
      {error ? (
        <p
          role="alert"
          className="border-b px-3 py-2 text-xs text-red-600 dark:text-red-400"
        >
          {error}
        </p>
      ) : null}
      <Textarea
        aria-labelledby="text-output-label"
        value={value}
        readOnly
        placeholder={t.empty}
        className="min-h-[320px] flex-1 resize-none rounded-none border-0 p-3 font-mono text-xs shadow-none focus-visible:ring-0"
        spellCheck={false}
      />
    </section>
  );
}

export async function copyText(text: string, locale: Locale) {
  await navigator.clipboard.writeText(text);
  toast.success(commonLabels[locale].copied);
}
