"use client";

import {
  Braces,
  Clipboard,
  Download,
  Eraser,
  FileOutput,
  Play,
  Plus,
  ShieldCheck,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { Locale } from "@/lib/i18n/config";
import { executePromptVariableTemplate } from "@/lib/tools/ai-development/prompt-variable-template";
import {
  promptVariableMaxEntries,
  promptVariableMaxUtf8Bytes,
  type PromptVariableTemplateResult,
} from "@/lib/tools/ai-development/prompt-variable-template-types";
import type { ToolError } from "@/lib/tools/types";
import { copyText, downloadText } from "../text/text-tool-shared";
import { ToolErrorAlert, ToolResultEmpty } from "../tool-feedback-shared";

interface EditableVariable {
  id: number;
  name: string;
  value: string;
}

const sampleTemplate =
  "You are a {{role}}.\nComplete this task in {{language}}:\n{{task}}\n\nReturn {{format}}.";
const sampleVariables: EditableVariable[] = [
  { id: 1, name: "role", value: "concise coding assistant" },
  { id: 2, name: "language", value: "TypeScript" },
  { id: 3, name: "task", value: "Parse and validate the input." },
  { id: 4, name: "format", value: "valid JSON" },
];

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    render: zh ? "渲染 Prompt" : "Render prompt",
    clear: zh ? "清空" : "Clear",
    template: zh ? "Prompt 模板" : "Prompt template",
    templatePlaceholder: zh
      ? "使用 {{variable}} 插入变量…"
      : "Use {{variable}} to insert a variable…",
    variables: zh ? "变量值" : "Variable values",
    addVariable: zh ? "添加变量" : "Add variable",
    removeVariable: zh ? "删除变量" : "Remove variable",
    variableName: zh ? "变量名" : "Variable name",
    variableValue: zh ? "变量值" : "Variable value",
    namePlaceholder: zh ? "例如 language" : "For example, language",
    valuePlaceholder: zh ? "原样插入的值" : "Value inserted verbatim",
    syntax: zh
      ? "变量名区分大小写，格式为 {{name}}；仅允许 ASCII 字母、数字和下划线，不能以数字开头，最长 64 字符。使用 \\{{ 输出字面量 {{。"
      : "Names are case-sensitive and use {{name}}; only ASCII letters, digits, and underscores are allowed, names cannot start with a digit, and the limit is 64 characters. Use \\{{ for a literal {{.",
    limits: zh
      ? "模板和变量数据分别最多 1 MiB UTF-8、256 个变量、4,096 次引用；空值有效，插入时不转义或转换。"
      : "Template and variable data are each limited to 1 MiB UTF-8, 256 variables, and 4,096 references. Empty values are valid and insertion is verbatim.",
    privacy: zh
      ? "模板、变量值与渲染结果仅保留在当前页面内存中，不上传、不进入历史或工作区。"
      : "The template, variable values, and rendered result stay only in this page's memory: no upload, history, or workspace persistence.",
    result: zh ? "渲染结果" : "Rendered prompt",
    empty: zh
      ? "渲染后在此显示 Prompt。"
      : "Render to preview the prompt here.",
    used: zh ? "已用变量" : "Variables used",
    occurrences: zh ? "引用次数" : "References",
    bytes: zh ? "结果字节" : "Output bytes",
    unused: zh ? "未使用变量" : "Unused variables",
    emptyValues: zh ? "空值" : "Empty values",
    copyResult: zh ? "复制结果" : "Copy result",
    downloadResult: zh ? "下载结果" : "Download result",
    reportNotice: zh
      ? "脱敏 JSON 报告只含计数和语法契约，不含模板、变量名、变量值或渲染结果。"
      : "The redacted JSON report contains only counts and the syntax contract—never the template, names, values, or rendered prompt.",
    copyReport: zh ? "复制脱敏报告" : "Copy redacted report",
    downloadReport: zh ? "下载脱敏报告" : "Download redacted report",
    downloaded: zh ? "已开始下载" : "Download started",
  };
}

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  if (error.code === "EMPTY_INPUT") return "请输入 Prompt 模板。";
  if (error.code === "LIMIT_EXCEEDED") {
    if (error.path === "template") return "Prompt 模板不能超过 1 MiB UTF-8。";
    if (error.path === "rendered") return "渲染结果不能超过 1 MiB UTF-8。";
    if (error.path?.startsWith("template."))
      return "模板中的变量引用不能超过 4,096 次。";
    return "变量数据不能超过 1 MiB UTF-8，且最多定义 256 个变量。";
  }
  if (error.path?.startsWith("template."))
    return "模板变量语法无效；请检查分隔符、变量名和空白。";
  if (error.path?.endsWith(".name")) {
    return error.message.includes("more than once")
      ? "同一个变量名不能重复定义。"
      : "变量名无效；仅允许 ASCII 字母、数字和下划线，且不能以数字开头。";
  }
  if (error.path === "variables") return "模板中有变量缺少对应值。";
  return "模板或变量值包含不支持的二进制内容。";
}

