import { describe, expect, it } from "vitest";

import {
  getRelatedTools,
  getTool,
  getToolPrivacyCopy,
  hasToolCapability,
  toolCategories,
} from "../registry";
import { searchTools } from "../search";
import { openAiModelCatalog } from "./catalog";
import {
  aiDevelopmentMaxUtf8Bytes,
  aiDevelopmentWorkerTimeoutMs,
  aiDevelopmentWorkerUrl,
  promptDiffWorkerTimeoutMs,
} from "./module-contract";
import { executeOpenAiDefinition } from "./openai-definition";
import { openAiDefinitionMaxUtf8Bytes } from "./openai-definition-types";
import { executePromptDiff } from "./prompt-diff";
import { promptDiffMaxUtf8BytesPerSide } from "./prompt-diff-types";
import { executePromptVariableTemplate } from "./prompt-variable-template";
import {
  promptVariableMaxRenderedUtf8Bytes,
  promptVariableMaxUtf8Bytes,
} from "./prompt-variable-template-types";
import { executeTokenCostEstimator } from "./token-cost";
import { analyzePlainTextTokens } from "./tokenizer";
import { tokenizerMaxUtf8Bytes } from "./tokenizer-types";

const aiTools = [
  {
    slug: "llm-tokenizer",
    search: { en: "context window", zh: "Token 计数" },
    related: [
      "token-cost-estimator",
      "prompt-diff",
      "text-statistics",
      "unicode-inspector",
    ],
    capabilities: ["offline", "file-output", "progress", "cancel"],
  },
  {
    slug: "prompt-diff",
    search: { en: "prompt compare", zh: "提示词比较" },
    related: ["llm-tokenizer", "prompt-variable-template", "text-diff"],
    capabilities: ["offline", "file-output", "progress", "cancel"],
  },
  {
    slug: "prompt-variable-template",
    search: { en: "variable substitution", zh: "提示词模板" },
    related: ["openai-definition", "prompt-diff", "llm-tokenizer"],
    capabilities: ["offline", "file-output"],
  },
  {
    slug: "openai-definition",
    search: { en: "function calling", zh: "结构化输出" },
    related: [
      "token-cost-estimator",
      "prompt-variable-template",
      "llm-tokenizer",
    ],
    capabilities: ["offline", "file-output"],
  },
  {
    slug: "token-cost-estimator",
    search: { en: "long context pricing", zh: "Token 价格" },
    related: ["llm-tokenizer", "openai-definition"],
    capabilities: ["offline", "file-output"],
  },
] as const;

describe("AI development module contracts", () => {
  it("keeps the governed bilingual category", () => {
    expect(toolCategories["ai-development"].name).toEqual({
      zh: "AI 开发辅助",
      en: "AI development",
    });
  });

  it.each(aiTools)(
    "keeps $slug local, secret, offline, and zero-persistence",
    ({ slug, capabilities }) => {
      const tool = getTool(slug);
      expect(tool).toMatchObject({
        category: "ai-development",
        executionMode: "local",
        sensitivity: "secret",
        privacy: { retention: "none" },
        inputTypes: ["text"],
        outputTypes: ["text", "file"],
        capabilities,
        workspace: { ports: [], persistence: "disabled" },
      });
      expect(tool).toBeDefined();
      if (!tool) throw new Error(`Missing registered tool: ${slug}`);
      expect(hasToolCapability(tool, "history")).toBe(false);
      expect(getToolPrivacyCopy(tool, "en").workspace).toContain(
        "Drafts, presets, and execution history are unavailable",
      );
    },
  );

  it.each(aiTools)(
    "keeps $slug related and bilingually discoverable",
    ({ slug, search, related }) => {
      const tool = getTool(slug);
      expect(tool).toBeDefined();
      if (!tool) throw new Error(`Missing registered tool: ${slug}`);
      expect(getRelatedTools(tool).map((item) => item.slug)).toEqual(related);
      expect(searchTools(search.en, "en").map((item) => item.slug)).toContain(
        slug,
      );
      expect(searchTools(search.zh, "zh").map((item) => item.slug)).toContain(
        slug,
      );
    },
  );

  it("locks the shared input and worker ceilings", () => {
    expect(aiDevelopmentMaxUtf8Bytes).toBe(1024 * 1024);
    expect(tokenizerMaxUtf8Bytes).toBe(aiDevelopmentMaxUtf8Bytes);
    expect(promptDiffMaxUtf8BytesPerSide).toBe(aiDevelopmentMaxUtf8Bytes);
    expect(promptVariableMaxUtf8Bytes).toBe(aiDevelopmentMaxUtf8Bytes);
    expect(promptVariableMaxRenderedUtf8Bytes).toBe(aiDevelopmentMaxUtf8Bytes);
    expect(openAiDefinitionMaxUtf8Bytes).toBe(aiDevelopmentMaxUtf8Bytes);
    expect(aiDevelopmentWorkerUrl).toBe("/workers/ai-development.worker.js");
    expect(aiDevelopmentWorkerTimeoutMs).toBe(30_000);
    expect(promptDiffWorkerTimeoutMs).toBe(10_000);
  });

  it("keeps the approved offline catalog and pricing policy", () => {
    expect(openAiModelCatalog).toMatchObject({
      schemaVersion: 1,
      provider: "openai",
      currency: "USD",
      priceUnitTokens: 1_000_000,
      tokenizer: {
        package: "@dqbd/tiktoken",
        version: "1.0.22",
        encoding: "o200k_base",
        scope: "plain-text-only",
        unknownModel: "reject",
      },
    });
    expect(openAiModelCatalog.models.map(({ id }) => id)).toEqual([
      "gpt-5.6-sol",
      "gpt-5.6-terra",
      "gpt-5.6-luna",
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

  it("keeps exported reports free of business prompt content", () => {
    const marker = "PRIVATE_AI_MODULE_MARKER_7c93";
    const tokenizer = analyzePlainTextTokens(
      { text: marker, modelId: "gpt-5.6-luna" },
      () => 7,
    );
    const diff = executePromptDiff({
      task: "prompt-diff",
      left: marker,
      right: `${marker} revised`,
      granularity: "word",
      ignoreWhitespace: false,
      normalizeLineEndings: true,
    });
    const template = executePromptVariableTemplate({
      template: "Return {{secret}}.",
      variables: [{ name: "secret", value: marker }],
    });
    const definition = executeOpenAiDefinition({
      mode: "function-tool",
      name: "private_tool",
      description: marker,
      schemaSource: JSON.stringify({
        type: "object",
        properties: { value: { type: "string" } },
        required: ["value"],
        additionalProperties: false,
      }),
    });
    const cost = executeTokenCostEstimator({
      model: "all",
      uncachedInputTokens: 7,
      cachedInputTokens: 0,
      cacheWriteInputTokens: 0,
      outputTokens: 0,
    });

    expect(tokenizer.ok && JSON.stringify(tokenizer.value)).not.toContain(
      marker,
    );
    expect(diff.ok && diff.value.reportJson).not.toContain(marker);
    expect(template.ok && template.value.reportJson).not.toContain(marker);
    expect(definition.ok && definition.value.reportJson).not.toContain(marker);
    expect(cost.ok && cost.value.reportJson).not.toContain(marker);
  });
});
