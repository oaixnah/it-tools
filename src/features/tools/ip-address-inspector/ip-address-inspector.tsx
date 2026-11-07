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
  inspectIpAddress,
  maximumIpAddressInputBytes,
} from "@/lib/tools/ip-address/transform";
import type {
  IpAddressCategoryCode,
  IpAddressInspection,
} from "@/lib/tools/ip-address/types";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { copyText, downloadText } from "../text/text-tool-shared";

interface InspectorState {
  address: string;
}

const categoryCopy: Record<IpAddressCategoryCode, { zh: string; en: string }> =
  {
    unspecified: { zh: "未指定", en: "Unspecified" },
    "current-network": { zh: "当前网络", en: "Current network" },
    private: { zh: "私有地址", en: "Private-use" },
    "shared-address-space": { zh: "共享地址空间", en: "Shared address space" },
    loopback: { zh: "回环地址", en: "Loopback" },
    "link-local": { zh: "链路本地", en: "Link-local" },
    "protocol-assignment": { zh: "协议分配", en: "Protocol assignment" },
    documentation: { zh: "文档示例", en: "Documentation" },
    benchmarking: { zh: "基准测试", en: "Benchmarking" },
    multicast: { zh: "组播", en: "Multicast" },
    reserved: { zh: "保留地址", en: "Reserved" },
    "limited-broadcast": { zh: "受限广播", en: "Limited broadcast" },
    "ipv4-mapped": { zh: "IPv4 映射 IPv6", en: "IPv4-mapped IPv6" },
    "discard-only": { zh: "仅丢弃前缀", en: "Discard-only" },
    "unique-local": { zh: "唯一本地", en: "Unique-local" },
    "unclassified-unicast": { zh: "未分类单播", en: "Unclassified unicast" },
  };

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    inspect: zh ? "检查" : "Inspect",
    ipv4Sample: zh ? "IPv4 示例" : "IPv4 sample",
    ipv6Sample: zh ? "IPv6 示例" : "IPv6 sample",
    clear: zh ? "清空" : "Clear",
    address: zh ? "IP 地址" : "IP address",
    placeholder: zh ? "例如 2001:db8::1" : "For example, 2001:db8::1",
    notice: zh
      ? "地址仅在当前浏览器中解析。类别来自随代码维护的静态标准范围，不表示实时分配、公网可达性、位置或信誉。"
      : "The address is parsed only in this browser. Categories use static standards ranges shipped with the code and do not indicate current allocation, public reachability, location, or reputation.",
    results: zh ? "检查结果" : "Inspection results",
    empty: zh
      ? "输入单个 IPv4 或 IPv6 地址并运行检查。"
      : "Enter one IPv4 or IPv6 address, then run the inspection.",
    canonical: zh ? "规范形式" : "Canonical form",
    expanded: zh ? "展开形式" : "Expanded form",
    version: zh ? "版本" : "Version",
    category: zh ? "地址类别" : "Address category",
    integer: zh ? "无符号整数" : "Unsigned integer",
    hexadecimal: zh ? "十六进制" : "Hexadecimal",
    reverseDns: zh ? "反向 DNS 名称" : "Reverse DNS name",
    copyValue: zh ? "复制值" : "Copy value",
    copyReport: zh ? "复制完整报告" : "Copy full report",
    downloadReport: zh ? "下载完整报告" : "Download full report",
    downloaded: zh ? "已开始下载" : "Download started",
    copyFailed: zh ? "复制失败" : "Copy failed",
    emptyInput: zh
      ? "请输入 IPv4 或 IPv6 地址。"
      : "Enter an IPv4 or IPv6 address.",
    tooLarge: zh
      ? `IP 地址输入不能超过 ${maximumIpAddressInputBytes} 字节。`
      : `IP address input is limited to ${maximumIpAddressInputBytes} bytes.`,
    invalid: zh
      ? "IP 地址无效；请勿包含前缀、zone ID、URL 或主机名。"
      : "Invalid IP address; omit prefixes, zone IDs, URLs, and hostnames.",
  };
}

function isInspectorState(value: unknown): value is InspectorState {
  return (
    Boolean(value) &&
    typeof value === "object" &&
    typeof (value as Partial<InspectorState>).address === "string"
  );
}

function localizedError(code: string, locale: Locale) {
  const copy = copyFor(locale);
  if (code === "EMPTY_INPUT") return copy.emptyInput;
  if (code === "LIMIT_EXCEEDED") return copy.tooLarge;
  return copy.invalid;
}

export function IpAddressInspector({ locale }: { locale: Locale }) {
  const copy = copyFor(locale);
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
    try {
      await copyText(value, locale);
    } catch {
      toast.error(copy.copyFailed);
    }
  }

  const rows = inspection
    ? [
        [copy.canonical, inspection.canonical],
        [copy.expanded, inspection.expanded],
        [copy.version, `IPv${inspection.version}`],
        [copy.category, categoryCopy[inspection.category.code][locale]],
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
            <p role="alert" className="text-sm text-red-600 dark:text-red-400">
              {error}
            </p>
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