export function PromptVariableTemplate({ locale }: { locale: Locale }) {
  const copy = copyFor(locale);
  const nextId = React.useRef(5);
  const [template, setTemplate] = React.useState(sampleTemplate);
  const [variables, setVariables] =
    React.useState<EditableVariable[]>(sampleVariables);
  const [result, setResult] =
    React.useState<PromptVariableTemplateResult | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  function invalidate() {
    setResult(null);
    setError(null);
  }

  function updateVariable(id: number, field: "name" | "value", value: string) {
    setVariables((current) =>
      current.map((entry) =>
        entry.id === id ? { ...entry, [field]: value } : entry,
      ),
    );
    invalidate();
  }

  function renderPrompt() {
    const next = executePromptVariableTemplate({
      template,
      variables: variables.map(({ name, value }) => ({ name, value })),
    });
    if (!next.ok) {
      setResult(null);
      setError(localizedError(next.error, locale));
      return;
    }
    setError(null);
    setResult(next.value);
  }

  function clear() {
    setTemplate("");
    setVariables([]);
    invalidate();
  }

  function addVariable() {
    if (variables.length >= promptVariableMaxEntries) return;
    setVariables((current) => [
      ...current,
      { id: nextId.current++, name: "", value: "" },
    ]);
    invalidate();
  }

  const number = new Intl.NumberFormat(locale === "zh" ? "zh-CN" : "en");
  const templateBytes = React.useMemo(
    () => new TextEncoder().encode(template).length,
    [template],
  );
  const variableBytes = React.useMemo(
    () =>
      new TextEncoder().encode(
        JSON.stringify(variables.map(({ name, value }) => ({ name, value }))),
      ).length,
    [variables],
  );

  return (
    <div className="flex min-h-[calc(100svh-6rem)] min-w-0 flex-col gap-4">
      <Card>
        <CardContent className="flex flex-wrap items-center gap-2 p-3">
          <Button type="button" size="sm" onClick={renderPrompt}>
            <Play />
            {copy.render}
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={clear}>
            <Eraser />
            {copy.clear}
          </Button>
          <span className="text-muted-foreground ml-auto text-xs">
            {number.format(templateBytes)} /{" "}
            {number.format(promptVariableMaxUtf8Bytes)} template bytes ·{" "}
            {number.format(variableBytes)} /{" "}
            {number.format(promptVariableMaxUtf8Bytes)} variable bytes
          </span>
        </CardContent>
      </Card>

      <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1.15fr)_minmax(22rem,0.85fr)]">
        <Card className="min-w-0">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">{copy.template}</CardTitle>
          </CardHeader>
          <CardContent>
            <Textarea
              aria-label={copy.template}
              className="min-h-[30rem] resize-y font-mono text-xs"
              value={template}
              placeholder={copy.templatePlaceholder}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              onChange={(event) => {
                setTemplate(event.target.value);
                invalidate();
              }}
            />
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardHeader className="flex-row items-center justify-between gap-3 pb-3">
            <CardTitle className="text-sm">
              {copy.variables} ({variables.length}/{promptVariableMaxEntries})
            </CardTitle>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={variables.length >= promptVariableMaxEntries}
              onClick={addVariable}
            >
              <Plus />
              {copy.addVariable}
            </Button>
          </CardHeader>
          <CardContent className="max-h-[34rem] space-y-3 overflow-auto">
            {variables.length ? (
              variables.map((entry, index) => {
                const nameLabel = `${copy.variableName} ${index + 1}`;
                const valueLabel = `${copy.variableValue} ${index + 1}`;
                return (
                  <div
                    key={entry.id}
                    className="bg-muted/30 grid gap-2 rounded-md border p-2"
                  >
                    <div className="flex items-center gap-2">
                      <Input
                        aria-label={nameLabel}
                        controlSize="sm"
                        className="font-mono"
                        value={entry.name}
                        placeholder={copy.namePlaceholder}
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck={false}
                        onChange={(event) =>
                          updateVariable(entry.id, "name", event.target.value)
                        }
                      />
                      <Button
                        type="button"
                        size="icon"
                        className="size-8"
                        variant="ghost"
                        aria-label={`${copy.removeVariable} ${index + 1}`}
                        onClick={() => {
                          setVariables((current) =>
                            current.filter(({ id }) => id !== entry.id),
                          );
                          invalidate();
                        }}
                      >
                        <Trash2 />
                      </Button>
                    </div>
                    <Textarea
                      aria-label={valueLabel}
                      className="min-h-20 resize-y font-mono text-xs"
                      value={entry.value}
                      placeholder={copy.valuePlaceholder}
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      onChange={(event) =>
                        updateVariable(entry.id, "value", event.target.value)
                      }
                    />
                  </div>
                );
              })
            ) : (
              <div className="text-muted-foreground flex min-h-40 flex-col items-center justify-center gap-2 text-sm">
                <Braces className="size-8" />
                {copy.addVariable}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="space-y-1 px-1 text-xs">
        <p className="flex items-start gap-2 text-emerald-700 dark:text-emerald-300">
          <ShieldCheck className="mt-0.5 size-4 shrink-0" />
          {copy.privacy}
        </p>
        <p className="text-muted-foreground">{copy.syntax}</p>
        <p className="text-muted-foreground">{copy.limits}</p>
      </div>
      {error ? (
        <ToolErrorAlert variant="plain" className="px-1">
          {error}
        </ToolErrorAlert>
      ) : null}

      <Card className="min-w-0">
        <CardHeader className="border-b">
          <CardTitle className="flex flex-wrap items-center gap-3 text-sm">
            <span>{copy.result}</span>
            {result ? (
              <>
                <span className="text-muted-foreground">
                  {result.summary.variablesUsed} {copy.used}
                </span>
                <span className="text-muted-foreground">
                  {result.summary.occurrences} {copy.occurrences}
                </span>
                <span className="text-muted-foreground">
                  {number.format(result.summary.renderedUtf8Bytes)} {copy.bytes}
                </span>
                <span className="text-muted-foreground">
                  {result.summary.emptyValues} {copy.emptyValues}
                </span>
              </>
            ) : null}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {!result ? (
            <ToolResultEmpty className="min-h-56 text-left">
              <FileOutput className="size-8" />
              {copy.empty}
            </ToolResultEmpty>
          ) : (
            <>
              {result.unusedNames.length ? (
                <div className="flex items-start gap-2 border-b bg-amber-50 p-3 text-xs text-amber-950 dark:bg-amber-950 dark:text-amber-100">
                  <TriangleAlert className="mt-0.5 size-4 shrink-0" />
                  <span>
                    {copy.unused}: {result.unusedNames.join(", ")}
                  </span>
                </div>
              ) : null}
              <pre
                className="max-h-[34rem] min-h-56 overflow-auto p-4 font-mono text-xs whitespace-pre-wrap"
                role="region"
                aria-label={copy.result}
                tabIndex={0}
              >
                {result.rendered}
              </pre>
              <div className="flex flex-wrap items-center gap-2 border-t p-3">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void copyText(result.rendered, locale)}
                >
                  <Clipboard />
                  {copy.copyResult}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    downloadText(
                      result.rendered,
                      "rendered-prompt.txt",
                      "text/plain;charset=utf-8",
                    );
                    toast.success(copy.downloaded);
                  }}
                >
                  <Download />
                  {copy.downloadResult}
                </Button>
                <p className="text-muted-foreground ml-auto text-xs">
                  {copy.reportNotice}
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void copyText(result.reportJson, locale)}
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
                      result.reportJson,
                      "prompt-variable-template-report.json",
                      "application/json;charset=utf-8",
                    );
                    toast.success(copy.downloaded);
                  }}
                >
                  <Download />
                  {copy.downloadReport}
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
