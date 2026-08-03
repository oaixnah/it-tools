"use client";

import {
  CheckCircle2,
  Clipboard,
  Download,
  Eraser,
  Play,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { useToolExecutionHistory } from "@/components/layout/tool-history-provider";
import { useToolTextOutput } from "@/components/layout/tool-workspace-provider";
import { Button } from "@/components/ui/button";
import {
  WorkspaceCodeEditor as CodeEditor,
  WorkspaceInput,
} from "@/features/tools/workspace-fields";
import type { Locale } from "@/lib/i18n/config";
import {
  compareIpNetworks,
  matchIpAddressesToCidr,
  maximumIpBatchInputBytes,
  maximumIpBatchItems,
} from "@/lib/tools/ip-address/transform";
import type {
  IpCidrMembershipResult,
  IpNetworkComparisonResult,
  IpNetworkOperandInput,
  IpNetworkRelationship,
} from "@/lib/tools/ip-address/types";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { getCodeLanguage } from "../data-format/editor-language";
import { getEditorHistoryControls } from "../editor-history";
import { copyText, downloadText } from "../text/text-tool-shared";

type MatcherMode = "address-membership" | "network-comparison";
type OperandKind = "cidr" | "range";

interface OperandState {
  kind: OperandKind;
  cidr: string;
  first: string;
  last: string;
}

interface MatcherState {
  mode: MatcherMode;
  targetCidr: string;
  addresses: string;
  left: OperandState;
  right: OperandState;
}

type MatcherResult = IpCidrMembershipResult | IpNetworkComparisonResult;

const emptyOperand = (): OperandState => ({
  kind: "cidr",
  cidr: "",
  first: "",
  last: "",
});

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    membershipMode: zh ? "地址归属" : "Address membership",
    comparisonMode: zh ? "网络关系" : "Network relationship",
    modeLabel: zh ? "匹配模式" : "Matcher mode",
    run: zh ? "运行" : "Run",
    ipv4Sample: zh ? "IPv4 示例" : "IPv4 sample",
    ipv6Sample: zh ? "IPv6 示例" : "IPv6 sample",
    clear: zh ? "清空" : "Clear",
    targetCidr: zh ? "目标 CIDR" : "Target CIDR",
    targetPlaceholder: zh
      ? "例如 192.0.2.129/24"
      : "For example, 192.0.2.129/24",
    addresses: zh ? "IP 地址（每行一个）" : "IP addresses (one per line)",
    addressesPlaceholder: zh
      ? "192.0.2.0\n192.0.2.255\n192.0.3.1"
      : "192.0.2.0\n192.0.2.255\n192.0.3.1",
    left: zh ? "左侧网络" : "Left network",
    right: zh ? "右侧网络" : "Right network",
    operandType: zh ? "输入类型" : "Input type",
    cidr: "CIDR",
    range: zh ? "地址范围" : "Address range",
    first: zh ? "起始地址" : "First address",
    last: zh ? "结束地址" : "Last address",
    cidrPlaceholder: zh ? "例如 192.0.2.0/24" : "For example, 192.0.2.0/24",
    firstPlaceholder: zh ? "例如 192.0.2.10" : "For example, 192.0.2.10",
    lastPlaceholder: zh ? "例如 192.0.2.30" : "For example, 192.0.2.30",
    notice: zh
      ? "所有地址仅在当前浏览器中使用 BigInt 计算，不会解析主机名或发送网络请求。"
      : "All addresses are calculated with BigInt only in this browser. Hostnames are not resolved and no network requests are made.",
    results: zh ? "匹配结果" : "Matcher result",
    emptyMembership: zh
      ? "输入目标 CIDR 和至少一个严格 IPv4 或 IPv6 地址。"
      : "Enter a target CIDR and at least one strict IPv4 or IPv6 address.",
    emptyComparison: zh
      ? "选择左右输入类型并比较两个同版本网络。"
      : "Choose each operand type and compare two networks of the same version.",
    canonicalCidr: zh ? "规范目标 CIDR" : "Canonical target CIDR",
    networkFirst: zh ? "网络起始地址" : "Network first",
    networkLast: zh ? "网络结束地址" : "Network last",
    total: zh ? "地址总数" : "Total addresses",
    matches: zh ? "匹配" : "Matches",
    nonMatches: zh ? "不匹配" : "Non-matches",
    addressResults: zh ? "逐项结果" : "Address results",
    match: zh ? "属于" : "Match",
    noMatch: zh ? "不属于" : "No match",
    version: zh ? "版本" : "Version",
    relationship: zh ? "关系" : "Relationship",
    normalizedLeft: zh ? "规范左侧网络" : "Normalized left network",
    normalizedRight: zh ? "规范右侧网络" : "Normalized right network",
    leftRange: zh ? "左侧范围" : "Left range",
    rightRange: zh ? "右侧范围" : "Right range",
    leftCount: zh ? "左侧地址数" : "Left address count",
    rightCount: zh ? "右侧地址数" : "Right address count",
    copyValue: zh ? "复制值" : "Copy value",
    copyReport: zh ? "复制完整报告" : "Copy full report",
    downloadReport: zh ? "下载完整报告" : "Download full report",
    downloaded: zh ? "已开始下载" : "Download started",
    copyFailed: zh ? "复制失败" : "Copy failed",
    emptyInput: zh
      ? "请填写当前模式的全部输入。"
      : "Complete every required input.",
    tooLarge: zh
      ? `地址列表最多 ${maximumIpBatchItems} 个非空行且不超过 ${maximumIpBatchInputBytes / 1024} KiB。`
      : `The address list is limited to ${maximumIpBatchItems} non-empty lines and ${maximumIpBatchInputBytes / 1024} KiB.`,
    mixed: zh
      ? "比较的两个网络及各范围端点必须使用相同 IP 版本。"
      : "Compared networks and each range's endpoints must use the same IP version.",
    reversed: zh
      ? "范围起始地址不能大于结束地址。"
      : "A range's first address must not be greater than its last address.",
    invalid: zh
      ? "输入无效；请使用严格 IPv4、IPv6 或 CIDR，不要包含主机名、URL、zone ID 或内部空格。"
      : "Invalid input; use strict IPv4, IPv6, or CIDR without hostnames, URLs, zone IDs, or internal whitespace.",
    malformedLine: (line: string) =>
      zh
        ? `第 ${line} 行不是有效 IP 地址。`
        : `Line ${line} is not a valid IP address.`,
  };
}

