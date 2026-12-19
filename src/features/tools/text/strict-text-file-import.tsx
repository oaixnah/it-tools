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
import { formatLocalizedCopy } from "@/lib/i18n/copy";
import {
  strictTextFileImportCopyFor,
  strictTextFileImportErrorCopyFor,
} from "@/lib/i18n/tool-copy/strict-text-file-import";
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
  const copy = strictTextFileImportErrorCopyFor(locale);
  if (error === "TOO_MANY_FILES") return copy.tooManyFiles;
  if (error === "UNSUPPORTED_FILE") return copy.unsupportedFile;
  if (error === "FILE_TOO_LARGE") return copy.fileTooLarge;
  if (error === "INVALID_UTF8") return copy.invalidUtf8;
  if (error === "BINARY_TEXT") return copy.binaryText;
  return copy.readFailed;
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
  const copy = strictTextFileImportCopyFor(locale);
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onCancel()}>
      <DialogContent closeLabel={copy.close} className="p-5">
        <DialogTitle>
          {formatLocalizedCopy(copy.overwriteTitle, { target: targetLabel })}
        </DialogTitle>
        <DialogDescription className="mt-2">
          {copy.overwriteDescription}
        </DialogDescription>
        <div className="mt-5 flex justify-end gap-2">
          <DialogClose asChild>
            <Button variant="outline">{copy.cancel}</Button>
          </DialogClose>
          <Button onClick={onReplace}>{copy.replaceField}</Button>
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
