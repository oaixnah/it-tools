import type { ToolError, ToolExecutionResult } from "../types";
import { isOpenAiModelId, openAiModelCatalog } from "./catalog";
import type {
  TokenCostAmounts,
  TokenCostEstimate,
  TokenCostRates,
  TokenCostRequest,
  TokenCostResult,
} from "./token-cost-types";

const tokenFields = [
  "uncachedInputTokens",
  "cachedInputTokens",
  "cacheWriteInputTokens",
  "outputTokens",
] as const;

function error(
  code: ToolError["code"],
  message: string,
  path?: string,
): ToolExecutionResult<TokenCostResult> {
  return { ok: false, error: { code, message, path } };
}

function fixedUsd(value: number) {
  return value.toFixed(8);
}

function csvCell(value: string | number | boolean) {
  const source = String(value);
  return /[",\r\n]/u.test(source)
    ? `"${source.replaceAll('"', '""')}"`
    : source;
}

function createCsv(
  counts: TokenCostResult["counts"],
  estimates: TokenCostEstimate[],
) {
  const headers = [
    "model_id",
    "model_label",
    "catalog_as_of",
    "currency",
    "price_unit_tokens",
    "uncached_input_tokens",
    "cached_input_tokens",
    "cache_write_input_tokens",
    "output_tokens",
    "total_input_tokens",
    "total_tokens",
    "long_context_applied",
    "uncached_input_rate",
    "cached_input_rate",
    "cache_write_input_rate",
    "output_rate",
    "uncached_input_cost_usd",
    "cached_input_cost_usd",
    "cache_write_input_cost_usd",
    "output_cost_usd",
    "total_cost_usd",
  ];
  const rows = estimates.map((estimate) => [
    estimate.modelId,
    estimate.modelLabel,
    openAiModelCatalog.asOf,
    openAiModelCatalog.currency,
    openAiModelCatalog.priceUnitTokens,
    counts.uncachedInput,
    counts.cachedInput,
    counts.cacheWriteInput,
    counts.output,
    counts.totalInput,
    counts.total,
    estimate.longContextApplied,
    estimate.effectiveRatesUsdPerMillionTokens.uncachedInput,
    estimate.effectiveRatesUsdPerMillionTokens.cachedInput,
    estimate.effectiveRatesUsdPerMillionTokens.cacheWriteInput,
    estimate.effectiveRatesUsdPerMillionTokens.output,
    estimate.estimatedCostUsd.uncachedInput,
    estimate.estimatedCostUsd.cachedInput,
    estimate.estimatedCostUsd.cacheWriteInput,
    estimate.estimatedCostUsd.output,
    estimate.estimatedCostUsd.total,
  ]);
  return [
    headers.join(","),
    ...rows.map((row) => row.map(csvCell).join(",")),
  ].join("\n");
}

export function executeTokenCostEstimator(
  request: TokenCostRequest,
): ToolExecutionResult<TokenCostResult> {
  if (request.model !== "all" && !isOpenAiModelId(request.model)) {
    return error(
      "UNSUPPORTED_VALUE",
      "Select a model from the versioned OpenAI catalog.",
      "model",
    );
  }

  for (const field of tokenFields) {
    const value = request[field];
    if (!Number.isSafeInteger(value) || value < 0) {
      return error(
        "INVALID_INPUT",
        "Token counts must be non-negative safe integers.",
        field,
      );
    }
  }

  const totalInput =
    request.uncachedInputTokens +
    request.cachedInputTokens +
    request.cacheWriteInputTokens;
  const total = totalInput + request.outputTokens;
  if (!Number.isSafeInteger(totalInput) || !Number.isSafeInteger(total)) {
    return error(
      "LIMIT_EXCEEDED",
      "Combined token counts exceed the safe integer range.",
      "totalTokens",
    );
  }
  if (total === 0) {
    return error("EMPTY_INPUT", "Enter at least one token count.", "tokens");
  }

  const models =
    request.model === "all"
      ? openAiModelCatalog.models
      : openAiModelCatalog.models.filter(({ id }) => id === request.model);
  const counts = {
    uncachedInput: request.uncachedInputTokens,
    cachedInput: request.cachedInputTokens,
    cacheWriteInput: request.cacheWriteInputTokens,
    output: request.outputTokens,
    totalInput,
    total,
  };
  const estimates: TokenCostEstimate[] = [];

  for (const model of models) {
    if (request.outputTokens > model.maxOutputTokens) {
      return error(
        "LIMIT_EXCEEDED",
        `${model.label} supports at most ${model.maxOutputTokens} output tokens.`,
        "outputTokens",
      );
    }
    if (total > model.contextWindow) {
      return error(
        "LIMIT_EXCEEDED",
        `${model.label} input and output exceed its ${model.contextWindow}-token context window.`,
        "totalTokens",
      );
    }

    const longContextApplied =
      totalInput > model.pricing.longContext.inputThresholdExclusive;
    const inputMultiplier = longContextApplied
      ? model.pricing.longContext.inputMultiplier
      : 1;
    const outputMultiplier = longContextApplied
      ? model.pricing.longContext.outputMultiplier
      : 1;
    const rates: TokenCostRates = {
      uncachedInput: model.pricing.input * inputMultiplier,
      cachedInput: model.pricing.cachedInput * inputMultiplier,
      cacheWriteInput:
        model.pricing.input *
        model.pricing.cacheWriteMultiplier *
        inputMultiplier,
      output: model.pricing.output * outputMultiplier,
    };
    const rawCosts = {
      uncachedInput:
        (counts.uncachedInput * rates.uncachedInput) /
        openAiModelCatalog.priceUnitTokens,
      cachedInput:
        (counts.cachedInput * rates.cachedInput) /
        openAiModelCatalog.priceUnitTokens,
      cacheWriteInput:
        (counts.cacheWriteInput * rates.cacheWriteInput) /
        openAiModelCatalog.priceUnitTokens,
      output:
        (counts.output * rates.output) / openAiModelCatalog.priceUnitTokens,
    };
    const amounts: TokenCostAmounts = {
      uncachedInput: fixedUsd(rawCosts.uncachedInput),
      cachedInput: fixedUsd(rawCosts.cachedInput),
      cacheWriteInput: fixedUsd(rawCosts.cacheWriteInput),
      output: fixedUsd(rawCosts.output),
      total: fixedUsd(
        rawCosts.uncachedInput +
          rawCosts.cachedInput +
          rawCosts.cacheWriteInput +
          rawCosts.output,
      ),
    };
    estimates.push({
      modelId: model.id,
      modelLabel: model.label,
      contextWindow: model.contextWindow,
      maxOutputTokens: model.maxOutputTokens,
      longContextApplied,
      effectiveRatesUsdPerMillionTokens: rates,
      estimatedCostUsd: amounts,
    });
  }

  const report = {
    version: 1 as const,
    businessContentIncluded: false,
    catalogAsOf: openAiModelCatalog.asOf,
    currency: openAiModelCatalog.currency,
    priceUnitTokens: openAiModelCatalog.priceUnitTokens,
    counts,
    estimates,
    contract: {
      cacheWriteRate: "input-rate-times-cache-write-multiplier",
      longContextThreshold: "exclusive-total-input-tokens",
      estimateOnly: true,
    },
  };
  const reportJson = JSON.stringify(report, null, 2);
  const reportCsv = createCsv(counts, estimates);

  return {
    ok: true,
    value: {
      version: 1,
      catalogAsOf: openAiModelCatalog.asOf,
      currency: openAiModelCatalog.currency,
      priceUnitTokens: openAiModelCatalog.priceUnitTokens,
      counts,
      estimates,
      reportJson,
      reportCsv,
    },
  };
}
