"use client";

import {
  Braces,
  Clipboard,
  Download,
  Eraser,
  Play,
  ShieldCheck,
  Wrench,
} from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { Locale } from "@/lib/i18n/config";
import { executeOpenAiDefinition } from "@/lib/tools/ai-development/openai-definition";
import {
  openAiDefinitionMaxUtf8Bytes,
  type OpenAiDefinitionMode,
  type OpenAiDefinitionResult,
} from "@/lib/tools/ai-development/openai-definition-types";
import type { ToolError } from "@/lib/tools/types";
import { copyText, downloadText } from "../text/text-tool-shared";
import { ToolErrorAlert, ToolResultEmpty } from "../tool-feedback-shared";

const sampleSchema = JSON.stringify(
  {
    type: "object",
    properties: {
      location: {
        type: "string",
        description: "City and country, for example Paris, France",
      },
      unit: {
        type: ["string", "null"],
        enum: ["celsius", "fahrenheit", null],
        description: "Temperature unit; null lets the application choose",
      },
    },
    required: ["location", "unit"],
    additionalProperties: false,
  },
  null,
  2,
);

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    mode: zh ? "定义模式" : "Definition mode",
    structuredOutput: zh ? "结构化输出" : "Structured output",
    functionTool: zh ? "函数工具" : "Function tool",
    generate: zh ? "生成严格定义" : "Generate strict definition",
    clear: zh ? "清空" : "Clear",
    name: zh ? "名称" : "Name",
    description: zh ? "描述" : "Description",
    schema: zh ? "JSON Schema" : "JSON Schema",
    namePlaceholder: zh ? "例如 weather_result" : "For example, weather_result",
    descriptionPlaceholder: zh
      ? "说明何时以及如何使用此定义"
      : "Explain when and how to use this definition",
    schemaPlaceholder: zh
      ? "粘贴严格 JSON Schema…"
      : "Paste a strict JSON Schema…",
    privacy: zh
      ? "名称、描述、Schema 与生成定义仅保留在当前页面内存中，不上传、不进入历史或工作区。"
      : "The name, description, Schema, and generated definition stay only in this page's memory: no upload, history, or workspace persistence.",
    strictBoundary: zh
      ? "面向 OpenAI Responses API：结构化输出生成 text.format，函数工具生成 tools 数组；始终 strict: true。"
      : "Targets the OpenAI Responses API: structured output uses text.format and function tools use the tools array; strict is always true.",
    schemaBoundary: zh
      ? "根必须是 object 且不能使用 anyOf；每个 object 必须 additionalProperties: false，并把全部 properties 列入 required。"
      : "The root must be an object without anyOf; every object must set additionalProperties: false and list every property in required.",
    scope: zh
      ? "本工具只校验受支持的严格 Schema 子集并生成定义；不调用模型、不注册或执行工具。"
      : "This tool validates the supported strict Schema subset and generates definitions only; it never calls a model, registers, or executes a tool.",
    result: zh ? "OpenAI 定义" : "OpenAI definition",
    empty: zh
      ? "生成后在此显示严格定义。"
      : "Generate to preview the strict definition.",
    properties: zh ? "属性" : "Properties",
    objects: zh ? "对象 Schema" : "Object schemas",
    depth: zh ? "最大深度" : "Maximum depth",
    enumValues: zh ? "枚举值" : "Enum values",
    outputBytes: zh ? "输出字节" : "Output bytes",
    copyDefinition: zh ? "复制定义" : "Copy definition",
    downloadDefinition: zh ? "下载定义" : "Download definition",
    reportNotice: zh
      ? "脱敏报告只含模式、严格边界和计数，不含名称、描述、Schema 或生成定义。"
      : "The redacted report contains only mode, strict boundaries, and counts—never the name, description, Schema, or generated definition.",
    copyReport: zh ? "复制脱敏报告" : "Copy redacted report",
    downloadReport: zh ? "下载脱敏报告" : "Download redacted report",
    downloaded: zh ? "已开始下载" : "Download started",
  };
}

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  if (error.code === "EMPTY_INPUT") return "请输入 JSON Schema。";
  if (error.path === "name")
    return "名称必须使用 1–64 个 ASCII 字母、数字、下划线或连字符。";
  if (error.path === "description") return "描述不能超过 1,024 个字符。";
  if (error.code === "LIMIT_EXCEEDED")
    return "JSON Schema 不能超过 1 MiB UTF-8。";
  if (error.path === "schemaSource")
    return "JSON Schema 必须是严格 JSON，且不能包含空字节。";
  return "Schema 不符合 OpenAI 严格子集；请检查根对象、required、additionalProperties、关键字与资源上限。";
}

