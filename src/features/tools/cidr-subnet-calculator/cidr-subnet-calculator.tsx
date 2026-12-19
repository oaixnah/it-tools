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
  cidrSubnetCalculatorCopyFor,
  cidrSubnetCalculatorErrorCopyFor,
} from "@/lib/i18n/tool-copy/cidr-subnet-calculator";
import {
  calculateCidrSubnet,
  maximumIpCidrInputBytes,
} from "@/lib/tools/ip-address/transform";
import type { CidrSubnetCalculation } from "@/lib/tools/ip-address/types";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { copyText, downloadText } from "../text/text-tool-shared";
import { ToolErrorAlert } from "../tool-feedback-shared";

interface CalculatorState {
  cidr: string;
}

function isCalculatorState(value: unknown): value is CalculatorState {
  return (
    Boolean(value) &&
    typeof value === "object" &&
    typeof (value as Partial<CalculatorState>).cidr === "string"
  );
}

function localizedError(code: string, locale: Locale) {
  const errors = cidrSubnetCalculatorErrorCopyFor(locale);
  if (code === "EMPTY_INPUT") return errors.emptyInput;
  if (code === "LIMIT_EXCEEDED")
    return formatLocalizedCopy(errors.tooLarge, {
      maximum: maximumIpCidrInputBytes,
    });
  return errors.invalid;
}

export function CidrSubnetCalculator({ locale }: { locale: Locale }) {
  const copy = cidrSubnetCalculatorCopyFor(locale);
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
    await copyText(value, locale);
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
            <ToolErrorAlert variant="plain">{error}</ToolErrorAlert>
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
