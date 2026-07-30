"use client";

import {
  Calculator,
  Clipboard,
  Download,
  Eraser,
  Play,
  ShieldCheck,
} from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Locale } from "@/lib/i18n/config";
import { openAiModelCatalog } from "@/lib/tools/ai-development/catalog";
import { executeTokenCostEstimator } from "@/lib/tools/ai-development/token-cost";
import type {
  TokenCostModelSelection,
  TokenCostResult,
} from "@/lib/tools/ai-development/token-cost-types";
import type { ToolError } from "@/lib/tools/types";
import { copyText, downloadText } from "../text/text-tool-shared";

interface TokenInputs {
  uncachedInputTokens: string;
  cachedInputTokens: string;
  cacheWriteInputTokens: string;
  outputTokens: string;
}

const initialInputs: TokenInputs = {
  uncachedInputTokens: "100000",
  cachedInputTokens: "100000",
  cacheWriteInputTokens: "50000",
  outputTokens: "10000",
};

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    inputTitle: zh ? "Token 用量" : "Token usage",
    inputDescription: zh
      ? "输入四类 Token 数，并使用版本化离线目录估算费用。"
      : "Enter four token buckets and estimate cost from the versioned offline catalog.",
    model: zh ? "模型" : "Model",
    compareAll: zh ? "比较全部 GPT-5.6 模型" : "Compare all GPT-5.6 models",
    uncachedInput: zh ? "非缓存输入 Token" : "Uncached input tokens",
    cachedInput: zh ? "缓存读取 Token" : "Cached-read tokens",
    cacheWrite: zh ? "缓存写入 Token" : "Cache-write tokens",
    output: zh ? "输出 Token" : "Output tokens",
    estimate: zh ? "估算成本" : "Estimate cost",
    clear: zh ? "清空" : "Clear",
    privacy: zh
      ? "工具只接受计数，不接受 Prompt；计数和报告仅保留在当前页面内存，不进入历史或工作区。"
      : "The tool accepts counts, not prompts. Counts and reports stay only in page memory, with no history or workspace persistence.",
    cacheBoundary: zh
      ? "缓存写入费率 = 普通输入费率 × 1.25；缓存读取使用目录中的独立费率。"
      : "Cache-write rate equals the regular input rate × 1.25; cached reads use the catalog's separate rate.",
    longBoundary: zh
      ? "三类输入合计超过 272,000 Token 时，全部输入费率 × 2，输出费率 × 1.5。"
      : "When the three input buckets total more than 272,000 tokens, all input rates are × 2 and output is × 1.5.",
    estimateBoundary: zh
      ? "这是基于离线快照的确定性估算，不是账单；不含服务层级、Batch、其他模态、税费或平台舍入。"
      : "This is a deterministic offline snapshot estimate, not a bill. It excludes service tiers, Batch, other modalities, taxes, and platform rounding.",
    resultTitle: zh ? "成本估算" : "Cost estimates",
    resultDescription: zh
      ? "金额固定为 8 位小数；费率单位为 USD / 百万 Token。"
      : "Amounts use fixed 8-decimal precision; rates are USD per million tokens.",
    empty: zh
      ? "输入 Token 数并开始估算。"
      : "Enter token counts and estimate.",
    totalInput: zh ? "输入合计" : "Total input",
    totalTokens: zh ? "Token 合计" : "Total tokens",
    catalogAsOf: zh ? "目录日期" : "Catalog as of",
    longContext: zh ? "长上下文费率" : "Long-context rate",
    standardContext: zh ? "标准费率" : "Standard rate",
    estimatedTotal: zh ? "估算合计" : "Estimated total",
    rates: zh ? "有效费率" : "Effective rates",
    costs: zh ? "逐项金额" : "Cost breakdown",
    copyJson: zh ? "复制 JSON" : "Copy JSON",
    downloadJson: zh ? "下载 JSON" : "Download JSON",
    copyCsv: zh ? "复制 CSV" : "Copy CSV",
    downloadCsv: zh ? "下载 CSV" : "Download CSV",
    downloaded: zh ? "已开始下载" : "Download started",
  };
}

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  if (error.path === "model") return "请选择版本化目录中的模型。";
  if (error.code === "EMPTY_INPUT") return "请至少输入一项 Token 数。";
  if (error.code === "INVALID_INPUT") return "Token 数必须是非负安全整数。";
  if (error.path === "outputTokens") return "输出 Token 超过模型上限。";
  if (error.path === "totalTokens")
    return "输入与输出 Token 合计超过模型上下文或安全整数范围。";
  return "无法按当前目录估算 Token 成本。";
}

