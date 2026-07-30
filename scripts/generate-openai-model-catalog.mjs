import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const sourcePath = resolve(root, "config/openai-model-catalog.source.json");
const outputPath = resolve(
  root,
  "src/lib/tools/ai-development/openai-model-catalog.generated.json",
);
const expectedModelIds = ["gpt-5.6-sol", "gpt-5.6-terra", "gpt-5.6-luna"];

function invariant(condition, message) {
  if (!condition) throw new Error(message);
}

function isRecord(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function positiveNumber(value, path) {
  invariant(
    typeof value === "number" && Number.isFinite(value) && value > 0,
    `${path} must be a positive finite number.`,
  );
  return value;
}

function officialDocsUrl(value, path) {
  invariant(
    typeof value === "string" &&
      value.startsWith("https://developers.openai.com/"),
    `${path} must use developers.openai.com.`,
  );
  return value;
}

export function canonicalizeOpenAiModelCatalog(value) {
  invariant(isRecord(value), "Catalog must be an object.");
  invariant(value.schemaVersion === 1, "schemaVersion must be 1.");
  invariant(value.provider === "openai", "provider must be openai.");
  invariant(
    typeof value.asOf === "string" &&
      /^\d{4}-\d{2}-\d{2}$/u.test(value.asOf) &&
      !Number.isNaN(Date.parse(`${value.asOf}T00:00:00Z`)),
    "asOf must be a valid YYYY-MM-DD date.",
  );
  invariant(value.currency === "USD", "currency must be USD.");
  invariant(
    value.priceUnitTokens === 1_000_000,
    "priceUnitTokens must be 1,000,000.",
  );
  invariant(isRecord(value.sources), "sources must be an object.");
  invariant(
    Array.isArray(value.sources.models) && value.sources.models.length === 3,
    "sources.models must contain three official model pages.",
  );
  const sources = {
    tokenCounting: officialDocsUrl(
      value.sources.tokenCounting,
      "sources.tokenCounting",
    ),
    models: value.sources.models.map((source, index) =>
      officialDocsUrl(source, `sources.models[${index}]`),
    ),
  };

  invariant(isRecord(value.tokenizer), "tokenizer must be an object.");
  invariant(
    value.tokenizer.package === "@dqbd/tiktoken" &&
      value.tokenizer.version === "1.0.22" &&
      value.tokenizer.encoding === "o200k_base" &&
      value.tokenizer.scope === "plain-text-only" &&
      value.tokenizer.exactRequestCounting === "openai-input-token-count-api" &&
      value.tokenizer.unknownModel === "reject",
    "tokenizer contract does not match the approved versioned policy.",
  );

  invariant(
    Array.isArray(value.models) && value.models.length === 3,
    "models must contain the approved GPT-5.6 tiers.",
  );
  const seen = new Set();
  const models = value.models.map((model, index) => {
    const path = `models[${index}]`;
    invariant(isRecord(model), `${path} must be an object.`);
    invariant(
      model.id === expectedModelIds[index],
      `${path}.id must preserve the approved model order.`,
    );
    invariant(!seen.has(model.id), `${path}.id must be unique.`);
    seen.add(model.id);
    invariant(
      typeof model.label === "string" && model.label.length > 0,
      `${path}.label is required.`,
    );
    const contextWindow = positiveNumber(
      model.contextWindow,
      `${path}.contextWindow`,
    );
    const maxOutputTokens = positiveNumber(
      model.maxOutputTokens,
      `${path}.maxOutputTokens`,
    );
    invariant(
      maxOutputTokens < contextWindow,
      `${path}.maxOutputTokens must be below the context window.`,
    );
    invariant(isRecord(model.pricing), `${path}.pricing must be an object.`);
    invariant(
      isRecord(model.pricing.longContext),
      `${path}.pricing.longContext must be an object.`,
    );
    const pricing = {
      input: positiveNumber(model.pricing.input, `${path}.pricing.input`),
      cachedInput: positiveNumber(
        model.pricing.cachedInput,
        `${path}.pricing.cachedInput`,
      ),
      output: positiveNumber(model.pricing.output, `${path}.pricing.output`),
      cacheWriteMultiplier: positiveNumber(
        model.pricing.cacheWriteMultiplier,
        `${path}.pricing.cacheWriteMultiplier`,
      ),
      longContext: {
        inputThresholdExclusive: positiveNumber(
          model.pricing.longContext.inputThresholdExclusive,
          `${path}.pricing.longContext.inputThresholdExclusive`,
        ),
        inputMultiplier: positiveNumber(
          model.pricing.longContext.inputMultiplier,
          `${path}.pricing.longContext.inputMultiplier`,
        ),
        outputMultiplier: positiveNumber(
          model.pricing.longContext.outputMultiplier,
          `${path}.pricing.longContext.outputMultiplier`,
        ),
      },
    };
    invariant(
      pricing.cachedInput <= pricing.input,
      `${path}.pricing.cachedInput must not exceed input pricing.`,
    );
    invariant(
      pricing.longContext.inputThresholdExclusive < contextWindow,
      `${path}.pricing.longContext threshold must be below the context window.`,
    );
    return {
      id: model.id,
      label: model.label,
      contextWindow,
      maxOutputTokens,
      pricing,
    };
  });

  return {
    schemaVersion: 1,
    provider: "openai",
    asOf: value.asOf,
    currency: "USD",
    priceUnitTokens: 1_000_000,
    sources,
    tokenizer: {
      package: "@dqbd/tiktoken",
      version: "1.0.22",
      encoding: "o200k_base",
      scope: "plain-text-only",
      exactRequestCounting: "openai-input-token-count-api",
      unknownModel: "reject",
    },
    models,
  };
}

export function generateOpenAiModelCatalog() {
  const source = JSON.parse(readFileSync(sourcePath, "utf8"));
  const catalog = canonicalizeOpenAiModelCatalog(source);
  writeFileSync(outputPath, `${JSON.stringify(catalog, null, 2)}\n`);
  return catalog;
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  generateOpenAiModelCatalog();
}
