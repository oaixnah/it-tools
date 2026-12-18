"use client";

import { Clipboard, Download, Eraser, FlaskConical, Play } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { useToolExecutionHistory } from "@/components/layout/tool-history-provider";
import {
  useToolTextOutput,
  useToolWorkspaceTextField,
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
import { Textarea } from "@/components/ui/textarea";
import type { Locale } from "@/lib/i18n/config";
import { formatLocalizedCopy } from "@/lib/i18n/copy";
import {
  colorPaletteGeneratorCopyFor,
  colorPaletteGeneratorErrorCopyFor,
} from "@/lib/i18n/tool-copy/color-palette-generator";
import { generateColorPalette } from "@/lib/tools/color-palette-generator/transform";
import type {
  ColorPaletteRequest,
  ColorPaletteResult,
  PaletteScheme,
} from "@/lib/tools/color-palette-generator/types";
import type { ToolError } from "@/lib/tools/types";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { copyText, downloadText } from "../text/text-tool-shared";
import { ToolErrorAlert } from "../tool-feedback-shared";

const sampleRequest: ColorPaletteRequest = {
  seed: "#336699",
  scheme: "analogous",
  steps: "5",
};

const schemes: PaletteScheme[] = [
  "monochromatic",
  "analogous",
  "complementary",
  "triadic",
];

function viewCopy(ui: ReturnType<typeof colorPaletteGeneratorCopyFor>) {
  return {
    ...ui,
    mappedSummary: (count: number) =>
      formatLocalizedCopy(ui.mappedSummary, { count }),
    copySwatch: (hex: string) => formatLocalizedCopy(ui.copySwatch, { hex }),
  };
}

function isPaletteRequest(value: unknown): value is ColorPaletteRequest {
  if (!value || typeof value !== "object") return false;
  const request = value as Partial<ColorPaletteRequest>;
  return (
    typeof request.seed === "string" &&
    typeof request.steps === "string" &&
    typeof request.scheme === "string" &&
    schemes.includes(request.scheme as PaletteScheme)
  );
}

function localizedError(error: ToolError, locale: Locale) {
  const errors = colorPaletteGeneratorErrorCopyFor(locale);
  if (error.path === "seed") return errors.seed;
  if (error.path === "scheme") return errors.scheme;
  if (error.path === "steps") {
    if (error.code === "EMPTY_INPUT") return errors.stepsEmpty;
    if (error.code === "INVALID_INPUT") return errors.stepsInteger;
    return errors.stepsRange;
  }
  return error.message;
}

export function ColorPaletteGenerator({ locale }: { locale: Locale }) {
  const copy = viewCopy(colorPaletteGeneratorCopyFor(locale));
  const [request, setRequest] =
    React.useState<ColorPaletteRequest>(sampleRequest);
  const [result, setResult] = React.useState<ColorPaletteResult | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  const workspaceId = React.useId();

  useToolTextOutput(result?.json ?? "");
  const applyWorkspaceSeed = React.useCallback((value: string) => {
    setRequest((current) => ({ ...current, seed: value }));
    setResult(null);
    setError(null);
  }, []);
  useToolWorkspaceTextField({
    id: workspaceId,
    readOnly: false,
    value: request.seed,
    apply: applyWorkspaceSeed,
  });

  const execute = React.useCallback(
    (nextRequest: ColorPaletteRequest, record: boolean) => {
      const startedAt = Date.now();
      const next = generateColorPalette(nextRequest);
      if (!next.ok) {
        setResult(null);
        setError(localizedError(next.error, locale));
        return;
      }
      setResult(next.value);
      setError(null);
      if (record) {
        const colorCount = next.value.groups.length * next.value.steps;
        void recordSuccess({
          action: next.value.scheme,
          startedAt,
          input: nextRequest,
          output: next.value,
          detail: `${next.value.seed} · ${colorCount}`,
          snapshot: {
            version: 1,
            kind: "color-palette-generator",
            state: nextRequest,
          },
        });
      }
    },
    [locale, recordSuccess],
  );

  React.useEffect(
    () =>
      registerRestore({
        kind: "color-palette-generator",
        hasContent: () => Boolean(result || request.seed || request.steps),
        restore: (snapshot: ToolHistorySnapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "color-palette-generator" ||
            !isPaletteRequest(snapshot.state)
          )
            return;
          setRequest(snapshot.state);
          execute(snapshot.state, false);
        },
      }),
    [execute, registerRestore, request, result],
  );

  function update<K extends keyof ColorPaletteRequest>(
    field: K,
    value: ColorPaletteRequest[K],
  ) {
    setRequest((current) => ({ ...current, [field]: value }));
    setResult(null);
    setError(null);
  }

  function loadSample() {
    setRequest(sampleRequest);
    setResult(null);
    setError(null);
  }

  function clear() {
    setRequest({ seed: "", scheme: "monochromatic", steps: "" });
    setResult(null);
    setError(null);
  }

  async function copyValue(value: string) {
    await copyText(value, locale);
  }

  function download(value: string, filename: string) {
    downloadText(value, filename);
    toast.success(copy.downloaded);
  }

  const onShortcut = (event: React.KeyboardEvent) => {
    if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
      event.preventDefault();
      execute(request, true);
    }
  };

  return (
    <div
      className="flex min-h-[calc(100svh-6rem)] flex-col border-b"
      onKeyDown={onShortcut}
    >
      <div className="bg-muted/20 flex flex-wrap gap-2 border-b p-3">
        <Button type="button" size="sm" onClick={() => execute(request, true)}>
          <Play />
          {copy.generate}
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={loadSample}>
          <FlaskConical />
          {copy.sample}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={clear}>
          <Eraser />
          {copy.clear}
        </Button>
      </div>

      <div className="grid flex-1 lg:grid-cols-[20rem_minmax(0,1fr)] lg:divide-x">
        <section className="flex min-h-72 flex-col gap-4 p-3">
          <h2 className="text-xs font-semibold">{copy.input}</h2>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium">{copy.seed}</span>
            <Input
              aria-label={copy.seed}
              className="font-mono"
              value={request.seed}
              onChange={(event) => update("seed", event.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium">{copy.scheme}</span>
            <Select
              value={request.scheme}
              onValueChange={(value) =>
                update("scheme", value as PaletteScheme)
              }
            >
              <SelectTrigger aria-label={copy.scheme} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {schemes.map((scheme) => (
                  <SelectItem key={scheme} value={scheme}>
                    {copy.schemes[scheme]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium">{copy.steps}</span>
            <Input
              aria-label={copy.steps}
              inputMode="numeric"
              min={3}
              max={12}
              step={1}
              value={request.steps}
              onChange={(event) => update("steps", event.target.value)}
            />
          </label>
          <p className="text-muted-foreground text-xs">{copy.gamutNotice}</p>
          {error ? (
            <ToolErrorAlert as="div" variant="block">
              {error}
            </ToolErrorAlert>
          ) : null}
        </section>

        <section
          className="flex min-h-96 min-w-0 flex-col gap-5 p-3"
          aria-live="polite"
        >
          <h2 className="text-xs font-semibold">{copy.result}</h2>
          {result ? (
            <>
              {result.gamutMappedCount > 0 ? (
                <p
                  className="rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-200"
                  data-testid="gamut-summary"
                >
                  {copy.mappedSummary(result.gamutMappedCount)}
                </p>
              ) : null}
              <div className="grid gap-5" data-testid="palette-groups">
                {result.groups.map((group) => (
                  <section key={group.role} className="grid gap-2">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="text-sm font-medium">
                        {copy.roles[group.role]}
                      </h3>
                      <span className="text-muted-foreground font-mono text-xs">
                        h {group.hue}°
                      </span>
                    </div>
                    <div className="grid grid-cols-[repeat(auto-fit,minmax(7rem,1fr))] gap-2">
                      {group.swatches.map((swatch) => (
                        <button
                          key={swatch.step}
                          type="button"
                          aria-label={copy.copySwatch(swatch.hex)}
                          className="focus-visible:ring-ring min-w-0 overflow-hidden rounded-md border text-left focus-visible:ring-2 focus-visible:outline-none"
                          onClick={() => void copyValue(swatch.hex)}
                        >
                          <span
                            className="block h-20 border-b"
                            style={{ backgroundColor: swatch.hex }}
                          />
                          <span className="grid gap-1 p-2">
                            <span className="font-mono text-xs font-medium">
                              {swatch.hex}
                            </span>
                            <span className="text-muted-foreground font-mono text-[0.6875rem]">
                              {swatch.oklch.l} {swatch.oklch.c} {swatch.oklch.h}
                            </span>
                            {swatch.gamutMapped ? (
                              <span className="text-[0.6875rem] text-amber-700 dark:text-amber-300">
                                {copy.mapped}
                              </span>
                            ) : null}
                          </span>
                        </button>
                      ))}
                    </div>
                  </section>
                ))}
              </div>
              <div className="grid gap-3 xl:grid-cols-2">
                <label className="flex min-w-0 flex-col gap-1">
                  <span className="text-xs font-medium">CSS</span>
                  <Textarea
                    aria-label="CSS palette"
                    className="min-h-56 font-mono text-xs"
                    readOnly
                    value={result.css}
                  />
                </label>
                <label className="flex min-w-0 flex-col gap-1">
                  <span className="text-xs font-medium">JSON</span>
                  <Textarea
                    aria-label="JSON palette"
                    className="min-h-56 font-mono text-xs"
                    readOnly
                    value={result.json}
                  />
                </label>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void copyValue(result.css)}
                >
                  <Clipboard />
                  {copy.copyCss}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void copyValue(result.json)}
                >
                  <Clipboard />
                  {copy.copyJson}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => download(result.css, "color-palette.css")}
                >
                  <Download />
                  {copy.downloadCss}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => download(result.json, "color-palette.json")}
                >
                  <Download />
                  {copy.downloadJson}
                </Button>
              </div>
            </>
          ) : (
            <p className="text-muted-foreground text-sm">{copy.empty}</p>
          )}
        </section>
      </div>
    </div>
  );
}
