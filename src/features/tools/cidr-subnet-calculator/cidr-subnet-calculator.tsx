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
  calculateCidrSubnet,
  maximumIpCidrInputBytes,
} from "@/lib/tools/ip-address/transform";
import type { CidrSubnetCalculation } from "@/lib/tools/ip-address/types";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { copyText, downloadText } from "../text/text-tool-shared";

interface CalculatorState {
  cidr: string;
}

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    calculate: zh ? "计算" : "Calculate",
    ipv4Sample: zh ? "IPv4 示例" : "IPv4 sample",
    ipv6Sample: zh ? "IPv6 示例" : "IPv6 sample",
    clear: zh ? "清空" : "Clear",
    cidr: zh ? "CIDR 网段" : "CIDR network",
    placeholder: zh ? "例如 192.0.2.129/24" : "For example, 192.0.2.129/24",
    notice: zh
      ? "CIDR 仅在当前浏览器中计算。IPv4 /31 的两个地址与 /32 的单个地址均按可用主机处理；IPv6 不使用广播或 IPv4 式可用主机语义。"
      : "CIDR is calculated only in this browser. Both addresses in IPv4 /31 and the single /32 address are treated as usable; IPv6 has no broadcast or IPv4-style usable-host semantics.",
    results: zh ? "子网结果" : "Subnet results",
    empty: zh
      ? "输入一个带前缀长度的 IPv4 或 IPv6 CIDR 网段并运行计算。"
      : "Enter one IPv4 or IPv6 CIDR with a prefix length, then calculate.",
    canonicalCidr: zh ? "规范 CIDR" : "Canonical CIDR",
    version: zh ? "版本" : "Version",
    prefixLength: zh ? "前缀长度" : "Prefix length",
    subnetMask: zh ? "子网掩码" : "Subnet mask",
    wildcardMask: zh ? "通配符掩码" : "Wildcard mask",
    networkFirst: zh ? "网络首地址" : "Network first",
    networkLast: zh ? "网络尾地址" : "Network last",
    addressCount: zh ? "地址总数" : "Address count",
    usableHostFirst: zh ? "可用主机首地址" : "Usable host first",
    usableHostLast: zh ? "可用主机尾地址" : "Usable host last",
    usableHostCount: zh ? "可用主机数" : "Usable host count",
    copyValue: zh ? "复制值" : "Copy value",
    copyReport: zh ? "复制完整报告" : "Copy full report",
    downloadReport: zh ? "下载完整报告" : "Download full report",
    downloaded: zh ? "已开始下载" : "Download started",
    copyFailed: zh ? "复制失败" : "Copy failed",
    emptyInput: zh
      ? "请输入带前缀长度的 IPv4 或 IPv6 CIDR。"
      : "Enter an IPv4 or IPv6 CIDR with a prefix length.",
    tooLarge: zh
      ? `CIDR 输入不能超过 ${maximumIpCidrInputBytes} 字节。`
      : `CIDR input is limited to ${maximumIpCidrInputBytes} bytes.`,
    invalid: zh
      ? "CIDR 无效；请使用规范地址和十进制前缀，且不要包含空格、zone ID、URL 或主机名。"
      : "Invalid CIDR; use a canonical address and decimal prefix without whitespace, zone IDs, URLs, or hostnames.",
  };
}

function isCalculatorState(value: unknown): value is CalculatorState {
  return (
    Boolean(value) &&
    typeof value === "object" &&
    typeof (value as Partial<CalculatorState>).cidr === "string"
  );
}

function localizedError(code: string, locale: Locale) {
  const copy = copyFor(locale);
  if (code === "EMPTY_INPUT") return copy.emptyInput;
  if (code === "LIMIT_EXCEEDED") return copy.tooLarge;
  return copy.invalid;
}