function relationshipLabel(
  relationship: IpNetworkRelationship,
  locale: Locale,
) {
  const labels: Record<IpNetworkRelationship, { zh: string; en: string }> = {
    equal: { zh: "相等", en: "Equal" },
    contains: { zh: "左侧包含右侧", en: "Left contains right" },
    "contained-by": { zh: "左侧被右侧包含", en: "Left is contained by right" },
    overlaps: { zh: "部分重叠", en: "Partially overlaps" },
    disjoint: { zh: "分离", en: "Disjoint" },
  };
  return labels[relationship][locale];
}

function isOperandState(value: unknown): value is OperandState {
  if (!value || typeof value !== "object") return false;
  const state = value as Partial<OperandState>;
  return (
    (state.kind === "cidr" || state.kind === "range") &&
    typeof state.cidr === "string" &&
    typeof state.first === "string" &&
    typeof state.last === "string"
  );
}

function isMatcherState(value: unknown): value is MatcherState {
  if (!value || typeof value !== "object") return false;
  const state = value as Partial<MatcherState>;
  return (
    (state.mode === "address-membership" ||
      state.mode === "network-comparison") &&
    typeof state.targetCidr === "string" &&
    typeof state.addresses === "string" &&
    isOperandState(state.left) &&
    isOperandState(state.right)
  );
}

function operandInput(state: OperandState): IpNetworkOperandInput {
  return state.kind === "cidr"
    ? { kind: "cidr", cidr: state.cidr }
    : { kind: "range", first: state.first, last: state.last };
}

