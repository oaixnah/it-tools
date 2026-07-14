import { XMLBuilder, XMLParser, XMLValidator } from "fast-xml-parser";
import {
  parse as parseToml,
  stringify as stringifyToml,
  TomlError,
} from "smol-toml";
import {
  parseDocument,
  stringify as stringifyYaml,
  YAMLParseError,
} from "yaml";

import type { ToolError, ToolExecutionResult } from "@/lib/tools/types";
import type {
  DataFormat,
  DataTransformInput,
  DataTransformOutput,
  JsonValue,
} from "./types";

const fileMetadata: Record<
  DataFormat,
  { extension: string; mimeType: string }
> = {
  json: { extension: "json", mimeType: "application/json" },
  yaml: { extension: "yaml", mimeType: "application/yaml" },
  xml: { extension: "xml", mimeType: "application/xml" },
  toml: { extension: "toml", mimeType: "application/toml" },
};

const xmlParserOptions = {
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  textNodeName: "#text",
  parseTagValue: false,
  parseAttributeValue: false,
  processEntities: false,
  ignoreDeclaration: true,
  ignorePiTags: true,
  maxNestedTags: 100,
} as const;

class TransformFailure extends Error {
  constructor(public readonly toolError: ToolError) {
    super(toolError.message);
  }
}

function failure(
  code: ToolError["code"],
  message: string,
  location?: ToolError["location"],
): never {
  throw new TransformFailure({ code, message, location });
}

function positionToLocation(text: string, position: number) {
  const before = text.slice(0, position);
  const lines = before.split("\n");
  return { line: lines.length, column: (lines.at(-1)?.length ?? 0) + 1 };
}

function parseJson(text: string): JsonValue {
  try {
    return JSON.parse(text) as JsonValue;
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
    failure("INVALID_INPUT", message, location);
  }
}

function parseYaml(text: string): JsonValue {
  const document = parseDocument(text, {
    version: "1.2",
    strict: true,
    uniqueKeys: true,
    stringKeys: true,
    prettyErrors: true,
    logLevel: "silent",
  });

  if (document.errors.length > 0) {
    const error = document.errors[0];
    failure(
      "INVALID_INPUT",
      error.message,
      error.linePos?.[0]
        ? { line: error.linePos[0].line, column: error.linePos[0].col }
        : undefined,
    );
  }

  try {
    return normalizeJsonValue(document.toJS({ maxAliasCount: 100 }));
  } catch (error) {
    const location =
      error instanceof YAMLParseError && error.linePos?.[0]
        ? { line: error.linePos[0].line, column: error.linePos[0].col }
        : undefined;
    failure(
      "INVALID_INPUT",
      error instanceof Error ? error.message : "Invalid YAML.",
      location,
    );
  }
}

function rejectUnsafeXml(text: string) {
  const match = /<!\s*(DOCTYPE|ENTITY)\b/i.exec(text);
  if (match?.index !== undefined) {
    failure(
      "INVALID_INPUT",
      "DTD, DOCTYPE, and entity declarations are not supported.",
      positionToLocation(text, match.index),
    );
  }
}

function parseXml(text: string): JsonValue {
  rejectUnsafeXml(text);
  const validation = XMLValidator.validate(text);

  if (validation !== true) {
    failure("INVALID_INPUT", validation.err.msg, {
      line: validation.err.line,
      column: validation.err.col,
    });
  }

  return normalizeJsonValue(new XMLParser(xmlParserOptions).parse(text));
}

function parseTomlValue(text: string): JsonValue {
  try {
    return normalizeJsonValue(parseToml(text, { maxDepth: 100 }));
  } catch (error) {
    failure(
      "INVALID_INPUT",
      error instanceof Error ? error.message : "Invalid TOML.",
      error instanceof TomlError
        ? { line: error.line, column: error.column }
        : undefined,
    );
  }
}

function normalizeJsonValue(value: unknown): JsonValue {
  if (value instanceof Date) return value.toISOString();
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "boolean"
  ) {
    return value;
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      failure("UNSUPPORTED_VALUE", "Non-finite numbers cannot be converted.");
    }
    return value;
  }
  if (Array.isArray(value)) return value.map(normalizeJsonValue);
  if (typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, entry]) => [
        key,
        normalizeJsonValue(entry),
      ]),
    );
  }
  failure("UNSUPPORTED_VALUE", `Unsupported value type: ${typeof value}.`);
}

function parseSource(format: DataFormat, text: string): JsonValue {
  switch (format) {
    case "json":
      return parseJson(text);
    case "yaml":
      return parseYaml(text);
    case "xml":
      return parseXml(text);
    case "toml":
      return parseTomlValue(text);
  }
}

