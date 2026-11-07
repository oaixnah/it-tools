"use client";

import * as React from "react";
import { toast } from "sonner";
import { useToolExecutionHistory } from "@/components/layout/tool-history-provider";
import { useToolPresetAdapter } from "@/components/layout/tool-workspace-provider";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/lib/i18n/config";
import type { ToolExecutor } from "@/lib/tools/types";
import type {
  TextCaseMode,
  TextToolRequest,
  TextToolResponse,
} from "@/lib/tools/text/types";
import {
  commonLabels,
  copyText,
  downloadText,
  InputPanel,
  OutputPanel,
  useTextToolExecution,
} from "../text/text-tool-shared";

const example = "hello HTTPServer and user_id 2FA.\n欢迎使用 IT Tools！";
const modeLabels: Record<TextCaseMode, { zh: string; en: string }> = {
  uppercase: { zh: "大写", en: "UPPERCASE" },
  lowercase: { zh: "小写", en: "lowercase" },
  "title-case": { zh: "标题格式", en: "Title Case" },
  "sentence-case": { zh: "句首大写", en: "Sentence case" },
  "camel-case": { zh: "camelCase", en: "camelCase" },
  "pascal-case": { zh: "PascalCase", en: "PascalCase" },
  "snake-case": { zh: "snake_case", en: "snake_case" },
  "kebab-case": { zh: "kebab-case", en: "kebab-case" },
};

export function TextCaseConverter({
  locale,
  executor,
}: {
  locale: Locale;
  executor?: ToolExecutor<TextToolRequest, TextToolResponse>;
}) {
  const [input, setInput] = React.useState(example);
  const [inputWasImported, setInputWasImported] = React.useState(false);
  const [mode, setMode] = React.useState<TextCaseMode>("title-case");
  const request = React.useMemo<TextToolRequest>(
    () => ({ kind: "case", text: input, mode }),
    [input, mode],
  );
  const { result, error, processing } = useTextToolExecution(
    request,
    locale,
    executor,
  );
  const output = result?.kind === "text" ? result.text : "";
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  const recorded = React.useRef(new Set<string>());

  useToolPresetAdapter({
    kind: "text-case-converter",
    version: 1,
    capture: () => ({ mode }),
    apply: (value) => {
      if (!value || typeof value !== "object") return false;
      const next = (value as Record<string, unknown>).mode;
      if (typeof next !== "string" || !(next in modeLabels)) return false;
      setMode(next as TextCaseMode);
      return true;
    },
  });

  React.useEffect(
    () =>
      registerRestore({
        kind: "text-case-converter",
        hasContent: () => Boolean(input || output),
        restore: (snapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "text-case-converter" ||
            !snapshot.state ||
            typeof snapshot.state !== "object"
          )
            return;
          const state = snapshot.state as Record<string, unknown>;
          if (typeof state.text !== "string" || typeof state.mode !== "string")
            return;
          setInput(state.text);
          setInputWasImported(false);
          setMode(state.mode as TextCaseMode);
        },
      }),
    [input, output, registerRestore],
  );

  function recordExport() {
    if (inputWasImported) return;
    const signature = JSON.stringify([input, mode, output]);
    if (recorded.current.has(signature)) return;
    recorded.current.add(signature);
    void recordSuccess({
      action: "convert",
      startedAt: Date.now(),
      input: request,
      output: { text: output },
      detail: `${input.length.toLocaleString()} chars · ${modeLabels[mode][locale]}`,
      snapshot: {
        version: 1,
        kind: "text-case-converter",
        state: { text: input, mode, output },
      },
    });
  }
  async function copy() {
    try {
      await copyText(output, locale);
      recordExport();
    } catch {
      toast.error(locale === "zh" ? "复制失败" : "Copy failed");
    }
  }
  function download() {
    downloadText(output, "converted-text.txt");
    recordExport();
    toast.success(commonLabels[locale].downloaded);
  }

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div
        className="bg-card flex flex-wrap items-center gap-1 border-b p-2"
        role="group"
        aria-label={locale === "zh" ? "转换格式" : "Case format"}
      >
        <span className="text-muted-foreground mr-1 text-xs">
          {locale === "zh" ? "转换格式" : "Case format"}
        </span>
        {(Object.keys(modeLabels) as TextCaseMode[]).map((item) => (
          <Button
            key={item}
            type="button"
            size="sm"
            variant={mode === item ? "default" : "outline"}
            aria-pressed={mode === item}
            onClick={() => setMode(item)}
          >
            {modeLabels[item][locale]}
          </Button>
        ))}
      </div>
      <div className="grid flex-1 lg:grid-cols-2 lg:divide-x">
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
        <OutputPanel
          locale={locale}
          value={output}
          error={error}
          processing={processing}
          onCopy={() => void copy()}
          onDownload={download}
          label={modeLabels[mode][locale]}
        />
      </div>
    </div>
  );
}