export function CidrSubnetCalculator({ locale }: { locale: Locale }) {
  const copy = copyFor(locale);
  const [cidr, setCidr] = React.useState("");
  const [calculation, setCalculation] =
    React.useState<CidrSubnetCalculation | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  useToolTextOutput(calculation?.report ?? "");

  const execute = React.useCallback(
    (value: string) => calculateCidrSubnet(value),
    [],
  );

  React.useEffect(
    () =>
      registerRestore({
        kind: "cidr-subnet-calculator",
        hasContent: () => Boolean(cidr || calculation),
        restore: (snapshot: ToolHistorySnapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "cidr-subnet-calculator" ||
            !isCalculatorState(snapshot.state)
          )
            return;
          const result = execute(snapshot.state.cidr);
          setCidr(snapshot.state.cidr);
          setCalculation(result.ok ? result.value : null);
          setError(
            result.ok ? null : localizedError(result.error.code, locale),
          );
        },
      }),
    [calculation, cidr, execute, locale, registerRestore],
  );

  function updateCidr(value: string) {
    setCidr(value);
    setCalculation(null);
    setError(null);
  }

  function run() {
    const startedAt = Date.now();
    const result = execute(cidr);
    if (!result.ok) {
      setCalculation(null);
      setError(localizedError(result.error.code, locale));
      return;
    }
    setCalculation(result.value);
    setError(null);
    void recordSuccess({
      action: "subnet-calculate",
      startedAt,
      input: { cidr },
      output: {
        version: result.value.version,
        canonicalCidr: result.value.canonicalCidr,
        addressCount: result.value.addressCount,
      },
      detail: `${result.value.canonicalCidr} · IPv${result.value.version}`,
      snapshot: {
        version: 1,
        kind: "cidr-subnet-calculator",
        state: { cidr },
      },
    });
  }

  function clear() {
    setCidr("");
    setCalculation(null);
    setError(null);
  }

  async function copyValue(value: string) {
    try {
      await copyText(value, locale);
    } catch {
      toast.error(copy.copyFailed);
    }
  }

  const rows: [string, string][] = calculation
    ? [
        [copy.canonicalCidr, calculation.canonicalCidr],
        [copy.version, `IPv${calculation.version}`],
        [copy.prefixLength, `/${calculation.prefixLength}`],
        ...(calculation.subnetMask
          ? ([[copy.subnetMask, calculation.subnetMask]] as [string, string][])
          : []),
        ...(calculation.wildcardMask
          ? ([[copy.wildcardMask, calculation.wildcardMask]] as [
              string,
              string,
            ][])
          : []),
        [copy.networkFirst, calculation.networkFirst],
        [copy.networkLast, calculation.networkLast],
        [copy.addressCount, calculation.addressCount],
        ...(calculation.usableHostFirst
          ? ([
              [copy.usableHostFirst, calculation.usableHostFirst],
              [copy.usableHostLast, calculation.usableHostLast!],
              [copy.usableHostCount, calculation.usableHostCount!],
            ] as [string, string][])
          : []),
      ]
    : [];

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-muted/20 flex flex-wrap gap-2 border-b p-3">
        <Button type="button" size="sm" disabled={!cidr.trim()} onClick={run}>
          <Play />
          {copy.calculate}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => updateCidr("192.0.2.129/24")}
        >
          {copy.ipv4Sample}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => updateCidr("2001:db8::abcd/64")}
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
          <label className="flex flex-col gap-2">
            <span className="text-xs font-semibold">{copy.cidr}</span>
            <WorkspaceInput
              aria-label={copy.cidr}
              value={cidr}
              onChange={(event) => updateCidr(event.target.value)}
              placeholder={copy.placeholder}
              spellCheck={false}
              autoCapitalize="none"
              autoCorrect="off"
              className="font-mono"
              onKeyDown={(event) => {
                if (event.key === "Enter" && cidr.trim()) run();
              }}
            />
          </label>
          {error ? (
            <p role="alert" className="text-sm text-red-600 dark:text-red-400">
              {error}
            </p>
          ) : null}
        </section>

        <section className="flex min-h-96 min-w-0 flex-col gap-3 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-semibold">{copy.results}</h2>
            {calculation ? (
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => copyValue(calculation.report)}
                >
                  <Clipboard />
                  {copy.copyReport}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    downloadText(
                      calculation.report,
                      "cidr-subnet-calculation.txt",
                    );
                    toast.success(copy.downloaded);
                  }}
                >
                  <Download />
                  {copy.downloadReport}
                </Button>
              </div>
            ) : null}
          </div>

          {calculation ? (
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
          ) : (
            <p className="text-muted-foreground text-sm">{copy.empty}</p>
          )}
        </section>
      </div>
    </div>
  );
}
