"use client";

import * as React from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import type { Locale } from "@/lib/i18n/config";
import {
  getStrictTextFileAccept,
  readStrictTextFile,
  type StrictTextFilePolicy,
  type StrictTextFileReadError,
} from "@/lib/tools/text/file-import";

export function strictTextFileErrorMessage(
  error: StrictTextFileReadError,
  locale: Locale,
) {
  const zh = locale === "zh";
  if (error === "TOO_MANY_FILES")
    return zh ? "一次只能导入一个文件。" : "Import one file at a time.";
  if (error === "UNSUPPORTED_FILE")
    return zh
      ? "请选择此输入支持的文件类型。"
      : "Choose a file type supported by this input.";
  if (error === "FILE_TOO_LARGE")
    return zh
      ? "文本文件不能超过 5 MiB。"
      : "The text file must not exceed 5 MiB.";
  if (error === "INVALID_UTF8")
    return zh
      ? "文件不是有效的 UTF-8 文本。"
      : "The file is not valid UTF-8 text.";
  if (error === "BINARY_TEXT")
    return zh
      ? "文件疑似包含二进制数据。"
      : "The file appears to contain binary data.";
  return zh ? "无法读取该文本文件。" : "The text file could not be read.";
}

export function TextFileOverwriteDialog({
  locale,
  open,
  targetLabel,
  onCancel,
  onReplace,
}: {
  locale: Locale;
  open: boolean;
  targetLabel: string;
  onCancel: () => void;
  onReplace: () => void;
}) {
  const zh = locale === "zh";
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onCancel()}>
      <DialogContent closeLabel={zh ? "关闭" : "Close"} className="p-5">
        <DialogTitle>
          {zh ? `覆盖“${targetLabel}”？` : `Replace “${targetLabel}”?`}
        </DialogTitle>
        <DialogDescription className="mt-2">
          {zh
            ? "导入会替换此字段当前的非空内容。其他输入不会改变。"
            : "Importing replaces the current non-empty content in this field. Other inputs stay unchanged."}
        </DialogDescription>
        <div className="mt-5 flex justify-end gap-2">
          <DialogClose asChild>
            <Button variant="outline">{zh ? "取消" : "Cancel"}</Button>
          </DialogClose>
          <Button onClick={onReplace}>
            {zh ? "覆盖字段" : "Replace field"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function useStrictTextFileImport({
  locale,
  value,
  targetLabel,
  policy,
  onImport,
  maximumBytes,
  errorMessage,
}: {
  locale: Locale;
  value: string;
  targetLabel: string;
  policy: StrictTextFilePolicy;
  onImport: (value: string) => void;
  maximumBytes?: number;
  errorMessage?: (error: StrictTextFileReadError) => string;
}) {
  const [fileError, setFileError] = React.useState<string | null>(null);
  const [pendingFileText, setPendingFileText] = React.useState<string | null>(
    null,
  );

  function applyImport(text: string) {
    onImport(text);
    setFileError(null);
  }

  async function upload(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (files.length === 0) return;
    const result = await readStrictTextFile(files, policy, maximumBytes);
    if (!result.ok) {
      setFileError(
        errorMessage?.(result.error) ??
          strictTextFileErrorMessage(result.error, locale),
      );
      return;
    }
    setFileError(null);
    if (value.length > 0) setPendingFileText(result.text);
    else applyImport(result.text);
  }

  return {
    accept: getStrictTextFileAccept(policy),
    fileError,
    clearFileError: () => setFileError(null),
    upload,
    overwriteDialogProps: {
      locale,
      open: pendingFileText !== null,
      targetLabel,
      onCancel: () => setPendingFileText(null),
      onReplace: () => {
        if (pendingFileText !== null) applyImport(pendingFileText);
        setPendingFileText(null);
      },
    },
  };
}
