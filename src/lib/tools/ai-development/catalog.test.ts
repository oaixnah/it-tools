import { describe, expect, it } from "vitest";

import sourceCatalog from "../../../../config/openai-model-catalog.source.json";
import { canonicalizeOpenAiModelCatalog } from "../../../../scripts/generate-openai-model-catalog.mjs";
import {
  getOpenAiTextModel,
  isOpenAiModelId,
  openAiModelCatalog,
} from "./catalog";

describe("OpenAI model catalog contract", () => {
  it("keeps the generated catalog canonical and current with its source", () => {
    expect(canonicalizeOpenAiModelCatalog(sourceCatalog)).toEqual(
      openAiModelCatalog,
    );
    expect(openAiModelCatalog).toMatchObject({
      schemaVersion: 1,
      provider: "openai",
      asOf: "2026-07-30",
      currency: "USD",
      priceUnitTokens: 1_000_000,
      tokenizer: {
        package: "@dqbd/tiktoken",
        version: "1.0.22",
        encoding: "o200k_base",
        scope: "plain-text-only",
        exactRequestCounting: "openai-input-token-count-api",
        unknownModel: "reject",
      },
    });
  });

  it("locks the concrete GPT-5.6 tiers and documented pricing dimensions", () => {
    expect(openAiModelCatalog.models).toEqual([
      expect.objectContaining({
        id: "gpt-5.6-sol",
        contextWindow: 1_050_000,
        maxOutputTokens: 128_000,
        pricing: expect.objectContaining({
          input: 5,
          cachedInput: 0.5,
          output: 30,
        }),
      }),
      expect.objectContaining({
        id: "gpt-5.6-terra",
        pricing: expect.objectContaining({
          input: 2.5,
          cachedInput: 0.25,
          output: 15,
        }),
      }),
      expect.objectContaining({
        id: "gpt-5.6-luna",
        pricing: expect.objectContaining({
          input: 1,
          cachedInput: 0.1,
          output: 6,
        }),
      }),
    ]);
    for (const model of openAiModelCatalog.models) {
      expect(model.pricing).toMatchObject({
        cacheWriteMultiplier: 1.25,
        longContext: {
          inputThresholdExclusive: 272_000,
          inputMultiplier: 2,
          outputMultiplier: 1.5,
        },
      });
    }
  });

  it("rejects unknown models instead of applying a silent tokenizer fallback", () => {
    expect(isOpenAiModelId("gpt-5.6-sol")).toBe(true);
    expect(isOpenAiModelId("gpt-unknown")).toBe(false);
    expect(() => getOpenAiTextModel("gpt-unknown" as "gpt-5.6-sol")).toThrow(
      "Unsupported OpenAI model",
    );
  });

  it("rejects duplicate, untrusted, and invalid catalog updates", () => {
    const duplicate = structuredClone(sourceCatalog);
    duplicate.models[1]!.id = "gpt-5.6-sol";
    expect(() => canonicalizeOpenAiModelCatalog(duplicate)).toThrow(
      "must preserve the approved model order",
    );

    const untrusted = structuredClone(sourceCatalog);
    untrusted.sources.models[0] = "https://example.com/model";
    expect(() => canonicalizeOpenAiModelCatalog(untrusted)).toThrow(
      "must use developers.openai.com",
    );

    const invalidPricing = structuredClone(sourceCatalog);
    invalidPricing.models[0]!.pricing.cachedInput = 50;
    expect(() => canonicalizeOpenAiModelCatalog(invalidPricing)).toThrow(
      "must not exceed input pricing",
    );
  });
});
