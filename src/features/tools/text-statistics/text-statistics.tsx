"use client";

import { Clipboard, Download, LoaderCircle } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";
import { useToolExecutionHistory } from "@/components/layout/tool-history-provider";
import { useToolTextOutput } from "@/components/layout/tool-workspace-provider";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/lib/i18n/config";
import type { ToolExecutor } from "@/lib/tools/types";
import type { TextToolRequest, TextToolResponse } from "@/lib/tools/text/types";
import {
  commonLabels,
  copyText,
  downloadText,
  InputPanel,
  useTextToolExecution,
} from "../text/text-tool-shared";

const example =
  "IT Tools helps developers work locally.\n隐私优先，支持离线使用。😀";
const statisticLabels = {
  zh: ["字符", "非空白字符", "词", "行", "UTF-8 字节", "阅读时间"],
  en: [
    "Characters",
    "Non-whitespace",
    "Words",
    "Lines",
    "UTF-8 bytes",
    "Reading time",
  ],
} as const;

export function TextStatisticsTool({
  locale,
  executor,
}: {
  locale: Locale;
  executor?: ToolExecutor<TextToolRequest, TextToolResponse>;
}) {
  const [input, setInput] = React.useState(example);
  const [inputWasImported, setInputWasImported] = React.useState(false);
  const request = React.useMemo<TextToolRequest>(
    () => ({ kind: "statistics", text: input, locale }),
    [input, locale],
  );
  const { result, error, processing } = useTextToolExecution(
    request,
    locale,
    executor,
  );
  const statistics = result?.kind === "statistics" ? result.statistics : null;
  const report = result?.kind === "statistics" ? result.report : "";
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  const recorded = React.useRef(new Set<string>());
  useToolTextOutput(report);

  React.useEffect(
    () =>
      registerRestore({
        kind: "text-statistics",
        hasContent: () => Boolean(input),
        restore: (snapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "text-statistics" ||
            !snapshot.state ||
            typeof snapshot.state !== "object"
          )
            return;
          const state = snapshot.state as Record<string, unknown>;
          if (typeof state.text === "string") setInput(state.text);
          setInputWasImported(false);
        },
      }),
    [input, registerRestore],
  );
  function recordExport() {
    if (inputWasImported) return;
    const signature = JSON.stringify([input, report]);
    if (recorded.current.has(signature) || !statistics) return;
    recorded.current.add(signature);
    void recordSuccess({
      action: "analyze",
      startedAt: Date.now(),
      input: request,
      output: statistics,
      detail: `${statistics.characters.toLocaleString()} chars · ${statistics.words.toLocaleString()} words`,
      snapshot: {
        version: 1,
        kind: "text-statistics",
        state: { text: input, statistics, report },
      },
    });
  }
  async function copy() {
    try {
      await copyText(report, locale);
      recordExport();
    } catch {
      toast.error(locale === "zh" ? "复制失败" : "Copy failed");
    }
  }
  function download() {
    downloadText(report, "text-statistics.txt");
    recordExport();
    toast.success(commonLabels[locale].downloaded);
  }
  const values = statistics
    ? [
        statistics.characters,
        statistics.charactersWithoutWhitespace,
        statistics.words,
        statistics.lines,
        statistics.bytes,
        locale === "zh"
          ? `${statistics.readingTimeSeconds} 秒`
          : `${statistics.readingTimeSeconds} sec`,
      ]
    : [0, 0, 0, 0, 0, locale === "zh" ? "0 秒" : "0 sec"];

  return (
    <div className="grid min-h-[calc(100svh-6rem)] border-b lg:grid-cols-2 lg:divide-x">
      <InputPanel
        locale={locale}
        value={input}
        onChange={(value) => {
          setInput(value);
          setInputWasImported(false);
        }}
        onImport={(value) => {
          setInput(value);
          setInputWasImported(true);
        }}
        workspacePersistenceDisabled={inputWasImported}
        onExample={() => {
          setInput(example);
          setInputWasImported(false);
        }}
      />
      <section className="flex min-h-[360px] flex-col">
        <div className="bg-muted/35 flex min-h-10 items-center gap-2 border-b px-2 py-1.5">
          <span className="mr-auto text-xs font-semibold">
            {locale === "zh" ? "统计结果" : "Statistics"}
          </span>
          {processing ? (
            <span
              role="status"
              className="text-muted-foreground flex items-center gap-1 text-[11px]"
            >
              <LoaderCircle className="size-3 animate-spin" />
              {commonLabels[locale].processing}
            </span>
          ) : null}
          <Button
            size="sm"
            variant="ghost"
            disabled={processing || Boolean(error) || !report}
            onClick={() => void copy()}
          >
            <Clipboard />
            {commonLabels[locale].copy}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={processing || Boolean(error) || !report}
            onClick={download}
          >
            <Download />
            {commonLabels[locale].download}
          </Button>
        </div>
        {error ? (
          <p
            role="alert"
            className="border-b px-3 py-2 text-xs text-red-600 dark:text-red-400"
          >
            {error}
          </p>
        ) : null}
        <div className="grid grid-cols-2 border-b sm:grid-cols-3">
          {statisticLabels[locale].map((label, index) => (
            <div
              key={label}
              className="border-r border-b p-3 last:border-r-0 sm:[&:nth-child(3n)]:border-r-0"
            >
              <p className="text-muted-foreground text-[11px]">{label}</p>
              <p className="mt-1 text-xl font-semibold tabular-nums">
                {values[index].toLocaleString()}
              </p>
            </div>
          ))}
        </div>
        <div className="min-h-0 flex-1 overflow-auto p-3">
          <h2 className="mb-2 text-xs font-semibold">
            {locale === "zh"
              ? "字符频率（不含空白）"
              : "Character frequency (excluding whitespace)"}
          </h2>
          {statistics?.frequency.length ? (
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="text-muted-foreground border-b text-left">
                  <th className="py-2">
                    {locale === "zh" ? "字符" : "Character"}
                  </th>
                  <th className="py-2 text-right">
                    {locale === "zh" ? "次数" : "Count"}
                  </th>
                </tr>
              </thead>
              <tbody>
                {statistics.frequency.map(({ character, count }) => (
                  <tr key={character} className="border-b">
                    <td className="py-2 font-mono">{character}</td>
                    <td className="py-2 text-right tabular-nums">
                      {count.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="text-muted-foreground py-8 text-center text-xs">
              {locale === "zh"
                ? "暂无非空白字符"
                : "No non-whitespace characters"}
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
