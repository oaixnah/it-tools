"use client";

import {
  Download,
  FileOutput,
  FileUp,
  Play,
  ShieldCheck,
  Square,
  Trash2,
} from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Locale } from "@/lib/i18n/config";
import {
  pdfTextWatermarkCopyFor,
  pdfTextWatermarkErrorCopyFor,
} from "@/lib/i18n/tool-copy/pdf-text-watermark";
import {
  maximumPdfFileBytes,
  maximumPdfWatermarkTextCharacters,
  pdfTextWatermarkFontSizes,
  pdfTextWatermarkOpacities,
  pdfTextWatermarkRotations,
  type PdfTextWatermarkFontSize,
  type PdfTextWatermarkOpacity,
  type PdfTextWatermarkResult,
  type PdfTextWatermarkRotation,
  type PdfTextWatermarkWorkerRequest,
} from "@/lib/tools/pdf-pages/types";
import type { ToolError, ToolExecutor } from "@/lib/tools/types";
import {
  useToolFileInput,
  useToolFileOutput,
} from "@/components/layout/tool-workspace-provider";
import { pdfTextWatermarkWorkerExecutor } from "../pdf-pages-worker-executor";
import { downloadPdfBlob } from "../pdf-workbench-shared";
import {
  ToolErrorAlert,
  ToolResultCard,
  ToolResultEmpty,
} from "../tool-feedback-shared";

const defaults = {
  text: "CONFIDENTIAL",
  fontSize: 48 as PdfTextWatermarkFontSize,
  opacity: 0.2 as PdfTextWatermarkOpacity,
  color: "#64748B",
  rotation: -45 as PdfTextWatermarkRotation,
};

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  const errors = pdfTextWatermarkErrorCopyFor(locale);
  if (error.path === "timeout") return errors.timeout;
  if (error.path === "text") return errors.text;
  if (["fontSize", "opacity", "color", "rotation"].includes(error.path ?? ""))
    return errors.style;
  if (error.path === "output") return errors.output;
  if (error.path === "file") return errors.file;
  return errors.fallback;
}

