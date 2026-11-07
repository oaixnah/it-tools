import type { ToolError, ToolExecutionResult } from "../types";
import {
  openAiDefinitionMaxDepth,
  openAiDefinitionMaxDescriptionCharacters,
  openAiDefinitionMaxEnumValues,
  openAiDefinitionMaxProperties,
  openAiDefinitionMaxStringCharacters,
  openAiDefinitionMaxUtf8Bytes,
  type OpenAiDefinitionRequest,
  type OpenAiDefinitionResult,
} from "./openai-definition-types";

const namePattern = /^[A-Za-z0-9_-]{1,64}$/u;
const supportedTypes = new Set([
  "string",
  "number",
  "boolean",
  "integer",
  "object",
  "array",
  "null",
]);
const supportedFormats = new Set([
  "date-time",
  "time",
  "date",
  "duration",
  "email",
  "hostname",
  "ipv4",
  "ipv6",
  "uuid",
]);
const supportedKeywords = new Set([
  "$defs",
  "$ref",
  "additionalProperties",
  "anyOf",
  "const",
  "description",
  "enum",
  "exclusiveMaximum",
  "exclusiveMinimum",
  "format",
  "items",
  "maximum",
  "maxItems",
  "minimum",
  "minItems",
  "multipleOf",
  "pattern",
  "properties",
  "required",
  "type",
]);
const encoder = new TextEncoder();

interface ValidationMetrics {
  properties: number;
  objectSchemas: number;
  maximumDepth: number;
  enumValues: number;
  stringCharacters: number;
}