function localizedError(code: string, message: string, locale: Locale) {
  const copy = copyFor(locale);
  const line = /^Line (\d+):/u.exec(message)?.[1];
  if (line) return copy.malformedLine(line);
  if (code === "EMPTY_INPUT") return copy.emptyInput;
  if (code === "LIMIT_EXCEEDED") return copy.tooLarge;
  if (message.includes("same IP version")) return copy.mixed;
  if (message.includes("must not be greater")) return copy.reversed;
  return copy.invalid;
}

function OperandEditor({
  label,
  state,
  copy,
  onChange,
}: {
  label: string;
  state: OperandState;
  copy: ReturnType<typeof copyFor>;
  onChange: (state: OperandState) => void;
}) {
  const set = (patch: Partial<OperandState>) =>
    onChange({ ...state, ...patch });
  return (
    <fieldset className="flex min-w-0 flex-col gap-3 rounded-md border p-3">
      <legend className="px-1 text-xs font-semibold">{label}</legend>
      <div
        className="flex w-fit gap-1 rounded-md border p-1"
        aria-label={`${label} ${copy.operandType}`}
      >
        <Button
          type="button"
          size="sm"
          variant={state.kind === "cidr" ? "secondary" : "ghost"}
          aria-pressed={state.kind === "cidr"}
          onClick={() => set({ kind: "cidr" })}
        >
          {copy.cidr}
        </Button>
        <Button
          type="button"
          size="sm"
          variant={state.kind === "range" ? "secondary" : "ghost"}
          aria-pressed={state.kind === "range"}
          onClick={() => set({ kind: "range" })}
        >
          {copy.range}
        </Button>
      </div>
      {state.kind === "cidr" ? (
        <label className="flex flex-col gap-2">
          <span className="text-xs font-semibold">{copy.cidr}</span>
          <WorkspaceInput
            aria-label={`${label} ${copy.cidr}`}
            value={state.cidr}
            onChange={(event) => set({ cidr: event.target.value })}
            placeholder={copy.cidrPlaceholder}
            className="font-mono"
            spellCheck={false}
            autoCapitalize="none"
            autoCorrect="off"
          />
        </label>
      ) : (
        <>
          <label className="flex flex-col gap-2">
            <span className="text-xs font-semibold">{copy.first}</span>
            <WorkspaceInput
              aria-label={`${label} ${copy.first}`}
              value={state.first}
              onChange={(event) => set({ first: event.target.value })}
              placeholder={copy.firstPlaceholder}
              className="font-mono"
              spellCheck={false}
              autoCapitalize="none"
              autoCorrect="off"
            />
          </label>
          <label className="flex flex-col gap-2">
            <span className="text-xs font-semibold">{copy.last}</span>
            <WorkspaceInput
              aria-label={`${label} ${copy.last}`}
              value={state.last}
              onChange={(event) => set({ last: event.target.value })}
              placeholder={copy.lastPlaceholder}
              className="font-mono"
              spellCheck={false}
              autoCapitalize="none"
              autoCorrect="off"
            />
          </label>
        </>
      )}
    </fieldset>
  );
}

