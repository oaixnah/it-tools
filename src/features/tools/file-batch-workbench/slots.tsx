"use client";

import { FileUp, X } from "lucide-react";
import * as React from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { FileBatchSnapshot } from "@/lib/tools/file-batch/types";
import { ToolErrorAlert } from "../tool-feedback-shared";

export function FileBatchDropZone({
  children,
  className,
  onFiles,
}: {
  children: React.ReactNode;
  className?: string;
  onFiles(files: File[]): void;
}) {
  return (
    <div
      className={className}
      onDragOver={(event) => {
        if (event.dataTransfer.types.includes("Files")) {
          event.preventDefault();
        }
      }}
      onDrop={(event) => {
        if (!event.dataTransfer.files.length) return;
        event.preventDefault();
        onFiles(Array.from(event.dataTransfer.files));
      }}
    >
      {children}
    </div>
  );
}

export function FileBatchFilePicker({
  accept,
  ariaLabel,
  chooseLabel,
  disabled,
  hasSelection,
  inputRef,
  onChange,
  replaceLabel,
}: {
  accept?: string;
  ariaLabel: string;
  chooseLabel: string;
  disabled?: boolean;
  hasSelection: boolean;
  inputRef: React.RefObject<HTMLInputElement | null>;
  onChange: React.ChangeEventHandler<HTMLInputElement>;
  replaceLabel: string;
}) {
  return (
    <>
      <input
        ref={inputRef}
        className="sr-only"
        type="file"
        multiple
        accept={accept}
        aria-label={ariaLabel}
        onChange={onChange}
      />
      <Button
        className="w-full"
        variant="outline"
        onClick={() => inputRef.current?.click()}
        disabled={disabled}
      >
        <FileUp /> {hasSelection ? replaceLabel : chooseLabel}
      </Button>
    </>
  );
}

export function FileBatchSelectionSummary({
  badgeLabels,
  className = "flex flex-wrap gap-2",
  selectedLabel,
}: {
  badgeLabels: readonly string[];
  className?: string;
  selectedLabel: string;
}) {
  return (
    <div className={className}>
      <Badge variant="local">{selectedLabel}</Badge>
      {badgeLabels.map((label) => (
        <Badge key={label} variant="outline">
          {label}
        </Badge>
      ))}
    </div>
  );
}

export function FileBatchSelectedFileList({
  ariaLabel,
  className,
  files,
  number,
  onRemove,
  removeLabel,
  running,
}: {
  ariaLabel: string;
  className: string;
  files: readonly File[];
  number: Intl.NumberFormat;
  onRemove(index: number): void;
  removeLabel(name: string): string;
  running: boolean;
}) {
  return (
    <ul className={className} aria-label={ariaLabel}>
      {files.map((file, index) => (
        <li
          key={`${file.name}:${file.size}:${file.lastModified}:${index}`}
          className="bg-muted/35 flex min-w-0 items-center gap-2 rounded-md p-2"
        >
          <span className="text-muted-foreground w-7 shrink-0 text-right font-mono text-xs">
            {index + 1}
          </span>
          <span className="min-w-0 flex-1">
            <span
              className="block truncate font-mono text-sm"
              title={file.name}
            >
              {file.name}
            </span>
            <span className="text-muted-foreground block text-xs">
              {number.format(file.size)} bytes
            </span>
          </span>
          <Button
            size="icon"
            variant="ghost"
            disabled={running}
            aria-label={removeLabel(file.name)}
            onClick={() => onRemove(index)}
          >
            <X />
          </Button>
        </li>
      ))}
    </ul>
  );
}

export function FileBatchPreview({
  alt,
  className = "bg-checkerboard max-h-56 w-full rounded-md border object-contain",
  src,
}: {
  alt: string;
  className?: string;
  src: string | null;
}) {
  if (!src) return null;
  return (
    // Blob URLs are local and revoked when the selection changes.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} className={className} />
  );
}

export function FileBatchControlGroup({
  children,
  className = "flex flex-wrap gap-2",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={className}>{children}</div>;
}

export function FileBatchProgressMeter({
  progressLabel,
  progressPercent,
  snapshot,
  summaryLabel,
  textClassName = "text-xs",
}: {
  progressLabel: string;
  progressPercent: number;
  snapshot: FileBatchSnapshot;
  summaryLabel: string;
  textClassName?: string;
}) {
  return (
    <div className="space-y-2">
      <div
        className={`flex flex-wrap items-center justify-between gap-2 ${textClassName}`}
      >
        <span>
          {progressLabel}: {progressPercent}%
        </span>
        <span className="text-muted-foreground">{summaryLabel}</span>
      </div>
      <progress
        className="accent-primary h-2 w-full"
        aria-label={progressLabel}
        value={snapshot.summary.progress}
        max={1}
      />
    </div>
  );
}

export function FileBatchResultItem({
  children,
  className,
}: {
  children: React.ReactNode;
  className: string;
}) {
  return <li className={className}>{children}</li>;
}

export function FileBatchValidationHint({
  className,
  message,
  variant = "plain",
}: {
  className?: string;
  message: string | null;
  variant?: "plain" | "compact";
}) {
  return (
    <ToolErrorAlert variant={variant} className={className}>
      {message}
    </ToolErrorAlert>
  );
}