function error(
  code: ToolError["code"],
  message: string,
  path?: string,
): ToolExecutionResult<OpenAiDefinitionResult> {
  return { ok: false, error: { code, message, path } };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function validateNumberKeyword(
  schema: Record<string, unknown>,
  key: string,
  path: string,
) {
  if (
    key in schema &&
    (typeof schema[key] !== "number" || !Number.isFinite(schema[key]))
  ) {
    return `${path}.${key} must be a finite number.`;
  }
  return null;
}

function validateSchemaNode(
  value: unknown,
  path: string,
  depth: number,
  metrics: ValidationMetrics,
): string | null {
  if (!isObject(value)) return `${path} must be a JSON Schema object.`;
  metrics.maximumDepth = Math.max(metrics.maximumDepth, depth);
  if (depth > openAiDefinitionMaxDepth) {
    return `${path} exceeds the 10-level nesting limit.`;
  }
  for (const key of Object.keys(value)) {
    if (!supportedKeywords.has(key)) {
      return `${path}.${key} is not supported by this strict OpenAI Schema contract.`;
    }
  }

  if ("$ref" in value) {
    if (
      typeof value.$ref !== "string" ||
      !/^#\/\$defs\/[^/]+$/u.test(value.$ref)
    ) {
      return `${path}.$ref must be a local #/$defs/ reference.`;
    }
  }

  let types: string[] = [];
  if ("type" in value) {
    types =
      typeof value.type === "string"
        ? [value.type]
        : Array.isArray(value.type) &&
            value.type.every((entry) => typeof entry === "string")
          ? value.type
          : [];
    if (
      !types.length ||
      new Set(types).size !== types.length ||
      types.some((type) => !supportedTypes.has(type))
    ) {
      return `${path}.type must contain unique supported JSON Schema types.`;
    }
    if (types.includes("null") && types.length === 1) {
      return `${path}.type cannot use null without another supported type.`;
    }
  } else if (!("$ref" in value) && !("anyOf" in value)) {
    return `${path}.type is required unless $ref or anyOf is used.`;
  }

  if ("description" in value && typeof value.description !== "string") {
    return `${path}.description must be a string.`;
  }
  if ("pattern" in value && typeof value.pattern !== "string") {
    return `${path}.pattern must be a string.`;
  }
  if (
    "format" in value &&
    (typeof value.format !== "string" || !supportedFormats.has(value.format))
  ) {
    return `${path}.format is not supported.`;
  }
  for (const key of [
    "multipleOf",
    "maximum",
    "exclusiveMaximum",
    "minimum",
    "exclusiveMinimum",
  ]) {
    const issue = validateNumberKeyword(value, key, path);
    if (issue) return issue;
  }
  for (const key of ["minItems", "maxItems"]) {
    if (
      key in value &&
      (!Number.isSafeInteger(value[key]) || (value[key] as number) < 0)
    ) {
      return `${path}.${key} must be a non-negative safe integer.`;
    }
  }
  if (
    typeof value.minItems === "number" &&
    typeof value.maxItems === "number" &&
    value.minItems > value.maxItems
  ) {
    return `${path}.minItems must not exceed maxItems.`;
  }

  if ("enum" in value) {
    if (!Array.isArray(value.enum) || !value.enum.length) {
      return `${path}.enum must be a non-empty array.`;
    }
    metrics.enumValues += value.enum.length;
    let enumStringCharacters = 0;
    for (const entry of value.enum) {
      if (
        entry !== null &&
        !["string", "number", "boolean"].includes(typeof entry)
      ) {
        return `${path}.enum contains an unsupported value.`;
      }
      if (typeof entry === "string") {
        metrics.stringCharacters += entry.length;
        enumStringCharacters += entry.length;
      }
    }
    if (value.enum.length > 250 && enumStringCharacters > 15_000) {
      return `${path}.enum exceeds the 15,000-character limit for large enums.`;
    }
  }
  if (
    "const" in value &&
    value.const !== null &&
    !["string", "number", "boolean"].includes(typeof value.const)
  ) {
    return `${path}.const contains an unsupported value.`;
  }
  if (typeof value.const === "string") {
    metrics.stringCharacters += value.const.length;
  }

  if ("anyOf" in value) {
    if (!Array.isArray(value.anyOf) || !value.anyOf.length) {
      return `${path}.anyOf must be a non-empty array.`;
    }
    for (const [index, branch] of value.anyOf.entries()) {
      const issue = validateSchemaNode(
        branch,
        `${path}.anyOf.${index}`,
        depth + 1,
        metrics,
      );
      if (issue) return issue;
    }
  }

  if (types.includes("object")) {
    metrics.objectSchemas += 1;
    if (!isObject(value.properties)) {
      return `${path}.properties must be an object.`;
    }
    if (value.additionalProperties !== false) {
      return `${path}.additionalProperties must be false in strict mode.`;
    }
    if (
      !Array.isArray(value.required) ||
      value.required.some((entry) => typeof entry !== "string") ||
      new Set(value.required).size !== value.required.length
    ) {
      return `${path}.required must be an array of unique property names.`;
    }
    const propertyNames = Object.keys(value.properties);
    const required = new Set(value.required as string[]);
    if (
      required.size !== propertyNames.length ||
      propertyNames.some((name) => !required.has(name))
    ) {
      return `${path}.required must include every property exactly once in strict mode.`;
    }
    metrics.properties += propertyNames.length;
    metrics.stringCharacters += propertyNames.reduce(
      (total, name) => total + name.length,
      0,
    );
    for (const propertyName of propertyNames) {
      const issue = validateSchemaNode(
        value.properties[propertyName],
        `${path}.properties.${propertyName}`,
        depth + 1,
        metrics,
      );
      if (issue) return issue;
    }
  } else if (
    "properties" in value ||
    "required" in value ||
    "additionalProperties" in value
  ) {
    return `${path} uses object keywords without type "object".`;
  }

  if (types.includes("array")) {
    if (!("items" in value)) return `${path}.items is required for arrays.`;
    const issue = validateSchemaNode(
      value.items,
      `${path}.items`,
      depth + 1,
      metrics,
    );
    if (issue) return issue;
  } else if ("items" in value) {
    return `${path}.items requires type "array".`;
  }

  if ("$defs" in value) {
    if (!isObject(value.$defs)) return `${path}.$defs must be an object.`;
    for (const [name, definition] of Object.entries(value.$defs)) {
      metrics.stringCharacters += name.length;
      const issue = validateSchemaNode(
        definition,
        `${path}.$defs.${name}`,
        depth + 1,
        metrics,
      );
      if (issue) return issue;
    }
  }

  if (metrics.properties > openAiDefinitionMaxProperties) {
    return `${path} exceeds the 5,000-property limit.`;
  }
  if (metrics.enumValues > openAiDefinitionMaxEnumValues) {
    return `${path} exceeds the 1,000-enum-value limit.`;
  }
  if (metrics.stringCharacters > openAiDefinitionMaxStringCharacters) {
    return `${path} exceeds the 120,000-character Schema string limit.`;
  }
  return null;
}

function validateReferences(schema: Record<string, unknown>) {
  const definitions = isObject(schema.$defs) ? schema.$defs : {};
  const stack: unknown[] = [schema];
  while (stack.length) {
    const current = stack.pop();
    if (!isObject(current)) continue;
    if (typeof current.$ref === "string") {
      const name = current.$ref.slice("#/$defs/".length);
      if (!Object.hasOwn(definitions, name)) {
        return `schema.$ref points to missing definition "${name}".`;
      }
    }
    if (isObject(current.properties)) {
      stack.push(...Object.values(current.properties));
    }
    if (Array.isArray(current.anyOf)) stack.push(...current.anyOf);
    if (isObject(current.items)) stack.push(current.items);
    if (isObject(current.$defs)) stack.push(...Object.values(current.$defs));
  }
  return null;
}

export function executeOpenAiDefinition(
  request: OpenAiDefinitionRequest,
): ToolExecutionResult<OpenAiDefinitionResult> {
  if (
    request.mode !== "structured-output" &&
    request.mode !== "function-tool"
  ) {
    return error(
      "UNSUPPORTED_VALUE",
      "Definition mode is not supported.",
      "mode",
    );
  }
  if (!namePattern.test(request.name)) {
    return error(
      "INVALID_INPUT",
      "Name must use 1–64 ASCII letters, digits, underscores, or hyphens.",
      "name",
    );
  }
  if (
    Array.from(request.description).length >
    openAiDefinitionMaxDescriptionCharacters
  ) {
    return error(
      "LIMIT_EXCEEDED",
      "Description must not exceed 1,024 characters.",
      "description",
    );
  }
  if (
    request.description.includes("\0") ||
    request.schemaSource.includes("\0")
  ) {
    return error(
      "INVALID_INPUT",
      "Description and Schema must not contain null bytes.",
      "schemaSource",
    );
  }
  const schemaUtf8Bytes = encoder.encode(request.schemaSource).length;
  if (schemaUtf8Bytes > openAiDefinitionMaxUtf8Bytes) {
    return error(
      "LIMIT_EXCEEDED",
      "JSON Schema must not exceed 1 MiB of UTF-8 data.",
      "schemaSource",
    );
  }
  if (!request.schemaSource.trim()) {
    return error("EMPTY_INPUT", "Enter a JSON Schema.", "schemaSource");
  }

  let schema: unknown;
  try {
    schema = JSON.parse(request.schemaSource);
  } catch {
    return error(
      "INVALID_INPUT",
      "JSON Schema must be valid strict JSON.",
      "schemaSource",
    );
  }
  if (!isObject(schema)) {
    return error(
      "INVALID_INPUT",
      "The JSON Schema root must be an object.",
      "schema",
    );
  }
  if (schema.type !== "object" || "anyOf" in schema) {
    return error(
      "UNSUPPORTED_VALUE",
      'Strict OpenAI Schemas require a root with type "object" and no root anyOf.',
      "schema",
    );
  }

  const metrics: ValidationMetrics = {
    properties: 0,
    objectSchemas: 0,
    maximumDepth: 0,
    enumValues: 0,
    stringCharacters: 0,
  };
  const issue = validateSchemaNode(schema, "schema", 1, metrics);
  if (issue) return error("UNSUPPORTED_VALUE", issue, "schema");
  const referenceIssue = validateReferences(schema);
  if (referenceIssue) {
    return error("UNSUPPORTED_VALUE", referenceIssue, "schema");
  }

  const definition =
    request.mode === "structured-output"
      ? {
          text: {
            format: {
              type: "json_schema",
              name: request.name,
              ...(request.description
                ? { description: request.description }
                : {}),
              strict: true,
              schema,
            },
          },
        }
      : {
          tools: [
            {
              type: "function",
              name: request.name,
              ...(request.description
                ? { description: request.description }
                : {}),
              parameters: schema,
              strict: true,
            },
          ],
        };
  const definitionJson = JSON.stringify(definition, null, 2);
  const outputUtf8Bytes = encoder.encode(definitionJson).length;
  const publicMetrics = {
    properties: metrics.properties,
    objectSchemas: metrics.objectSchemas,
    maximumDepth: metrics.maximumDepth,
    enumValues: metrics.enumValues,
    schemaUtf8Bytes,
    outputUtf8Bytes,
  };
  const reportJson = JSON.stringify(
    {
      version: 1,
      contentIncluded: false,
      mode: request.mode,
      endpoint: "responses",
      strict: true,
      metrics: publicMetrics,
      contract: {
        rootObject: true,
        allObjectPropertiesRequired: true,
        additionalProperties: false,
      },
    },
    null,
    2,
  );
  return {
    ok: true,
    value: {
      version: 1,
      mode: request.mode,
      definitionJson,
      reportJson,
      metrics: publicMetrics,
    },
  };
}
