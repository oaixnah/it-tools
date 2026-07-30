import generatedCatalog from "./openai-model-catalog.generated.json";
import type {
  OpenAiModelCatalog,
  OpenAiModelId,
  OpenAiTextModel,
} from "./types";

export const openAiModelCatalog =
  generatedCatalog as unknown as OpenAiModelCatalog;

export function getOpenAiTextModel(modelId: OpenAiModelId): OpenAiTextModel {
  const model = openAiModelCatalog.models.find(({ id }) => id === modelId);
  if (!model) throw new Error(`Unsupported OpenAI model: ${modelId}`);
  return model;
}

export function isOpenAiModelId(value: string): value is OpenAiModelId {
  return openAiModelCatalog.models.some(({ id }) => id === value);
}
