import { describe, expect, it } from "vitest";

import { executeTokenCostEstimator } from "./token-cost";
import type { TokenCostRequest } from "./token-cost-types";

function request(overrides: Partial<TokenCostRequest> = {}): TokenCostRequest {
  return {
    model: "gpt-5.6-terra",
    uncachedInputTokens: 100_000,
    cachedInputTokens: 100_000,
    cacheWriteInputTokens: 50_000,
    outputTokens: 10_000,
    ...overrides,
  };
}

describe("Token Cost Estimator", () => {
  it("prices every token bucket with fixed precision", () => {
    const result = executeTokenCostEstimator(request());

    expect(result).toEqual({
      ok: true,
      value: expect.objectContaining({
        catalogAsOf: "2026-07-30",
        currency: "USD",
        counts: {
          uncachedInput: 100_000,
          cachedInput: 100_000,
          cacheWriteInput: 50_000,
          output: 10_000,
          totalInput: 250_000,
          total: 260_000,
        },
        estimates: [
          expect.objectContaining({
            modelId: "gpt-5.6-terra",
            longContextApplied: false,
            effectiveRatesUsdPerMillionTokens: {
              uncachedInput: 2.5,
              cachedInput: 0.25,
              cacheWriteInput: 3.125,
              output: 15,
            },
            estimatedCostUsd: {
              uncachedInput: "0.25000000",
              cachedInput: "0.02500000",
              cacheWriteInput: "0.15625000",
              output: "0.15000000",
              total: "0.58125000",
            },
          }),
        ],
      }),
    });
  });

  it("applies long-context rates only above the total-input threshold", () => {
    const boundary = executeTokenCostEstimator(
      request({
        model: "gpt-5.6-luna",
        uncachedInputTokens: 272_000,
        cachedInputTokens: 0,
        cacheWriteInputTokens: 0,
        outputTokens: 1_000,
      }),
    );
    const above = executeTokenCostEstimator(
      request({
        model: "gpt-5.6-luna",
        uncachedInputTokens: 100_000,
        cachedInputTokens: 100_000,
        cacheWriteInputTokens: 72_001,
        outputTokens: 1_000,
      }),
    );

    expect(boundary.ok && boundary.value.estimates[0]).toMatchObject({
      longContextApplied: false,
      estimatedCostUsd: { total: "0.27800000" },
    });
    expect(above.ok && above.value.estimates[0]).toMatchObject({
      longContextApplied: true,
      effectiveRatesUsdPerMillionTokens: {
        uncachedInput: 2,
        cachedInput: 0.2,
        cacheWriteInput: 2.5,
        output: 9,
      },
      estimatedCostUsd: {
        uncachedInput: "0.20000000",
        cachedInput: "0.02000000",
        cacheWriteInput: "0.18000250",
        output: "0.00900000",
        total: "0.40900250",
      },
    });
  });

  it("compares all catalog models in stable order", () => {
    const result = executeTokenCostEstimator(
      request({
        model: "all",
        uncachedInputTokens: 1_000,
        cachedInputTokens: 0,
        cacheWriteInputTokens: 0,
        outputTokens: 0,
      }),
    );

    expect(
      result.ok && result.value.estimates.map(({ modelId }) => modelId),
    ).toEqual(["gpt-5.6-sol", "gpt-5.6-terra", "gpt-5.6-luna"]);
    expect(
      result.ok &&
        result.value.estimates.map(
          ({ estimatedCostUsd }) => estimatedCostUsd.total,
        ),
    ).toEqual(["0.00500000", "0.00250000", "0.00100000"]);
  });

  it("exports deterministic content-free JSON and CSV reports", () => {
    const first = executeTokenCostEstimator(request({ model: "all" }));
    const second = executeTokenCostEstimator(request({ model: "all" }));

    expect(first).toEqual(second);
    expect(first.ok && first.value.reportJson).toContain(
      '"businessContentIncluded": false',
    );
    expect(first.ok && first.value.reportCsv).toContain(
      "model_id,model_label,catalog_as_of",
    );
    expect(first.ok && first.value.reportCsv.split("\n")).toHaveLength(4);
  });

  it.each([
    [
      "unknown model",
      request({ model: "gpt-unknown" }),
      "UNSUPPORTED_VALUE",
      "model",
    ],
    [
      "negative count",
      request({ cachedInputTokens: -1 }),
      "INVALID_INPUT",
      "cachedInputTokens",
    ],
    [
      "fractional count",
      request({ outputTokens: 1.5 }),
      "INVALID_INPUT",
      "outputTokens",
    ],
    [
      "unsafe count",
      request({ uncachedInputTokens: Number.MAX_SAFE_INTEGER + 1 }),
      "INVALID_INPUT",
      "uncachedInputTokens",
    ],
    [
      "empty estimate",
      request({
        uncachedInputTokens: 0,
        cachedInputTokens: 0,
        cacheWriteInputTokens: 0,
        outputTokens: 0,
      }),
      "EMPTY_INPUT",
      "tokens",
    ],
    [
      "output limit",
      request({ outputTokens: 128_001 }),
      "LIMIT_EXCEEDED",
      "outputTokens",
    ],
    [
      "context limit",
      request({
        uncachedInputTokens: 950_000,
        cachedInputTokens: 0,
        cacheWriteInputTokens: 0,
        outputTokens: 110_000,
      }),
      "LIMIT_EXCEEDED",
      "totalTokens",
    ],
  ])("rejects %s", (_label, input, code, path) => {
    expect(executeTokenCostEstimator(input)).toEqual({
      ok: false,
      error: expect.objectContaining({ code, path }),
    });
  });
});
