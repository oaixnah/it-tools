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
import {
  tokenCostEstimatorCopyFor,
  tokenCostEstimatorErrorCopyFor,
} from "@/lib/i18n/tool-copy/token-cost-estimator";
import { openAiModelCatalog } from "@/lib/tools/ai-development/catalog";
import { executeTokenCostEstimator } from "@/lib/tools/ai-development/token-cost";
import type {
  TokenCostModelSelection,
  TokenCostResult,
} from "@/lib/tools/ai-development/token-cost-types";
import type { ToolError } from "@/lib/tools/types";
import { copyText, downloadText } from "../text/text-tool-shared";
import { ToolErrorAlert, ToolResultEmpty } from "../tool-feedback-shared";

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

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  const errors = tokenCostEstimatorErrorCopyFor(locale);
  if (error.path === "model") return errors.model;
  if (error.code === "EMPTY_INPUT") return errors.emptyInput;
  if (error.code === "INVALID_INPUT") return errors.invalidInput;
  if (error.path === "outputTokens") return errors.outputTokens;
  if (error.path === "totalTokens") return errors.totalTokens;
  return errors.fallback;
}

function toNumber(value: string) {
  return value.trim() === "" ? 0 : Number(value);
}

export function TokenCostEstimator({ locale }: { locale: Locale }) {
  const copy = tokenCostEstimatorCopyFor(locale);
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
            <ToolErrorAlert variant="plain">{error}</ToolErrorAlert>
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
            <ToolResultEmpty className="min-h-72 text-left">
              <Calculator className="size-8" />
              {copy.empty}
            </ToolResultEmpty>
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
