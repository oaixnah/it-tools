"use client";

import { Clipboard, Download, Eraser, Play, ShieldCheck } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { useToolExecutionHistory } from "@/components/layout/tool-history-provider";
import { useToolTextOutput } from "@/components/layout/tool-workspace-provider";
import { Button } from "@/components/ui/button";
import { WorkspaceInput } from "@/features/tools/workspace-fields";
import type { Locale } from "@/lib/i18n/config";
import {
  convertCidrToIpRange,
  convertIpRangeToCidrs,
  maximumIpAddressInputBytes,
  maximumIpCidrInputBytes,
} from "@/lib/tools/ip-address/transform";
import type { IpRangeConversion } from "@/lib/tools/ip-address/types";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { copyText, downloadText } from "../text/text-tool-shared";

type ConversionMode = "range-to-cidrs" | "cidr-to-range";

interface ConverterState {
  mode: ConversionMode;
  first: string;
  last: string;
  cidr: string;
}

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    rangeMode: zh ? "地址范围 → CIDR" : "Address range → CIDRs",
    cidrMode: zh ? "CIDR → 地址范围" : "CIDR → address range",
    modeLabel: zh ? "转换模式" : "Conversion mode",
    convert: zh ? "转换" : "Convert",
    ipv4Sample: zh ? "IPv4 示例" : "IPv4 sample",
    ipv6Sample: zh ? "IPv6 示例" : "IPv6 sample",
    clear: zh ? "清空" : "Clear",
    first: zh ? "起始地址" : "First address",
    last: zh ? "结束地址" : "Last address",
    cidr: zh ? "CIDR 网段" : "CIDR network",
    firstPlaceholder: zh ? "例如 192.0.2.5" : "For example, 192.0.2.5",
    lastPlaceholder: zh ? "例如 192.0.2.14" : "For example, 192.0.2.14",
    cidrPlaceholder: zh ? "例如 192.0.2.129/24" : "For example, 192.0.2.129/24",
    notice: zh
      ? "所有地址都只在当前浏览器中使用 BigInt 计算。范围端点必须采用相同 IP 版本并按升序排列。"
      : "All addresses are calculated with BigInt only in this browser. Range endpoints must use the same IP version and be in ascending order.",
    results: zh ? "转换结果" : "Conversion result",
    emptyRange: zh
      ? "输入同版本、升序的 IPv4 或 IPv6 起止地址，以生成最小 CIDR 集。"
      : "Enter ascending IPv4 or IPv6 endpoints of the same version to generate the minimal CIDR set.",
    emptyCidr: zh
      ? "输入一个 IPv4 或 IPv6 CIDR，以计算其规范网段和精确地址范围。"
      : "Enter one IPv4 or IPv6 CIDR to calculate its canonical network and exact address range.",
    version: zh ? "版本" : "Version",
    canonicalCidr: zh ? "规范 CIDR" : "Canonical CIDR",
    normalizedFirst: zh ? "规范起始地址" : "Canonical first address",
    normalizedLast: zh ? "规范结束地址" : "Canonical last address",
    addressCount: zh ? "地址总数" : "Address count",
    cidrCount: zh ? "CIDR 块数量" : "CIDR count",
    cidrList: zh ? "最小 CIDR 集" : "Minimal CIDR set",
    copyValue: zh ? "复制值" : "Copy value",
    copyReport: zh ? "复制完整报告" : "Copy full report",
    downloadReport: zh ? "下载完整报告" : "Download full report",
    downloaded: zh ? "已开始下载" : "Download started",
    copyFailed: zh ? "复制失败" : "Copy failed",
    emptyInput: zh
      ? "请填写当前模式的全部输入。"
      : "Complete every input in the current mode.",
    tooLarge: zh
      ? `地址不能超过 ${maximumIpAddressInputBytes} 字节，CIDR 不能超过 ${maximumIpCidrInputBytes} 字节。`
      : `Addresses are limited to ${maximumIpAddressInputBytes} bytes and CIDR input to ${maximumIpCidrInputBytes} bytes.`,
    mixed: zh
      ? "起止地址必须使用相同的 IP 版本。"
      : "The first and last addresses must use the same IP version.",
    reversed: zh
      ? "起始地址不能大于结束地址。"
      : "The first address must not be greater than the last address.",
    invalid: zh
      ? "输入无效；请使用严格 IPv4、IPv6 或 CIDR，不要包含主机名、URL、zone ID 或内部空格。"
      : "Invalid input; use strict IPv4, IPv6, or CIDR without hostnames, URLs, zone IDs, or internal whitespace.",
  };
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
  const copy = copyFor(locale);
  if (code === "EMPTY_INPUT") return copy.emptyInput;
  if (code === "LIMIT_EXCEEDED") return copy.tooLarge;
  if (message.includes("same IP version")) return copy.mixed;
  if (message.includes("must not be greater")) return copy.reversed;
  return copy.invalid;
}

export function IpRangeConverter({ locale }: { locale: Locale }) {
  const copy = copyFor(locale);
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
    try {
      await copyText(value, locale);
    } catch {
      toast.error(copy.copyFailed);
    }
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
            <p role="alert" className="text-sm text-red-600 dark:text-red-400">
              {error}
            </p>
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