function isPlainObject(
  value: JsonValue,
): value is { [key: string]: JsonValue } {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function findNull(value: JsonValue, path = "$."): string | undefined {
  if (value === null) return path.replace(/\.$/, "");
  if (Array.isArray(value)) {
    for (const [index, entry] of value.entries()) {
      const found = findNull(entry, `${path}[${index}].`);
      if (found) return found;
    }
  } else if (isPlainObject(value)) {
    for (const [key, entry] of Object.entries(value)) {
      const found = findNull(entry, `${path}${key}.`);
      if (found) return found;
    }
  }
  return undefined;
}

function assertTomlCompatible(value: JsonValue) {
  if (!isPlainObject(value)) {
    failure("UNSUPPORTED_VALUE", "TOML output requires a root object.");
  }
  const nullPath = findNull(value);
  if (nullPath) {
    failure("UNSUPPORTED_VALUE", `TOML cannot represent null at ${nullPath}.`);
  }
}

const xmlNamePattern = /^[A-Za-z_][A-Za-z0-9_.-]*$/;

function assertXmlNames(value: JsonValue, path = "$root") {
  if (Array.isArray(value)) {
    value.forEach((entry, index) => assertXmlNames(entry, `${path}[${index}]`));
    return;
  }
  if (!isPlainObject(value)) return;

  for (const [key, entry] of Object.entries(value)) {
    const name = key.startsWith("@_") ? key.slice(2) : key;
    if (key !== "#text" && !xmlNamePattern.test(name)) {
      failure(
        "UNSUPPORTED_VALUE",
        `XML cannot represent the key "${key}" at ${path}.`,
      );
    }
    assertXmlNames(entry, `${path}.${key}`);
  }
}

function prepareXmlDocument(value: JsonValue): Record<string, JsonValue> {
  assertXmlNames(value);

  if (isPlainObject(value)) {
    const elementKeys = Object.keys(value).filter(
      (key) => key !== "#text" && !key.startsWith("@_"),
    );
    if (elementKeys.length === 1 && Object.keys(value).length === 1) {
      return value;
    }
    return { root: value };
  }

  if (Array.isArray(value)) return { root: { item: value } };
  return { root: { "#text": value } };
}

function serializeValue(format: DataFormat, value: JsonValue): string {
  switch (format) {
    case "json":
      return JSON.stringify(value, null, 2);
    case "yaml":
      return stringifyYaml(value, { indent: 2, lineWidth: 0 });
    case "xml":
      return normalizeText(
        new XMLBuilder({
          ignoreAttributes: false,
          attributeNamePrefix: "@_",
          textNodeName: "#text",
          format: true,
          indentBy: "  ",
          suppressEmptyNode: false,
        }).build(prepareXmlDocument(value)),
      );
    case "toml":
      assertTomlCompatible(value);
      return normalizeText(stringifyToml(value, { maxDepth: 100 }));
  }
}

function normalizeText(text: string) {
  return `${text.replace(/\r\n?/g, "\n").replace(/\n+$/, "")}\n`;
}

function output(format: DataFormat, text?: string): DataTransformOutput {
  const metadata = fileMetadata[format];
  return {
    text,
    format,
    fileName: `formatted.${metadata.extension}`,
    mimeType: metadata.mimeType,
  };
}

function assertSupportedConversion(source: DataFormat, target?: DataFormat) {
  if (
    !target ||
    source === target ||
    (source !== "json" && target !== "json")
  ) {
    failure(
      "UNSUPPORTED_VALUE",
      "Only conversions between JSON and YAML, XML, or TOML are supported.",
    );
  }
}

export function transformData(
  input: DataTransformInput,
): ToolExecutionResult<DataTransformOutput> {
  if (!input.text.trim()) {
    return {
      ok: false,
      error: { code: "EMPTY_INPUT", message: "Input is empty." },
    };
  }

  try {
    const value = parseSource(input.sourceFormat, input.text);

    if (input.operation === "validate") {
      return { ok: true, value: output(input.sourceFormat) };
    }

    if (input.operation === "minify") {
      if (input.sourceFormat !== "json") {
        failure("UNSUPPORTED_VALUE", "Only JSON can be minified.");
      }
      return {
        ok: true,
        value: output("json", JSON.stringify(value)),
      };
    }

    if (input.operation === "convert") {
      assertSupportedConversion(input.sourceFormat, input.targetFormat);
      const target = input.targetFormat as DataFormat;
      return { ok: true, value: output(target, serializeValue(target, value)) };
    }

    return {
      ok: true,
      value: output(
        input.sourceFormat,
        serializeValue(input.sourceFormat, value),
      ),
    };
  } catch (error) {
    if (error instanceof TransformFailure) {
      return { ok: false, error: error.toolError };
    }
    return {
      ok: false,
      error: {
        code: "INTERNAL_ERROR",
        message:
          error instanceof Error ? error.message : "Unable to process input.",
      },
    };
  }
}
