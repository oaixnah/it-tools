"use client";

import { Clipboard, Download, Eraser, Play, ShieldCheck } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { useToolExecutionHistory } from "@/components/layout/tool-history-provider";
import { useToolTextOutput } from "@/components/layout/tool-workspace-provider";
import { Button } from "@/components/ui/button";
import { WorkspaceInput } from "@/features/tools/workspace-fields";
import type { Locale } from "@/lib/i18n/config";
import { formatLocalizedCopy } from "@/lib/i18n/copy";
import {
  ipRangeConverterCopyFor,
  ipRangeConverterErrorCopyFor,
} from "@/lib/i18n/tool-copy/ip-range-converter";
import {
  convertCidrToIpRange,
  convertIpRangeToCidrs,
  maximumIpAddressInputBytes,
  maximumIpCidrInputBytes,
} from "@/lib/tools/ip-address/transform";
import type { IpRangeConversion } from "@/lib/tools/ip-address/types";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { copyText, downloadText } from "../text/text-tool-shared";
import { ToolErrorAlert } from "../tool-feedback-shared";

type ConversionMode = "range-to-cidrs" | "cidr-to-range";

interface ConverterState {
  mode: ConversionMode;
  first: string;
  last: string;
  cidr: string;
}

function isConverterState(value: unknown): value is ConverterState {
  if (!value || typeof value !== "object") return false;
  const state = value as Partial<ConverterState>;
  return (
    (state.mode === "range-to-cidrs" || state.mode === "cidr-to-range") &&
    typeof state.first === "string" &&
    typeof state.last === "string" &&
    typeof state.cidr === "string"
  );
}

function localizedError(code: string, message: string, locale: Locale): string {
  const errors = ipRangeConverterErrorCopyFor(locale);
  if (code === "EMPTY_INPUT") return errors.emptyInput;
  if (code === "LIMIT_EXCEEDED")
    return formatLocalizedCopy(errors.tooLarge, {
      maximumAddress: maximumIpAddressInputBytes,
      maximumCidr: maximumIpCidrInputBytes,
    });
  if (message.includes("same IP version")) return errors.mixed;
  if (message.includes("must not be greater")) return errors.reversed;
  return errors.invalid;
}