export function CidrMatcher({ locale }: { locale: Locale }) {
  const copy = copyFor(locale);
  const [mode, setMode] = React.useState<MatcherMode>("address-membership");
  const [targetCidr, setTargetCidr] = React.useState("");
  const [addresses, setAddresses] = React.useState("");
  const [left, setLeft] = React.useState<OperandState>(emptyOperand);
  const [right, setRight] = React.useState<OperandState>(emptyOperand);
  const [result, setResult] = React.useState<MatcherResult | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  useToolTextOutput(result?.report ?? "");

  const execute = React.useCallback((state: MatcherState) => {
    return state.mode === "address-membership"
      ? matchIpAddressesToCidr(state.addresses, state.targetCidr)
      : compareIpNetworks(operandInput(state.left), operandInput(state.right));
  }, []);

  React.useEffect(
    () =>
      registerRestore({
        kind: "cidr-matcher",
        hasContent: () =>
          Boolean(
            targetCidr ||
            addresses ||
            left.cidr ||
            left.first ||
            left.last ||
            right.cidr ||
            right.first ||
            right.last ||
            result,
          ),
        restore: (snapshot: ToolHistorySnapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "cidr-matcher" ||
            !isMatcherState(snapshot.state)
          )
            return;
          const restored = execute(snapshot.state);
          setMode(snapshot.state.mode);
          setTargetCidr(snapshot.state.targetCidr);
          setAddresses(snapshot.state.addresses);
          setLeft(snapshot.state.left);
          setRight(snapshot.state.right);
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
    [
      addresses,
      execute,
      left,
      locale,
      registerRestore,
      result,
      right,
      targetCidr,
    ],
  );

  function invalidate() {
    setResult(null);
    setError(null);
  }

  function currentState(): MatcherState {
    return { mode, targetCidr, addresses, left, right };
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
    const detail =
      next.value.mode === "address-membership"
        ? `${next.value.canonicalCidr} · ${next.value.matchCount}/${next.value.totalCount}`
        : `${next.value.left.label} · ${relationshipLabel(next.value.relationship, locale)}`;
    void recordSuccess({
      action:
        mode === "address-membership" ? "cidr-membership" : "network-compare",
      startedAt,
      input:
        mode === "address-membership"
          ? { targetCidr, addresses }
          : { left: operandInput(left), right: operandInput(right) },
      output:
        next.value.mode === "address-membership"
          ? {
              canonicalCidr: next.value.canonicalCidr,
              totalCount: next.value.totalCount,
              matchCount: next.value.matchCount,
            }
          : {
              version: next.value.version,
              relationship: next.value.relationship,
            },
      detail,
      snapshot: { version: 1, kind: "cidr-matcher", state },
    });
  }

  function applySample(version: 4 | 6) {
    if (mode === "address-membership") {
      setTargetCidr(version === 4 ? "192.0.2.129/24" : "2001:db8::abcd/64");
      setAddresses(
        version === 4
          ? "192.0.2.0\n192.0.2.255\n192.0.3.1\n2001:db8::1"
          : "2001:db8::\n2001:db8::ffff\n2001:db8:0:1::\n192.0.2.1",
      );
    } else if (version === 4) {
      setLeft({
        kind: "range",
        cidr: "",
        first: "192.0.2.10",
        last: "192.0.2.30",
      });
      setRight({
        kind: "range",
        cidr: "",
        first: "192.0.2.20",
        last: "192.0.2.40",
      });
    } else {
      setLeft({
        kind: "cidr",
        cidr: "2001:db8::abcd/64",
        first: "",
        last: "",
      });
      setRight({
        kind: "range",
        cidr: "",
        first: "2001:db8::10",
        last: "2001:db8::20",
      });
    }
    invalidate();
  }

  function clear() {
    if (mode === "address-membership") {
      setTargetCidr("");
      setAddresses("");
    } else {
      setLeft(emptyOperand());
      setRight(emptyOperand());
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

  const operandComplete = (operand: OperandState) =>
    operand.kind === "cidr"
      ? Boolean(operand.cidr.trim())
      : Boolean(operand.first.trim() && operand.last.trim());
  const canRun =
    mode === "address-membership"
      ? Boolean(targetCidr.trim() && addresses.trim())
      : operandComplete(left) && operandComplete(right);

  const rows: [string, string][] = result
    ? result.mode === "address-membership"
      ? [
          [copy.canonicalCidr, result.canonicalCidr],
          [copy.version, `IPv${result.version}`],
          [copy.networkFirst, result.networkFirst],
          [copy.networkLast, result.networkLast],
          [copy.total, String(result.totalCount)],
          [copy.matches, String(result.matchCount)],
          [copy.nonMatches, String(result.nonMatchCount)],
        ]
      : [
          [copy.version, `IPv${result.version}`],
          [copy.relationship, relationshipLabel(result.relationship, locale)],
          [copy.normalizedLeft, result.left.label],
          [copy.leftRange, `${result.left.first} – ${result.left.last}`],
          [copy.leftCount, result.left.addressCount],
          [copy.normalizedRight, result.right.label],
          [copy.rightRange, `${result.right.first} – ${result.right.last}`],
          [copy.rightCount, result.right.addressCount],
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
            variant={mode === "address-membership" ? "secondary" : "ghost"}
            aria-pressed={mode === "address-membership"}
            onClick={() => {
              setMode("address-membership");
              invalidate();
            }}
          >
            {copy.membershipMode}
          </Button>
          <Button
            type="button"
            size="sm"
            variant={mode === "network-comparison" ? "secondary" : "ghost"}
            aria-pressed={mode === "network-comparison"}
            onClick={() => {
              setMode("network-comparison");
              invalidate();
            }}
          >
            {copy.comparisonMode}
          </Button>
        </div>
        <Button type="button" size="sm" disabled={!canRun} onClick={run}>
          <Play />
          {copy.run}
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
        <section className="flex min-h-64 min-w-0 flex-col gap-3 p-3">
          {mode === "address-membership" ? (
            <>
              <label className="flex flex-col gap-2">
                <span className="text-xs font-semibold">{copy.targetCidr}</span>
                <WorkspaceInput
                  aria-label={copy.targetCidr}
                  value={targetCidr}
                  onChange={(event) => {
                    setTargetCidr(event.target.value);
                    invalidate();
                  }}
                  placeholder={copy.targetPlaceholder}
                  className="font-mono"
                  spellCheck={false}
                  autoCapitalize="none"
                  autoCorrect="off"
                />
              </label>
              <div className="flex min-h-64 flex-1 flex-col gap-2">
                <span
                  id="cidr-matcher-addresses-label"
                  className="text-xs font-semibold"
                >
                  {copy.addresses}
                </span>
                <CodeEditor
                  ariaLabelledBy="cidr-matcher-addresses-label"
                  value={addresses}
                  onChange={(value) => {
                    setAddresses(value);
                    invalidate();
                  }}
                  placeholder={copy.addressesPlaceholder}
                  className="min-h-56 flex-1 font-mono"
                  language={getCodeLanguage("plain-text")}
                  languageName="plain-text"
                  historyControls={getEditorHistoryControls(locale)}
                />
              </div>
            </>
          ) : (
            <>
              <OperandEditor
                label={copy.left}
                state={left}
                copy={copy}
                onChange={(next) => {
                  setLeft(next);
                  invalidate();
                }}
              />
              <OperandEditor
                label={copy.right}
                state={right}
                copy={copy}
                onChange={(next) => {
                  setRight(next);
                  invalidate();
                }}
              />
            </>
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
                    downloadText(result.report, "cidr-matcher-report.txt");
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
              {result.mode === "address-membership" ? (
                <div className="min-w-0 rounded-md border">
                  <h3 className="border-b p-3 text-xs font-semibold">
                    {copy.addressResults}
                  </h3>
                  <ol className="max-h-96 divide-y overflow-auto">
                    {result.items.map((item, index) => (
                      <li
                        key={`${item.line}-${index}`}
                        className="flex min-w-0 items-center gap-2 p-3 text-sm"
                      >
                        {item.matches ? (
                          <CheckCircle2
                            className="size-4 shrink-0 text-emerald-600"
                            aria-hidden="true"
                          />
                        ) : (
                          <XCircle
                            className="size-4 shrink-0 text-red-600"
                            aria-hidden="true"
                          />
                        )}
                        <span className="text-muted-foreground w-8 shrink-0 text-xs">
                          {item.line}
                        </span>
                        <span className="min-w-0 flex-1 font-mono break-all">
                          {item.canonicalAddress}
                        </span>
                        <span
                          className={
                            item.matches
                              ? "text-emerald-700 dark:text-emerald-300"
                              : "text-red-700 dark:text-red-300"
                          }
                        >
                          {item.matches ? copy.match : copy.noMatch}
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>
              ) : null}
            </>
          ) : (
            <p className="text-muted-foreground text-sm">
              {mode === "address-membership"
                ? copy.emptyMembership
                : copy.emptyComparison}
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
