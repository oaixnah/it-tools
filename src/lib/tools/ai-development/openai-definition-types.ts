import { aiDevelopmentMaxUtf8Bytes } from "./module-contract";

export const openAiDefinitionMaxUtf8Bytes = aiDevelopmentMaxUtf8Bytes;
export const openAiDefinitionMaxDescriptionCharacters = 1_024;
export const openAiDefinitionMaxProperties = 5_000;
export const openAiDefinitionMaxDepth = 10;
export const openAiDefinitionMaxStringCharacters = 120_000;
export const openAiDefinitionMaxEnumValues = 1_000;

export type OpenAiDefinitionMode = "structured-output" | "function-tool";

export interface OpenAiDefinitionRequest {
  mode: OpenAiDefinitionMode;
  name: string;
  description: string;
  schemaSource: string;
}

export interface OpenAiSchemaMetrics {
  properties: number;
  objectSchemas: number;
  maximumDepth: number;
  enumValues: number;
  schemaUtf8Bytes: number;
  outputUtf8Bytes: number;
}

export interface OpenAiDefinitionResult {
  version: 1;
  mode: OpenAiDefinitionMode;
  definitionJson: string;
  reportJson: string;
  metrics: OpenAiSchemaMetrics;
}