export function IpRangeConverter({ locale }: { locale: Locale }) {
  const copy = ipRangeConverterCopyFor(locale);
  const [mode, setMode] = React.useState<ConversionMode>("range-to-cidrs");
  const [first, setFirst] = React.useState("");
  const [last, setLast] = React.useState("");
  const [cidr, setCidr] = React.useState("");
  const [result, setResult] = React.useState<IpRangeConversion | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  useToolTextOutput(result?.report ?? "");

  const execute = React.useCallback(
    (state: ConverterState) =>
      state.mode === "range-to-cidrs"
        ? convertIpRangeToCidrs(state.first, state.last)
        : convertCidrToIpRange(state.cidr),
    [],
  );

  React.useEffect(
    () =>
      registerRestore({
        kind: "ip-range-converter",
        hasContent: () => Boolean(first || last || cidr || result),
        restore: (snapshot: ToolHistorySnapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "ip-range-converter" ||
            !isConverterState(snapshot.state)
          )
            return;
          const restored = execute(snapshot.state);
          setMode(snapshot.state.mode);
          setFirst(snapshot.state.first);
          setLast(snapshot.state.last);
          setCidr(snapshot.state.cidr);
          setResult(restored.ok ? restored.value : null);
          setError(
            restored.ok
              ? null
              : localizedError(
                  restored.error.code,
                  restored.error.message,
                  locale,
                ),
          );
        },
      }),
    [cidr, execute, first, last, locale, registerRestore, result],
  );

  function invalidate() {
    setResult(null);
    setError(null);
  }

  function changeMode(next: ConversionMode) {
    setMode(next);
    invalidate();
  }

  function currentState(): ConverterState {
    return { mode, first, last, cidr };
  }

  function run() {
    const startedAt = Date.now();
    const state = currentState();
    const next = execute(state);
    if (!next.ok) {
      setResult(null);
      setError(localizedError(next.error.code, next.error.message, locale));
      return;
    }
    setResult(next.value);
    setError(null);
    void recordSuccess({
      action: mode === "range-to-cidrs" ? "range-to-cidrs" : "cidr-to-ip-range",
      startedAt,
      input: mode === "range-to-cidrs" ? { first, last } : { cidr },
      output:
        next.value.mode === "range-to-cidrs"
          ? {
              version: next.value.version,
              cidrCount: next.value.cidrCount,
              addressCount: next.value.addressCount,
            }
          : {
              version: next.value.version,
              canonicalCidr: next.value.canonicalCidr,
              addressCount: next.value.addressCount,
            },
      detail:
        next.value.mode === "range-to-cidrs"
          ? `${next.value.first} – ${next.value.last} · ${next.value.cidrCount} CIDRs`
          : `${next.value.canonicalCidr} · IPv${next.value.version}`,
      snapshot: {
        version: 1,
        kind: "ip-range-converter",
        state,
      },
    });
  }

  function applySample(version: 4 | 6) {
    if (mode === "range-to-cidrs") {
      if (version === 4) {
        setFirst("192.0.2.5");
        setLast("192.0.2.14");
      } else {
        setFirst("2001:db8::3");
        setLast("2001:db8::12");
      }
    } else {
      setCidr(version === 4 ? "192.0.2.129/24" : "2001:db8::abcd/64");
    }
    invalidate();
  }

  function clear() {
    if (mode === "range-to-cidrs") {
      setFirst("");
      setLast("");
    } else {
      setCidr("");
    }
    invalidate();
  }

  async function copyValue(value: string) {
    await copyText(value, locale);
  }

  const canRun =
    mode === "range-to-cidrs"
      ? Boolean(first.trim() && last.trim())
      : Boolean(cidr.trim());
  const rows: [string, string][] = result
    ? [
        ...(result.mode === "cidr-to-range"
          ? ([[copy.canonicalCidr, result.canonicalCidr]] as [string, string][])
          : []),
        [copy.version, `IPv${result.version}`],
        [copy.normalizedFirst, result.first],
        [copy.normalizedLast, result.last],
        [copy.addressCount, result.addressCount],
        ...(result.mode === "range-to-cidrs"
          ? ([[copy.cidrCount, String(result.cidrCount)]] as [string, string][])
          : []),
      ]
    : [];

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-muted/20 flex flex-wrap items-center gap-2 border-b p-3">
        <div
          className="flex flex-wrap gap-1 rounded-md border p-1"
          aria-label={copy.modeLabel}
        >
          <Button
            type="button"
            size="sm"
            variant={mode === "range-to-cidrs" ? "secondary" : "ghost"}
            aria-pressed={mode === "range-to-cidrs"}
            onClick={() => changeMode("range-to-cidrs")}
          >
            {copy.rangeMode}
          </Button>
          <Button
            type="button"
            size="sm"
            variant={mode === "cidr-to-range" ? "secondary" : "ghost"}
            aria-pressed={mode === "cidr-to-range"}
            onClick={() => changeMode("cidr-to-range")}
          >
            {copy.cidrMode}
          </Button>
        </div>
        <Button type="button" size="sm" disabled={!canRun} onClick={run}>
          <Play />
          {copy.convert}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => applySample(4)}
        >
          {copy.ipv4Sample}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => applySample(6)}
        >
          {copy.ipv6Sample}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={clear}>
          <Eraser />
          {copy.clear}
        </Button>
      </div>

      <p className="flex items-start gap-2 border-b px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" />
        {copy.notice}
      </p>

      <div className="grid flex-1 lg:grid-cols-2 lg:divide-x">
        <section className="flex min-h-64 flex-col gap-3 p-3">
          {mode === "range-to-cidrs" ? (
            <>
              <label className="flex flex-col gap-2">
                <span className="text-xs font-semibold">{copy.first}</span>
                <WorkspaceInput
                  aria-label={copy.first}
                  value={first}
                  onChange={(event) => {
                    setFirst(event.target.value);
                    invalidate();
                  }}
                  placeholder={copy.firstPlaceholder}
                  spellCheck={false}
                  autoCapitalize="none"
                  autoCorrect="off"
                  className="font-mono"
                />
              </label>
              <label className="flex flex-col gap-2">
                <span className="text-xs font-semibold">{copy.last}</span>
                <WorkspaceInput
                  aria-label={copy.last}
                  value={last}
                  onChange={(event) => {
                    setLast(event.target.value);
                    invalidate();
                  }}
                  placeholder={copy.lastPlaceholder}
                  spellCheck={false}
                  autoCapitalize="none"
                  autoCorrect="off"
                  className="font-mono"
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && canRun) run();
                  }}
                />
              </label>
            </>
          ) : (
            <label className="flex flex-col gap-2">
              <span className="text-xs font-semibold">{copy.cidr}</span>
              <WorkspaceInput
                aria-label={copy.cidr}
                value={cidr}
                onChange={(event) => {
                  setCidr(event.target.value);
                  invalidate();
                }}
                placeholder={copy.cidrPlaceholder}
                spellCheck={false}
                autoCapitalize="none"
                autoCorrect="off"
                className="font-mono"
                onKeyDown={(event) => {
                  if (event.key === "Enter" && canRun) run();
                }}
              />
            </label>
          )}
          {error ? (
            <ToolErrorAlert variant="plain">{error}</ToolErrorAlert>
          ) : null}
        </section>

        <section className="flex min-h-96 min-w-0 flex-col gap-3 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-semibold">{copy.results}</h2>
            {result ? (
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => copyValue(result.report)}
                >
                  <Clipboard />
                  {copy.copyReport}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    downloadText(result.report, "ip-range-conversion.txt");
                    toast.success(copy.downloaded);
                  }}
                >
                  <Download />
                  {copy.downloadReport}
                </Button>
              </div>
            ) : null}
          </div>

          {result ? (
            <>
              <dl className="divide-y rounded-md border">
                {rows.map(([label, value]) => (
                  <div
                    key={label}
                    className="grid min-w-0 gap-1 p-3 sm:grid-cols-[10rem_minmax(0,1fr)] sm:items-center"
                  >
                    <dt className="text-muted-foreground text-xs">{label}</dt>
                    <dd className="flex min-w-0 items-center justify-between gap-2">
                      <span className="min-w-0 font-mono text-sm break-all">
                        {value}
                      </span>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="size-7"
                        aria-label={`${copy.copyValue}: ${label}`}
                        onClick={() => copyValue(value)}
                      >
                        <Clipboard />
                      </Button>
                    </dd>
                  </div>
                ))}
              </dl>
              {result.mode === "range-to-cidrs" ? (
                <div className="min-w-0 rounded-md border">
                  <div className="flex items-center justify-between gap-2 border-b p-3">
                    <h3 className="text-xs font-semibold">{copy.cidrList}</h3>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="size-7"
                      aria-label={`${copy.copyValue}: ${copy.cidrList}`}
                      onClick={() => copyValue(result.cidrs.join("\n"))}
                    >
                      <Clipboard />
                    </Button>
                  </div>
                  <ol className="max-h-80 overflow-auto p-3 font-mono text-sm">
                    {result.cidrs.map((block) => (
                      <li key={block} className="break-all">
                        {block}
                      </li>
                    ))}
                  </ol>
                </div>
              ) : null}
            </>
          ) : (
            <p className="text-muted-foreground text-sm">
              {mode === "range-to-cidrs" ? copy.emptyRange : copy.emptyCidr}
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
