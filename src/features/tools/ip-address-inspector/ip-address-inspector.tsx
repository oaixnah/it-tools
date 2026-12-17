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
  ipAddressInspectorCategoriesFor,
  ipAddressInspectorCopyFor,
} from "@/lib/i18n/tool-copy/ip-address-inspector";
import {
  inspectIpAddress,
  maximumIpAddressInputBytes,
} from "@/lib/tools/ip-address/transform";
import type { IpAddressInspection } from "@/lib/tools/ip-address/types";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { copyText, downloadText } from "../text/text-tool-shared";
import { ToolErrorAlert } from "../tool-feedback-shared";

interface InspectorState {
  address: string;
}

function isInspectorState(value: unknown): value is InspectorState {
  return (
    Boolean(value) &&
    typeof value === "object" &&
    typeof (value as Partial<InspectorState>).address === "string"
  );
}

function localizedError(code: string, locale: Locale) {
  const copy = ipAddressInspectorCopyFor(locale);
  if (code === "EMPTY_INPUT") return copy.emptyInput;
  if (code === "LIMIT_EXCEEDED") {
    return formatLocalizedCopy(copy.tooLarge, {
      maxBytes: maximumIpAddressInputBytes,
    });
  }
  return copy.invalid;
}

export function IpAddressInspector({ locale }: { locale: Locale }) {
  const copy = ipAddressInspectorCopyFor(locale);
  const categoryCopy = ipAddressInspectorCategoriesFor(locale);
  const [address, setAddress] = React.useState("");
  const [inspection, setInspection] =
    React.useState<IpAddressInspection | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  useToolTextOutput(inspection?.report ?? "");

  const execute = React.useCallback(
    (value: string) => inspectIpAddress(value),
    [],
  );

  React.useEffect(
    () =>
      registerRestore({
        kind: "ip-address-inspector",
        hasContent: () => Boolean(address || inspection),
        restore: (snapshot: ToolHistorySnapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "ip-address-inspector" ||
            !isInspectorState(snapshot.state)
          )
            return;
          const result = execute(snapshot.state.address);
          setAddress(snapshot.state.address);
          setInspection(result.ok ? result.value : null);
          setError(
            result.ok ? null : localizedError(result.error.code, locale),
          );
        },
      }),
    [address, execute, inspection, locale, registerRestore],
  );

  function updateAddress(value: string) {
    setAddress(value);
    setInspection(null);
    setError(null);
  }

  function run() {
    const startedAt = Date.now();
    const result = execute(address);
    if (!result.ok) {
      setInspection(null);
      setError(localizedError(result.error.code, locale));
      return;
    }
    setInspection(result.value);
    setError(null);
    void recordSuccess({
      action: "address-inspect",
      startedAt,
      input: { address },
      output: {
        version: result.value.version,
        canonical: result.value.canonical,
        category: result.value.category.code,
      },
      detail: `${result.value.canonical} · IPv${result.value.version}`,
      snapshot: {
        version: 1,
        kind: "ip-address-inspector",
        state: { address },
      },
    });
  }

  function clear() {
    setAddress("");
    setInspection(null);
    setError(null);
  }

  async function copyValue(value: string) {
    await copyText(value, locale);
  }

  const rows = inspection
    ? [
        [copy.canonical, inspection.canonical],
        [copy.expanded, inspection.expanded],
        [copy.version, `IPv${inspection.version}`],
        [copy.category, categoryCopy[inspection.category.code]],
        [copy.integer, inspection.integer],
        [copy.hexadecimal, inspection.hexadecimal],
        [copy.reverseDns, inspection.reverseDns],
      ]
    : [];

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-muted/20 flex flex-wrap gap-2 border-b p-3">
        <Button
          type="button"
          size="sm"
          disabled={!address.trim()}
          onClick={run}
        >
          <Play />
          {copy.inspect}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => updateAddress("192.0.2.128")}
        >
          {copy.ipv4Sample}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => updateAddress("2001:db8::8a2e:370:7334")}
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
            <span className="text-xs font-semibold">{copy.address}</span>
            <WorkspaceInput
              aria-label={copy.address}
              value={address}
              onChange={(event) => updateAddress(event.target.value)}
              placeholder={copy.placeholder}
              spellCheck={false}
              autoCapitalize="none"
              autoCorrect="off"
              className="font-mono"
              onKeyDown={(event) => {
                if (event.key === "Enter" && address.trim()) run();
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
            {inspection ? (
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => copyValue(inspection.report)}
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
                      inspection.report,
                      "ip-address-inspection.txt",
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

          {inspection ? (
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
