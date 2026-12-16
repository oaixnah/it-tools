import { JSONRepairError, jsonrepair } from "jsonrepair";

import type { SharedError, SharedErrorCode, SharedResult } from "./result";

export type JsonValue =
  null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };

export type JsonPrimitiveOperation =
  "format" | "minify" | "validate" | "sort" | "repair";

export interface JsonTransformOutput {
  text?: string;
  format: "json";
  fileName: string;
  mimeType: string;
  jsonValue?: JsonValue;
  warnings?: { code: string; message: string; path?: string }[];
}

type JsonObject = { [key: string]: JsonValue };

function createJsonObject(): JsonObject {
  return Object.create(null) as JsonObject;
}

function positionToLocation(text: string, position: number) {
  const before = text.slice(0, position);
  const lines = before.split("\n");
  return { line: lines.length, column: (lines.at(-1)?.length ?? 0) + 1 };
}

function failure(
  code: SharedErrorCode,
  message: string,
  location?: SharedError["location"],
): { ok: false; error: SharedError } {
  return { ok: false, error: { code, message, location } };
}

export function parseJsonText(text: string): SharedResult<JsonValue> {
  try {
    return { ok: true, value: JSON.parse(text) as JsonValue };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid JSON.";
    const positionMatch = /position\s+(\d+)/i.exec(message);
    const lineColumnMatch = /line\s+(\d+)\s+column\s+(\d+)/i.exec(message);
    const tokenMatch = /unexpected token ['"]([^'"]+)['"]/i.exec(message);
    const tokenPosition = tokenMatch ? text.indexOf(tokenMatch[1]) : -1;
    const location = lineColumnMatch
      ? { line: Number(lineColumnMatch[1]), column: Number(lineColumnMatch[2]) }
      : positionMatch
        ? positionToLocation(text, Number(positionMatch[1]))
        : tokenPosition >= 0
          ? positionToLocation(text, tokenPosition)
          : /unexpected end/i.test(message)
            ? positionToLocation(text, text.length)
            : undefined;
    return failure("INVALID_INPUT", message, location);
  }
}

export function sortJsonKeys(value: JsonValue): JsonValue {
  if (Array.isArray(value)) {
    return value.map(sortJsonKeys);
  }

  if (value !== null && typeof value === "object") {
    const sorted = createJsonObject();
    for (const key of Object.keys(value).sort()) {
      sorted[key] = sortJsonKeys(value[key]);
    }
    return sorted;
  }

  return value;
}

export function repairJsonText(text: string): SharedResult<JsonValue> {
  try {
    const repaired = jsonrepair(text);
    return parseJsonText(repaired);
  } catch (error) {
    if (error instanceof JSONRepairError) {
      return failure(
        "INVALID_INPUT",
        error.message,
        positionToLocation(text, error.position),
      );
    }
    throw error;
  }
}

function output(text?: string, jsonValue?: JsonValue): JsonTransformOutput {
  return {
    text,
    format: "json",
    fileName: "formatted.json",
    mimeType: "application/json",
    ...(jsonValue !== undefined ? { jsonValue } : {}),
  };
}

export function transformJsonData(input: {
  text: string;
  operation: JsonPrimitiveOperation;
}): SharedResult<JsonTransformOutput> {
  if (input.text.includes("\0")) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: "The input appears to contain binary data.",
      },
    };
  }
  if (!input.text.trim()) {
    return {
      ok: false,
      error: { code: "EMPTY_INPUT", message: "Input is empty." },
    };
  }

  if (input.operation === "repair") {
    const repaired = repairJsonText(input.text);
    if (!repaired.ok) return repaired;
    return {
      ok: true,
      value: output(JSON.stringify(repaired.value, null, 2), repaired.value),
    };
  }

  const parsed = parseJsonText(input.text);
  if (!parsed.ok) return parsed;

  switch (input.operation) {
    case "validate":
      return { ok: true, value: output() };
    case "minify":
      return {
        ok: true,
        value: output(JSON.stringify(parsed.value), parsed.value),
      };
    case "sort": {
      const sorted = sortJsonKeys(parsed.value);
      return {
        ok: true,
        value: output(JSON.stringify(sorted, null, 2), sorted),
      };
    }
    case "format":
      return {
        ok: true,
        value: output(JSON.stringify(parsed.value, null, 2), parsed.value),
      };
  }
}