function toNumber(value: string) {
  return value.trim() === "" ? 0 : Number(value);
}

export function TokenCostEstimator({ locale }: { locale: Locale }) {
  const copy = copyFor(locale);
  const [model, setModel] = React.useState<TokenCostModelSelection>("all");
  const [inputs, setInputs] = React.useState<TokenInputs>(initialInputs);
  const [result, setResult] = React.useState<TokenCostResult | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  function invalidate() {
    setResult(null);
    setError(null);
  }

  function setInput(field: keyof TokenInputs, value: string) {
    setInputs((current) => ({ ...current, [field]: value }));
    invalidate();
  }

  function estimate() {
    const next = executeTokenCostEstimator({
      model,
      uncachedInputTokens: toNumber(inputs.uncachedInputTokens),
      cachedInputTokens: toNumber(inputs.cachedInputTokens),
      cacheWriteInputTokens: toNumber(inputs.cacheWriteInputTokens),
      outputTokens: toNumber(inputs.outputTokens),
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
    setInputs({
      uncachedInputTokens: "",
      cachedInputTokens: "",
      cacheWriteInputTokens: "",
      outputTokens: "",
    });
    invalidate();
  }

  const number = new Intl.NumberFormat(locale === "zh" ? "zh-CN" : "en");
  const fields: {
    key: keyof TokenInputs;
    label: string;
  }[] = [
    { key: "uncachedInputTokens", label: copy.uncachedInput },
    { key: "cachedInputTokens", label: copy.cachedInput },
    { key: "cacheWriteInputTokens", label: copy.cacheWrite },
    { key: "outputTokens", label: copy.output },
  ];

  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(20rem,0.72fr)_minmax(0,1.28fr)]">
      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>{copy.inputTitle}</CardTitle>
          <CardDescription>{copy.inputDescription}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <label className="grid gap-1.5 text-sm font-medium">
            <span>{copy.model}</span>
            <Select
              value={model}
              onValueChange={(value) => {
                setModel(value as TokenCostModelSelection);
                invalidate();
              }}
            >
              <SelectTrigger aria-label={copy.model} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{copy.compareAll}</SelectItem>
                {openAiModelCatalog.models.map((item) => (
                  <SelectItem key={item.id} value={item.id}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            {fields.map((field) => (
              <label
                key={field.key}
                className="grid gap-1.5 text-sm font-medium"
              >
                <span>{field.label}</span>
                <Input
                  aria-label={field.label}
                  value={inputs[field.key]}
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="0"
                  onChange={(event) => setInput(field.key, event.target.value)}
                />
              </label>
            ))}
          </div>

          {error ? (
            <p className="text-destructive text-sm" role="alert">
              {error}
            </p>
          ) : null}

          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={estimate}>
              <Play />
              {copy.estimate}
            </Button>
            <Button type="button" variant="ghost" onClick={clear}>
              <Eraser />
              {copy.clear}
            </Button>
          </div>

          <div className="text-muted-foreground space-y-2 text-xs">
            <p className="flex items-start gap-2 text-emerald-700 dark:text-emerald-300">
              <ShieldCheck className="mt-0.5 size-4 shrink-0" />
              {copy.privacy}
            </p>
            <p>{copy.cacheBoundary}</p>
            <p>{copy.longBoundary}</p>
            <p>{copy.estimateBoundary}</p>
          </div>
        </CardContent>
      </Card>

      <Card className="min-w-0">
        <CardHeader>
          <CardTitle className="flex flex-wrap items-center gap-2">
            <span>{copy.resultTitle}</span>
            {result ? (
              <>
                <Badge variant="secondary">
                  {number.format(result.counts.totalInput)} {copy.totalInput}
                </Badge>
                <Badge variant="secondary">
                  {number.format(result.counts.total)} {copy.totalTokens}
                </Badge>
              </>
            ) : null}
          </CardTitle>
          <CardDescription>{copy.resultDescription}</CardDescription>
        </CardHeader>
        <CardContent>
          {!result ? (
            <div className="text-muted-foreground flex min-h-72 flex-col items-center justify-center gap-2 text-sm">
              <Calculator className="size-8" />
              {copy.empty}
            </div>
          ) : (
            <div
              className="space-y-4"
              role="region"
              aria-label={copy.resultTitle}
              tabIndex={0}
            >
              <p className="text-muted-foreground text-xs">
                {copy.catalogAsOf}: {result.catalogAsOf}
              </p>
              <div className="grid gap-3 xl:grid-cols-2">
                {result.estimates.map((estimate) => (
                  <section
                    key={estimate.modelId}
                    className="bg-muted/35 min-w-0 rounded-lg border p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="font-semibold">{estimate.modelLabel}</h3>
                        <p className="text-muted-foreground font-mono text-xs">
                          {estimate.modelId}
                        </p>
                      </div>
                      <Badge
                        variant={
                          estimate.longContextApplied ? "default" : "secondary"
                        }
                      >
                        {estimate.longContextApplied
                          ? copy.longContext
                          : copy.standardContext}
                      </Badge>
                    </div>
                    <div className="mt-4">
                      <p className="text-muted-foreground text-xs">
                        {copy.estimatedTotal}
                      </p>
                      <p className="font-mono text-xl font-semibold">
                        USD {estimate.estimatedCostUsd.total}
                      </p>
                    </div>
                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      <div>
                        <p className="mb-1 text-xs font-medium">{copy.rates}</p>
                        <dl className="text-muted-foreground grid gap-1 font-mono text-xs">
                          <div className="flex justify-between gap-2">
                            <dt>{copy.uncachedInput}</dt>
                            <dd>
                              {
                                estimate.effectiveRatesUsdPerMillionTokens
                                  .uncachedInput
                              }
                            </dd>
                          </div>
                          <div className="flex justify-between gap-2">
                            <dt>{copy.cachedInput}</dt>
                            <dd>
                              {
                                estimate.effectiveRatesUsdPerMillionTokens
                                  .cachedInput
                              }
                            </dd>
                          </div>
                          <div className="flex justify-between gap-2">
                            <dt>{copy.cacheWrite}</dt>
                            <dd>
                              {
                                estimate.effectiveRatesUsdPerMillionTokens
                                  .cacheWriteInput
                              }
                            </dd>
                          </div>
                          <div className="flex justify-between gap-2">
                            <dt>{copy.output}</dt>
                            <dd>
                              {
                                estimate.effectiveRatesUsdPerMillionTokens
                                  .output
                              }
                            </dd>
                          </div>
                        </dl>
                      </div>
                      <div>
                        <p className="mb-1 text-xs font-medium">{copy.costs}</p>
                        <dl className="text-muted-foreground grid gap-1 font-mono text-xs">
                          <div className="flex justify-between gap-2">
                            <dt>{copy.uncachedInput}</dt>
                            <dd>{estimate.estimatedCostUsd.uncachedInput}</dd>
                          </div>
                          <div className="flex justify-between gap-2">
                            <dt>{copy.cachedInput}</dt>
                            <dd>{estimate.estimatedCostUsd.cachedInput}</dd>
                          </div>
                          <div className="flex justify-between gap-2">
                            <dt>{copy.cacheWrite}</dt>
                            <dd>{estimate.estimatedCostUsd.cacheWriteInput}</dd>
                          </div>
                          <div className="flex justify-between gap-2">
                            <dt>{copy.output}</dt>
                            <dd>{estimate.estimatedCostUsd.output}</dd>
                          </div>
                        </dl>
                      </div>
                    </div>
                  </section>
                ))}
              </div>
              <div className="flex flex-wrap gap-2 border-t pt-4">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void copyText(result.reportJson, locale)}
                >
                  <Clipboard />
                  {copy.copyJson}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    downloadText(
                      result.reportJson,
                      "token-cost-estimate.json",
                      "application/json;charset=utf-8",
                    );
                    toast.success(copy.downloaded);
                  }}
                >
                  <Download />
                  {copy.downloadJson}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void copyText(result.reportCsv, locale)}
                >
                  <Clipboard />
                  {copy.copyCsv}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    downloadText(
                      result.reportCsv,
                      "token-cost-estimate.csv",
                      "text/csv;charset=utf-8",
                    );
                    toast.success(copy.downloaded);
                  }}
                >
                  <Download />
                  {copy.downloadCsv}
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