export function PdfTextWatermark({
  locale,
  executor = pdfTextWatermarkWorkerExecutor,
}: {
  locale: Locale;
  executor?: ToolExecutor<
    PdfTextWatermarkWorkerRequest,
    PdfTextWatermarkResult
  >;
}) {
  const c = pdfTextWatermarkCopyFor(locale);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const controllerRef = React.useRef<AbortController | null>(null);
  const [file, setFile] = React.useState<File | null>(null);
  const [text, setText] = React.useState(defaults.text);
  const [fontSize, setFontSize] = React.useState(defaults.fontSize);
  const [opacity, setOpacity] = React.useState(defaults.opacity);
  const [color, setColor] = React.useState(defaults.color);
  const [rotation, setRotation] = React.useState(defaults.rotation);
  const [result, setResult] = React.useState<PdfTextWatermarkResult | null>(
    null,
  );
  const [error, setError] = React.useState<string | null>(null);
  const [running, setRunning] = React.useState(false);

  React.useEffect(() => () => controllerRef.current?.abort(), []);
  useToolFileInput(file, selectFile);
  useToolFileOutput(
    result
      ? {
          blob: result.blob,
          fileName: result.fileName,
          mediaType: "application/pdf",
        }
      : null,
  );

  function cancel() {
    controllerRef.current?.abort();
    controllerRef.current = null;
    setRunning(false);
  }

  function reset() {
    cancel();
    setFile(null);
    setText(defaults.text);
    setFontSize(defaults.fontSize);
    setOpacity(defaults.opacity);
    setColor(defaults.color);
    setRotation(defaults.rotation);
    setResult(null);
    setError(null);
  }

  function invalidate() {
    setResult(null);
    setError(null);
  }

  function selectFile(next: File) {
    cancel();
    if (next.size > maximumPdfFileBytes) {
      setFile(null);
      setResult(null);
      setError(c.fileTooLarge);
      return;
    }
    setFile(next);
    invalidate();
  }

  function chooseFile(event: React.ChangeEvent<HTMLInputElement>) {
    const next = event.target.files?.[0] ?? null;
    event.target.value = "";
    if (next) selectFile(next);
  }

  async function applyWatermark() {
    if (!file || !text) return;
    cancel();
    const controller = new AbortController();
    controllerRef.current = controller;
    setRunning(true);
    setError(null);
    const next = await executor.execute(
      {
        task: "watermark-text",
        file,
        text,
        fontSize,
        opacity,
        color,
        rotation,
      },
      { signal: controller.signal },
    );
    if (controller.signal.aborted) return;
    controllerRef.current = null;
    setRunning(false);
    if (!next.ok) {
      setResult(null);
      if (next.error.code !== "CANCELLED")
        setError(localizedError(next.error, locale));
      return;
    }
    setResult(next.value);
  }

  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-2">
      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>{c.inputTitle}</CardTitle>
          <CardDescription>{c.inputDescription}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <input
            ref={inputRef}
            className="sr-only"
            type="file"
            accept=".pdf,application/pdf"
            aria-label={c.choose}
            onChange={chooseFile}
          />
          <Button
            className="w-full"
            variant="outline"
            onClick={() => inputRef.current?.click()}
          >
            <FileUp />
            {file ? c.replace : c.choose}
          </Button>
          {file ? (
            <div className="bg-muted/35 rounded-md border p-3">
              <p className="font-mono text-sm break-all">{file.name}</p>
              <p className="text-muted-foreground mt-1 text-xs">
                {file.size.toLocaleString()} bytes
              </p>
            </div>
          ) : (
            <p className="text-muted-foreground text-sm">{c.empty}</p>
          )}
          <label className="block space-y-2 text-sm font-medium">
            <span>{c.text}</span>
            <Input
              value={text}
              maxLength={maximumPdfWatermarkTextCharacters}
              aria-label={c.text}
              onChange={(event) => {
                setText(event.target.value);
                invalidate();
              }}
            />
            <span className="text-muted-foreground block text-xs font-normal">
              {c.textHelp}
            </span>
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-2 text-sm font-medium">
              <span>{c.size}</span>
              <Select
                value={String(fontSize)}
                onValueChange={(value) => {
                  setFontSize(Number(value) as PdfTextWatermarkFontSize);
                  invalidate();
                }}
              >
                <SelectTrigger aria-label={c.size} controlSize="sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {pdfTextWatermarkFontSizes.map((value) => (
                    <SelectItem key={value} value={String(value)}>
                      {value} pt
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </label>
            <label className="block space-y-2 text-sm font-medium">
              <span>{c.opacity}</span>
              <Select
                value={String(opacity)}
                onValueChange={(value) => {
                  setOpacity(Number(value) as PdfTextWatermarkOpacity);
                  invalidate();
                }}
              >
                <SelectTrigger aria-label={c.opacity} controlSize="sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {pdfTextWatermarkOpacities.map((value) => (
                    <SelectItem key={value} value={String(value)}>
                      {value * 100}%
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </label>
            <label className="block space-y-2 text-sm font-medium">
              <span>{c.color}</span>
              <Input
                value={color}
                aria-label={c.color}
                spellCheck={false}
                onChange={(event) => {
                  setColor(event.target.value);
                  invalidate();
                }}
              />
            </label>
            <label className="block space-y-2 text-sm font-medium">
              <span>{c.rotation}</span>
              <Select
                value={String(rotation)}
                onValueChange={(value) => {
                  setRotation(Number(value) as PdfTextWatermarkRotation);
                  invalidate();
                }}
              >
                <SelectTrigger aria-label={c.rotation} controlSize="sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {pdfTextWatermarkRotations.map((value) => (
                    <SelectItem key={value} value={String(value)}>
                      {value}°
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </label>
          </div>
          <div className="flex flex-wrap gap-2">
            {running ? (
              <Button variant="destructive" onClick={cancel}>
                <Square />
                {c.cancel}
              </Button>
            ) : (
              <Button
                disabled={!file || !text}
                onClick={() => void applyWatermark()}
              >
                <Play />
                {c.apply}
              </Button>
            )}
            <Button variant="ghost" onClick={reset}>
              <Trash2 />
              {c.reset}
            </Button>
          </div>
          <p className="flex items-start gap-2 text-xs text-emerald-700 dark:text-emerald-300">
            <ShieldCheck className="mt-0.5 size-4 shrink-0" />
            {c.privacy}
          </p>
          <p className="text-muted-foreground text-xs">{c.limits}</p>
          {error ? (
            <ToolErrorAlert variant="plain">{error}</ToolErrorAlert>
          ) : null}
        </CardContent>
      </Card>
      <ToolResultCard
        className="min-w-0"
        title={c.resultTitle}
        description={c.resultDescription}
      >
        {!result ? (
          <ToolResultEmpty>
            <FileOutput className="size-8" />
            {c.noResult}
          </ToolResultEmpty>
        ) : (
          <div className="space-y-4" data-testid="pdf-text-watermark-result">
            <div className="flex flex-wrap gap-2">
              <Badge variant="local">
                {result.pageCount} {c.pages}
              </Badge>
              <Badge variant="outline">
                {result.outputBytes.toLocaleString()} bytes
              </Badge>
            </div>
            <code className="bg-muted/35 block rounded-md border p-3 text-sm">
              {result.fileName}
            </code>
            <Button
              variant="outline"
              onClick={() => {
                downloadPdfBlob(result.blob, result.fileName);
                toast.success(c.downloaded);
              }}
            >
              <Download />
              {c.download}
            </Button>
          </div>
        )}
      </ToolResultCard>
    </div>
  );
}