export function OpenAiDefinition({ locale }: { locale: Locale }) {
  const copy = copyFor(locale);
  const [mode, setMode] =
    React.useState<OpenAiDefinitionMode>("structured-output");
  const [name, setName] = React.useState("weather_result");
  const [description, setDescription] = React.useState(
    "Return normalized weather data.",
  );
  const [schemaSource, setSchemaSource] = React.useState(sampleSchema);
  const [result, setResult] = React.useState<OpenAiDefinitionResult | null>(
    null,
  );
  const [error, setError] = React.useState<string | null>(null);

  function invalidate() {
    setResult(null);
    setError(null);
  }

  function generate() {
    const next = executeOpenAiDefinition({
      mode,
      name,
      description,
      schemaSource,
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
    setName("");
    setDescription("");
    setSchemaSource("");
    invalidate();
  }

  const number = new Intl.NumberFormat(locale === "zh" ? "zh-CN" : "en");
  const schemaBytes = React.useMemo(
    () => new TextEncoder().encode(schemaSource).length,
    [schemaSource],
  );
  const definitionFileName =
    mode === "structured-output"
      ? "openai-structured-output.json"
      : "openai-function-tool.json";

  return (
    <div className="flex min-h-[calc(100svh-6rem)] min-w-0 flex-col gap-4">
      <Card>
        <CardContent className="flex flex-wrap items-center gap-2 p-3">
          <label className="inline-flex items-center gap-1.5 text-xs">
            <span>{copy.mode}</span>
            <Select
              value={mode}
              onValueChange={(value) => {
                setMode(value as OpenAiDefinitionMode);
                invalidate();
              }}
            >
              <SelectTrigger
                aria-label={copy.mode}
                controlSize="sm"
                className="w-44"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="structured-output">
                  {copy.structuredOutput}
                </SelectItem>
                <SelectItem value="function-tool">
                  {copy.functionTool}
                </SelectItem>
              </SelectContent>
            </Select>
          </label>
          <Button type="button" size="sm" onClick={generate}>
            <Play />
            {copy.generate}
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={clear}>
            <Eraser />
            {copy.clear}
          </Button>
          <span className="text-muted-foreground ml-auto text-xs">
            {number.format(schemaBytes)} /{" "}
            {number.format(openAiDefinitionMaxUtf8Bytes)} schema bytes
          </span>
        </CardContent>
      </Card>

      <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(20rem,0.7fr)_minmax(0,1.3fr)]">
        <Card className="min-w-0">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">
              {mode === "structured-output"
                ? copy.structuredOutput
                : copy.functionTool}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <label className="grid gap-1.5 text-xs font-medium">
              <span>{copy.name}</span>
              <Input
                aria-label={copy.name}
                value={name}
                placeholder={copy.namePlaceholder}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                onChange={(event) => {
                  setName(event.target.value);
                  invalidate();
                }}
              />
            </label>
            <label className="grid gap-1.5 text-xs font-medium">
              <span>{copy.description}</span>
              <Textarea
                aria-label={copy.description}
                className="min-h-36 resize-y text-xs"
                value={description}
                placeholder={copy.descriptionPlaceholder}
                onChange={(event) => {
                  setDescription(event.target.value);
                  invalidate();
                }}
              />
            </label>
            <div className="text-muted-foreground space-y-2 text-xs">
              <p className="flex items-start gap-2 text-emerald-700 dark:text-emerald-300">
                <ShieldCheck className="mt-0.5 size-4 shrink-0" />
                {copy.privacy}
              </p>
              <p>{copy.strictBoundary}</p>
              <p>{copy.schemaBoundary}</p>
              <p>{copy.scope}</p>
            </div>
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">{copy.schema}</CardTitle>
          </CardHeader>
          <CardContent>
            <Textarea
              aria-label={copy.schema}
              className="min-h-[34rem] resize-y font-mono text-xs"
              value={schemaSource}
              placeholder={copy.schemaPlaceholder}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              onChange={(event) => {
                setSchemaSource(event.target.value);
                invalidate();
              }}
            />
          </CardContent>
        </Card>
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
                  {result.metrics.properties} {copy.properties}
                </span>
                <span className="text-muted-foreground">
                  {result.metrics.objectSchemas} {copy.objects}
                </span>
                <span className="text-muted-foreground">
                  {result.metrics.maximumDepth} {copy.depth}
                </span>
                <span className="text-muted-foreground">
                  {result.metrics.enumValues} {copy.enumValues}
                </span>
                <span className="text-muted-foreground">
                  {number.format(result.metrics.outputUtf8Bytes)}{" "}
                  {copy.outputBytes}
                </span>
              </>
            ) : null}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {!result ? (
            <ToolResultEmpty className="min-h-56 text-left">
              {mode === "structured-output" ? (
                <Braces className="size-8" />
              ) : (
                <Wrench className="size-8" />
              )}
              {copy.empty}
            </ToolResultEmpty>
          ) : (
            <>
              <pre
                className="max-h-[36rem] min-h-56 overflow-auto p-4 font-mono text-xs whitespace-pre-wrap"
                role="region"
                aria-label={copy.result}
                tabIndex={0}
              >
                {result.definitionJson}
              </pre>
              <div className="flex flex-wrap items-center gap-2 border-t p-3">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void copyText(result.definitionJson, locale)}
                >
                  <Clipboard />
                  {copy.copyDefinition}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    downloadText(
                      result.definitionJson,
                      definitionFileName,
                      "application/json;charset=utf-8",
                    );
                    toast.success(copy.downloaded);
                  }}
                >
                  <Download />
                  {copy.downloadDefinition}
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
                      "openai-definition-report.json",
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
