import { parseToEntries as parsePropertyEntries } from "@js.properties/properties";
import { XMLBuilder, XMLParser, XMLValidator } from "fast-xml-parser";
import { JSONPath } from "jsonpath-plus";
import { JSONRepairError, jsonrepair } from "jsonrepair";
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

import {
  jsonToDelimited,
  parseDelimited,
} from "@/lib/tools/delimited-data/transform";
import { validateTextInput } from "@/lib/tools/text/transform";
import { decodeXmlEntityValues } from "@/lib/tools/xml-entities";
import type {
  ToolError,
  ToolExecutionResult,
  ToolWarning,
} from "@/lib/tools/types";
import type {
  DataFormat,
  DataTransformInput,
  DataTransformOutput,
  JsonValue,
  StructuredDataFormat,
} from "./types";

type JsonObject = { [key: string]: JsonValue };
type PropertyEntry = ReturnType<typeof parsePropertyEntries>[number];

type IniDocumentEntry =
  | { kind: "blank"; original: string }
  | { kind: "comment"; original: string }
  | { kind: "section"; name: string }
  | { kind: "property"; key: string; value: string };

const fileMetadata: Record<
  DataFormat,
  { extension: string; mimeType: string }
> = {
  json: { extension: "json", mimeType: "application/json" },
  yaml: { extension: "yaml", mimeType: "application/yaml" },
  xml: { extension: "xml", mimeType: "application/xml" },
  toml: { extension: "toml", mimeType: "application/toml" },
  ini: { extension: "ini", mimeType: "text/plain" },
  properties: { extension: "properties", mimeType: "text/plain" },
  csv: { extension: "csv", mimeType: "text/csv" },
  tsv: { extension: "tsv", mimeType: "text/tab-separated-values" },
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

function createJsonObject(): JsonObject {
  return Object.create(null) as JsonObject;
}

function hasOwn(object: JsonObject, key: string) {
  return Object.prototype.hasOwnProperty.call(object, key);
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

function sortJsonKeys(value: JsonValue): JsonValue {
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

function repairJson(text: string): JsonValue {
  try {
    return parseJson(jsonrepair(text));
  } catch (error) {
    if (error instanceof TransformFailure) throw error;
    if (error instanceof JSONRepairError) {
      failure(
        "INVALID_INPUT",
        error.message,
        positionToLocation(text, error.position),
      );
    }
    throw error;
  }
}

function validateJsonPathExpression(expression?: string) {
  const path = expression?.trim();
  if (!path) {
    failure("INVALID_EXPRESSION", "Enter a JSONPath expression.");
  }
  if (!path.startsWith("$")) {
    failure("INVALID_EXPRESSION", 'A JSONPath expression must start with "$".');
  }

  let index = 1;
  while (index < path.length) {
    if (path[index] === ".") {
      index += path[index + 1] === "." ? 2 : 1;
      if (path[index] === "*") {
        index += 1;
        continue;
      }
      const start = index;
      while (index < path.length && !".[".includes(path[index])) index += 1;
      const property = path.slice(start, index);
      if (!property || !/^[\p{L}\p{N}_$-]+$/u.test(property)) {
        failure("INVALID_EXPRESSION", "Invalid JSONPath property selector.");
      }
      continue;
    }

    if (path[index] === "[") {
      const start = index + 1;
      let quote: "'" | '"' | undefined;
      let escaped = false;
      index = start;
      while (index < path.length) {
        const character = path[index];
        if (escaped) {
          escaped = false;
        } else if (character === "\\") {
          escaped = true;
        } else if (quote) {
          if (character === quote) quote = undefined;
        } else if (character === "'" || character === '"') {
          quote = character;
        } else if (character === "]") {
          break;
        }
        index += 1;
      }
      if (index >= path.length || quote) {
        failure("INVALID_EXPRESSION", "Unclosed JSONPath bracket selector.");
      }

      const selector = path.slice(start, index).trim();
      const quotedProperty = /^(?:'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*")$/u;
      const arrayIndex = /^-?\d+$/u;
      const arraySlice = /^-?\d*:-?\d*(?::-?\d+)?$/u;
      if (selector.startsWith("?") || selector.startsWith("(")) {
        failure(
          "INVALID_EXPRESSION",
          "JSONPath filter and script expressions are disabled.",
        );
      }
      if (
        arraySlice.test(selector) &&
        selector.split(":")[2] !== undefined &&
        Number(selector.split(":")[2]) === 0
      ) {
        failure("INVALID_EXPRESSION", "A JSONPath slice step cannot be zero.");
      }
      if (
        selector !== "*" &&
        !quotedProperty.test(selector) &&
        !arrayIndex.test(selector) &&
        !arraySlice.test(selector)
      ) {
        failure("INVALID_EXPRESSION", "Unsupported JSONPath bracket selector.");
      }
      index += 1;
      continue;
    }

    failure("INVALID_EXPRESSION", "Invalid JSONPath expression.");
  }

  return path;
}

function queryJson(value: JsonValue, expression?: string): JsonValue[] {
  const path = validateJsonPathExpression(expression);

  try {
    const matches = JSONPath<JsonValue[]>({
      path,
      json: value,
      eval: false,
      resultType: "value",
      wrap: true,
    });
    return normalizeJsonValue(matches) as JsonValue[];
  } catch (error) {
    failure(
      "INVALID_EXPRESSION",
      error instanceof Error ? error.message : "Invalid JSONPath expression.",
    );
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

  return normalizeJsonValue(
    decodeXmlEntityValues(new XMLParser(xmlParserOptions).parse(text)),
  );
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

function splitDocumentLines(text: string) {
  const normalized = text.replace(/\r\n?/g, "\n");
  const lines = normalized.split("\n");
  if (normalized.endsWith("\n")) lines.pop();
  return lines;
}

function parseIniDocument(text: string): {
  entries: IniDocumentEntry[];
  value: JsonValue;
} {
  const entries: IniDocumentEntry[] = [];
  const value = createJsonObject();
  const sections = new Set<string>();
  const rootKeys = new Set<string>();
  const keysBySection = new Map<string, Set<string>>();
  let currentSection: string | undefined;

  for (const [index, original] of splitDocumentLines(text).entries()) {
    const line = index + 1;
    const trimmed = original.trim();

    if (!trimmed) {
      entries.push({ kind: "blank", original: "" });
      continue;
    }
    if (/^[;#]/.test(trimmed)) {
      entries.push({ kind: "comment", original });
      continue;
    }

    if (trimmed.startsWith("[")) {
      const match = /^\[(.*)\]$/.exec(trimmed);
      const name = match?.[1]?.trim();
      if (!name || name.includes("[") || name.includes("]")) {
        failure("INVALID_INPUT", "Invalid INI section header.", {
          line,
          column: original.indexOf("[") + 1,
        });
      }
      if (rootKeys.has(name)) {
        failure(
          "INVALID_INPUT",
          `INI section "${name}" conflicts with a root key.`,
          { line, column: original.indexOf("[") + 1 },
        );
      }
      currentSection = name;
      if (!sections.has(name)) {
        sections.add(name);
        value[name] = createJsonObject();
        keysBySection.set(name, new Set());
      }
      entries.push({ kind: "section", name });
      continue;
    }

    const equals = original.indexOf("=");
    const colon = original.indexOf(":");
    const separators = [equals, colon].filter((position) => position >= 0);
    const separator = separators.length > 0 ? Math.min(...separators) : -1;
    if (separator < 0) {
      failure("INVALID_INPUT", "INI entries require an '=' or ':' separator.", {
        line,
        column: 1,
      });
    }

    const key = original.slice(0, separator).trim();
    const entryValue = original.slice(separator + 1).trim();
    if (!key) {
      failure("INVALID_INPUT", "INI keys cannot be empty.", {
        line,
        column: 1,
      });
    }

    const keys = currentSection
      ? (keysBySection.get(currentSection) as Set<string>)
      : rootKeys;
    if (keys.has(key)) {
      failure("INVALID_INPUT", `Duplicate INI key "${key}".`, {
        line,
        column: original.indexOf(key) + 1,
      });
    }
    keys.add(key);

    if (currentSection) {
      const section = value[currentSection];
      if (!isPlainObject(section)) {
        failure("INVALID_INPUT", `Invalid INI section "${currentSection}".`, {
          line,
          column: 1,
        });
      }
      section[key] = entryValue;
    } else {
      if (sections.has(key)) {
        failure(
          "INVALID_INPUT",
          `INI root key "${key}" conflicts with a section.`,
          { line, column: original.indexOf(key) + 1 },
        );
      }
      value[key] = entryValue;
    }
    entries.push({ kind: "property", key, value: entryValue });
  }

  return { entries, value };
}

function formatIni(text: string) {
  const { entries } = parseIniDocument(text);
  return normalizeText(
    entries
      .map((entry) => {
        switch (entry.kind) {
          case "blank":
            return "";
          case "comment":
            return entry.original;
          case "section":
            return `[${entry.name}]`;
          case "property":
            return `${entry.key} = ${entry.value}`;
        }
      })
      .join("\n"),
  );
}

function propertyErrorLocation(error: unknown): ToolError["location"] {
  const position = (
    error as { location?: { start?: { line?: number; column?: number } } }
  ).location?.start;
  return position?.line && position.column
    ? { line: position.line, column: position.column }
    : undefined;
}

function decodePropertyToken(
  token: string,
  location?: ToolError["location"],
): string {
  let output = "";

  for (let index = 0; index < token.length; index += 1) {
    const character = token[index];
    if (character !== "\\") {
      output += character;
      continue;
    }

    const escaped = token[index + 1];
    if (escaped === undefined) {
      output += "\\";
      continue;
    }
    index += 1;

    switch (escaped) {
      case "f":
        output += "\f";
        break;
      case "n":
        output += "\n";
        break;
      case "r":
        output += "\r";
        break;
      case "t":
        output += "\t";
        break;
      case "u": {
        const code = token.slice(index + 1, index + 5);
        if (!/^[0-9A-Fa-f]{4}$/.test(code)) {
          failure(
            "INVALID_INPUT",
            "Invalid Unicode escape sequence.",
            location,
          );
        }
        output += String.fromCharCode(Number.parseInt(code, 16));
        index += 4;
        break;
      }
      default:
        output += escaped;
    }
  }

  return output;
}

function splitPropertyPath(rawKey: string, location?: ToolError["location"]) {
  const segments: string[] = [];
  let segment = "";

  for (let index = 0; index < rawKey.length; index += 1) {
    const character = rawKey[index];
    if (character === ".") {
      segments.push(decodePropertyToken(segment, location));
      segment = "";
      continue;
    }
    if (character === "\\" && rawKey[index + 1] !== undefined) {
      const escaped = rawKey[index + 1];
      segment += `\\${escaped}`;
      index += 1;
      if (escaped === "u") {
        segment += rawKey.slice(index + 1, index + 5);
        index += 4;
      }
      continue;
    }
    segment += character;
  }
  segments.push(decodePropertyToken(segment, location));
  return segments;
}

function assignPropertyPath(
  root: JsonObject,
  path: string[],
  value: string,
  location?: ToolError["location"],
) {
  let current = root;

  path.forEach((segment, index) => {
    const isLast = index === path.length - 1;
    if (isLast) {
      if (hasOwn(current, segment)) {
        const existing = current[segment];
        failure(
          "INVALID_INPUT",
          typeof existing === "string"
            ? `Duplicate Properties key "${path.join(".")}".`
            : `Properties key "${path.join(".")}" conflicts with a namespace.`,
          location,
        );
      }
      current[segment] = value;
      return;
    }

    if (!hasOwn(current, segment)) {
      current[segment] = createJsonObject();
    } else if (!isPlainObject(current[segment])) {
      failure(
        "INVALID_INPUT",
        `Properties namespace "${path.slice(0, index + 1).join(".")}" conflicts with a value.`,
        location,
      );
    }
    current = current[segment] as JsonObject;
  });
}

function parsePropertiesDocument(text: string): {
  entries: PropertyEntry[];
  value: JsonValue;
} {
  let entries: PropertyEntry[];
  try {
    entries = parsePropertyEntries(text, {
      all: true,
      sep: true,
      eol: true,
      original: true,
      location: true,
    });
  } catch (error) {
    failure(
      "INVALID_INPUT",
      error instanceof Error ? error.message : "Invalid Properties input.",
      propertyErrorLocation(error),
    );
  }

  const value = createJsonObject();
  for (const entry of entries) {
    if (entry.key === null) continue;
    const location = entry.location
      ? {
          line: entry.location.start.line,
          column: entry.location.start.column,
        }
      : undefined;
    const path = splitPropertyPath(entry.key, location);
    const propertyValue = decodePropertyToken(entry.element, location);
    assignPropertyPath(value, path, propertyValue, location);
  }
  return { entries, value };
}

function formatProperties(text: string) {
  const { entries } = parsePropertiesDocument(text);
  return normalizeText(
    entries
      .map((entry) =>
        entry.key === null
          ? (entry.original ?? "")
          : `${entry.key} = ${entry.element}`,
      )
      .join("\n"),
  );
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
    const normalized = createJsonObject();
    for (const [key, entry] of Object.entries(value)) {
      normalized[key] = normalizeJsonValue(entry);
    }
    return normalized;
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
    case "ini":
      return parseIniDocument(text).value;
    case "properties":
      return parsePropertiesDocument(text).value;
    case "csv":
    case "tsv": {
      const result = parseDelimited(text, format, true);
      if (!result.ok) {
        failure(result.error.code, result.error.message, result.error.location);
      }
      return result.value.rows.map((row) =>
        Object.fromEntries(
          result.value.columns.map((column, index) => [
            column,
            row[index] ?? "",
          ]),
        ),
      );
    }
  }
}

export function parseStructuredData(
  format: StructuredDataFormat,
  text: string,
): ToolExecutionResult<JsonValue> {
  if (!text.trim()) {
    return {
      ok: false,
      error: { code: "EMPTY_INPUT", message: "Input is empty." },
    };
  }

  try {
    return { ok: true, value: parseSource(format, text) };
  } catch (error) {
    if (error instanceof TransformFailure) {
      return { ok: false, error: error.toolError };
    }
    return {
      ok: false,
      error: {
        code: "INTERNAL_ERROR",
        message:
          error instanceof Error ? error.message : "Unable to parse input.",
      },
    };
  }
}

function isPlainObject(value: JsonValue): value is JsonObject {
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

function scalarText(value: JsonValue, path: string) {
  if (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return String(value);
  }
  failure(
    "UNSUPPORTED_VALUE",
    value === null
      ? `The target format cannot represent null at ${path}.`
      : `The target format cannot represent a collection at ${path}.`,
  );
}

function assertIniName(name: string, kind: "key" | "section", path: string) {
  const invalid =
    !name ||
    name.trim() !== name ||
    /[\r\n]/.test(name) ||
    (kind === "key"
      ? /[=:]/.test(name)
      : name.includes("[") || name.includes("]"));
  if (invalid) {
    failure(
      "UNSUPPORTED_VALUE",
      `INI cannot represent the ${kind} "${name}" at ${path}.`,
    );
  }
}

function serializeIni(value: JsonValue) {
  if (!isPlainObject(value)) {
    failure("UNSUPPORTED_VALUE", "INI output requires a root object.");
  }

  const roots: string[] = [];
  const sections: string[][] = [];
  for (const [key, entry] of Object.entries(value)) {
    if (isPlainObject(entry)) {
      assertIniName(key, "section", `$.${key}`);
      const section = [`[${key}]`];
      for (const [childKey, childValue] of Object.entries(entry)) {
        assertIniName(childKey, "key", `$.${key}.${childKey}`);
        section.push(
          `${childKey} = ${scalarText(childValue, `$.${key}.${childKey}`)}`,
        );
      }
      sections.push(section);
      continue;
    }

    assertIniName(key, "key", `$.${key}`);
    roots.push(`${key} = ${scalarText(entry, `$.${key}`)}`);
  }

  const blocks = [...(roots.length > 0 ? [roots] : []), ...sections];
  return normalizeText(blocks.map((block) => block.join("\n")).join("\n\n"));
}

function escapePropertyKeySegment(segment: string) {
  return segment.replace(/[\s\S]/g, (character) => {
    switch (character) {
      case "\\":
        return "\\\\";
      case ".":
        return "\\.";
      case "=":
        return "\\=";
      case ":":
        return "\\:";
      case " ":
        return "\\ ";
      case "#":
        return "\\#";
      case "!":
        return "\\!";
      case "\f":
        return "\\f";
      case "\n":
        return "\\n";
      case "\r":
        return "\\r";
      case "\t":
        return "\\t";
      default:
        return character;
    }
  });
}

function escapePropertyValue(value: string) {
  return value.replace(/[\s\S]/g, (character, index) => {
    switch (character) {
      case "\\":
        return "\\\\";
      case " ":
        return index === 0 ? "\\ " : " ";
      case "\f":
        return "\\f";
      case "\n":
        return "\\n";
      case "\r":
        return "\\r";
      case "\t":
        return "\\t";
      default:
        return character;
    }
  });
}

function flattenProperties(value: JsonObject, path: string[], lines: string[]) {
  for (const [key, entry] of Object.entries(value)) {
    const nextPath = [...path, key];
    if (isPlainObject(entry)) {
      if (Object.keys(entry).length === 0) {
        failure(
          "UNSUPPORTED_VALUE",
          `Properties cannot represent an empty object at $.${nextPath.join(".")}.`,
        );
      }
      flattenProperties(entry, nextPath, lines);
      continue;
    }

    const text = scalarText(entry, `$.${nextPath.join(".")}`);
    lines.push(
      `${nextPath.map(escapePropertyKeySegment).join(".")} = ${escapePropertyValue(text)}`,
    );
  }
}

function serializeProperties(value: JsonValue) {
  if (!isPlainObject(value)) {
    failure("UNSUPPORTED_VALUE", "Properties output requires a root object.");
  }
  const lines: string[] = [];
  flattenProperties(value, [], lines);
  return normalizeText(lines.join("\n"));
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
    case "ini":
      return serializeIni(value);
    case "properties":
      return serializeProperties(value);
    case "csv":
    case "tsv": {
      const result = jsonToDelimited(value, format);
      if (!result.ok) {
        failure(result.error.code, result.error.message, result.error.location);
      }
      return result.value.text;
    }
  }
}

export function serializeStructuredData(
  format: StructuredDataFormat,
  value: JsonValue,
): ToolExecutionResult<string> {
  try {
    return { ok: true, value: serializeValue(format, value) };
  } catch (error) {
    if (error instanceof TransformFailure) {
      return { ok: false, error: error.toolError };
    }
    return {
      ok: false,
      error: {
        code: "INTERNAL_ERROR",
        message:
          error instanceof Error ? error.message : "Unable to serialize data.",
      },
    };
  }
}

function normalizeText(text: string) {
  return `${text.replace(/\r\n?/g, "\n").replace(/\n+$/, "")}\n`;
}

function output(
  format: DataFormat,
  text?: string,
  options: {
    fileName?: string;
    jsonValue?: JsonValue;
    warnings?: ToolWarning[];
  } = {},
): DataTransformOutput {
  const metadata = fileMetadata[format];
  return {
    text,
    format,
    fileName: options.fileName ?? `formatted.${metadata.extension}`,
    mimeType: metadata.mimeType,
    ...(options.jsonValue !== undefined
      ? { jsonValue: options.jsonValue }
      : {}),
    ...(options.warnings?.length ? { warnings: options.warnings } : {}),
  };
}

function conversionWarnings(
  source: DataFormat,
  target: DataFormat,
  text: string,
): ToolWarning[] {
  const warnings: ToolWarning[] = [];
  if (source === "yaml" && /(^|\s)[&#][\w-]+|(^|\s)#/m.test(text)) {
    warnings.push({
      code: "YAML_METADATA_LOSS",
      message:
        "YAML comments, anchors, aliases, and presentation details are not preserved during conversion.",
    });
  }
  if (source === "xml" || target === "xml") {
    warnings.push({
      code: "XML_MAPPING",
      message:
        "XML uses explicit @_ attribute and #text mappings; namespace and mixed-content presentation may be normalized.",
    });
  }
  if (
    [source, target].some(
      (format) => format === "ini" || format === "properties",
    )
  ) {
    warnings.push({
      code: "FLAT_CONFIG_MAPPING",
      message:
        "INI and Properties values are strings and nested objects are flattened into namespaced keys.",
    });
  }
  warnings.push({
    code: "PRESENTATION_LOSS",
    message:
      "Comments, whitespace, and original key ordering are not preserved across formats.",
  });
  return warnings;
}

function assertSupportedConversion(source: DataFormat, target?: DataFormat) {
  const structured = new Set<DataFormat>([
    "json",
    "yaml",
    "xml",
    "toml",
    "ini",
    "properties",
  ]);
  const supported =
    target &&
    source !== target &&
    ((structured.has(source) && structured.has(target)) ||
      (source === "json" && (target === "csv" || target === "tsv")) ||
      ((source === "csv" || source === "tsv") && target === "json"));

  if (!supported) {
    failure(
      "UNSUPPORTED_VALUE",
      "The selected source and target formats cannot be converted directly.",
    );
  }
}

export function transformData(
  input: DataTransformInput,
): ToolExecutionResult<DataTransformOutput> {
  const validText = validateTextInput(input.text);
  if (!validText.ok) return validText;
  if (!input.text.trim() && input.operation !== "escape") {
    return {
      ok: false,
      error: { code: "EMPTY_INPUT", message: "Input is empty." },
    };
  }

  try {
    if (input.operation === "escape") {
      if (input.sourceFormat !== "json") {
        failure("UNSUPPORTED_VALUE", "Only JSON text can be escaped.");
      }
      const escaped = JSON.stringify(input.text);
      return {
        ok: true,
        value: output("json", escaped, {
          fileName: "escaped.json",
          jsonValue: input.text,
        }),
      };
    }

    if (input.operation === "unescape") {
      if (input.sourceFormat !== "json") {
        failure("UNSUPPORTED_VALUE", "Only JSON strings can be unescaped.");
      }
      const unescaped = parseJson(input.text);
      if (typeof unescaped !== "string") {
        failure("INVALID_INPUT", "Unescape expects one JSON string literal.");
      }
      return {
        ok: true,
        value: output("json", unescaped, { fileName: "unescaped.txt" }),
      };
    }

    if (input.operation === "repair") {
      if (input.sourceFormat !== "json") {
        failure("UNSUPPORTED_VALUE", "Only JSON can be repaired.");
      }
      const repaired = repairJson(input.text);
      return {
        ok: true,
        value: output("json", JSON.stringify(repaired, null, 2), {
          jsonValue: repaired,
        }),
      };
    }

    if (
      (input.operation === "inspect" || input.operation === "query") &&
      input.sourceFormat !== "json"
    ) {
      failure(
        "UNSUPPORTED_VALUE",
        "JSON inspection and queries require JSON input.",
      );
    }

    if (input.operation === "format" && input.sourceFormat === "ini") {
      return { ok: true, value: output("ini", formatIni(input.text)) };
    }
    if (input.operation === "format" && input.sourceFormat === "properties") {
      return {
        ok: true,
        value: output("properties", formatProperties(input.text)),
      };
    }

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
        value: output("json", JSON.stringify(value), { jsonValue: value }),
      };
    }

    if (input.operation === "inspect") {
      return {
        ok: true,
        value: output("json", JSON.stringify(value, null, 2), {
          jsonValue: value,
        }),
      };
    }

    if (input.operation === "query") {
      const matches = queryJson(value, input.queryExpression);
      return {
        ok: true,
        value: output("json", JSON.stringify(matches, null, 2), {
          fileName: "query-result.json",
          jsonValue: matches,
        }),
      };
    }

    if (input.operation === "sort") {
      if (input.sourceFormat !== "json") {
        failure("UNSUPPORTED_VALUE", "Only JSON keys can be sorted.");
      }
      const sorted = sortJsonKeys(value);
      return {
        ok: true,
        value: output("json", JSON.stringify(sorted, null, 2), {
          jsonValue: sorted,
        }),
      };
    }

    if (input.operation === "convert") {
      assertSupportedConversion(input.sourceFormat, input.targetFormat);
      const target = input.targetFormat as DataFormat;
      return {
        ok: true,
        value: output(target, serializeValue(target, value), {
          ...(target === "json" ? { jsonValue: value } : {}),
          warnings: conversionWarnings(input.sourceFormat, target, input.text),
        }),
      };
    }

    return {
      ok: true,
      value: output(
        input.sourceFormat,
        serializeValue(input.sourceFormat, value),
        input.sourceFormat === "json" ? { jsonValue: value } : undefined,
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
