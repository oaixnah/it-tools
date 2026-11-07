import { parseStructuredData } from "@/lib/tools/data-format/transform";
import type { JsonValue } from "@/lib/tools/data-format/types";
import type { ToolExecutionResult } from "@/lib/tools/types";
import type { CodegenInput, CodegenLanguage, CodegenOutput } from "./types";

type Primitive = "string" | "integer" | "number" | "boolean" | "null" | "any";
type TypeRef =
  | { kind: "primitive"; value: Primitive }
  | { kind: "array"; item: TypeRef }
  | { kind: "model"; name: string };
interface Field {
  jsonName: string;
  name: string;
  type: TypeRef;
  optional: boolean;
}
interface Model {
  name: string;
  fields: Field[];
}
const reservedFieldNames = new Set([
  "class",
  "default",
  "enum",
  "false",
  "fn",
  "func",
  "import",
  "interface",
  "match",
  "new",
  "null",
  "package",
  "private",
  "public",
  "return",
  "static",
  "struct",
  "super",
  "this",
  "true",
  "type",
  "var",
]);
const extensions: Record<CodegenLanguage, string> = {
  typescript: "ts",
  javascript: "js",
  go: "go",
  java: "java",
  python: "py",
  csharp: "cs",
  rust: "rs",
};

function pascal(value: string) {
  const parts = value
    .replace(/[^\p{L}\p{N}_]+/gu, " ")
    .split(/[\s_]+/)
    .filter(Boolean);
  const name = parts
    .map((part) => `${part[0]?.toUpperCase() ?? ""}${part.slice(1)}`)
    .join("");
  return /^\d/.test(name) ? `Value${name}` : name || "Value";
}
function camel(value: string) {
  const name = pascal(value);
  return `${name[0]?.toLowerCase() ?? ""}${name.slice(1)}`;
}
function snake(value: string) {
  return pascal(value)
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .toLowerCase();
}
function uniqueName(base: string, used: Set<string>) {
  let name = pascal(base);
  let index = 2;
  while (used.has(name)) name = `${pascal(base)}${index++}`;
  used.add(name);
  return name;
}
function primitive(value: JsonValue): Primitive {
  if (value === null) return "null";
  if (typeof value === "number")
    return Number.isInteger(value) ? "integer" : "number";
  return typeof value as Primitive;
}
function refKey(ref: TypeRef): string {
  return ref.kind === "primitive"
    ? ref.value
    : ref.kind === "model"
      ? `model:${ref.name}`
      : `array:${refKey(ref.item)}`;
}

function inferModels(value: JsonValue, rootName: string) {
  const models: Model[] = [];
  const used = new Set<string>();
  function infer(current: JsonValue, suggested: string): TypeRef {
    if (Array.isArray(current)) {
      if (!current.length)
        return { kind: "array", item: { kind: "primitive", value: "any" } };
      const refs = current.map((item) => infer(item, suggested));
      const unique = [
        ...new Map(refs.map((ref) => [refKey(ref), ref])).values(),
      ];
      return {
        kind: "array",
        item:
          unique.length === 1 ? unique[0] : { kind: "primitive", value: "any" },
      };
    }
    if (current !== null && typeof current === "object") {
      const name = uniqueName(suggested, used);
      const model: Model = { name, fields: [] };
      models.push(model);
      const usedFields = new Set<string>();
      model.fields = Object.entries(current).map(([key, child]) => {
        const rawName = camel(key);
        const base = reservedFieldNames.has(rawName)
          ? `${rawName}Value`
          : rawName;
        let fieldName = base;
        let index = 2;
        while (usedFields.has(fieldName)) fieldName = `${base}${index++}`;
        usedFields.add(fieldName);
        return {
          jsonName: key,
          name: fieldName,
          type: infer(child, `${name}${pascal(key)}`),
          optional: child === null,
        };
      });
      return { kind: "model", name };
    }
    return { kind: "primitive", value: primitive(current) };
  }
  const root = infer(
    value,
    Array.isArray(value) ? `${rootName}Item` : rootName,
  );
  return { root, models };
}

const typeMaps: Record<CodegenLanguage, Record<Primitive, string>> = {
  typescript: {
    string: "string",
    integer: "number",
    number: "number",
    boolean: "boolean",
    null: "null",
    any: "unknown",
  },
  javascript: {
    string: "string",
    integer: "number",
    number: "number",
    boolean: "boolean",
    null: "null",
    any: "unknown",
  },
  go: {
    string: "string",
    integer: "int64",
    number: "float64",
    boolean: "bool",
    null: "any",
    any: "any",
  },
  java: {
    string: "String",
    integer: "long",
    number: "double",
    boolean: "boolean",
    null: "Object",
    any: "Object",
  },
  python: {
    string: "str",
    integer: "int",
    number: "float",
    boolean: "bool",
    null: "None",
    any: "Any",
  },
  csharp: {
    string: "string",
    integer: "long",
    number: "double",
    boolean: "bool",
    null: "object?",
    any: "object",
  },
  rust: {
    string: "String",
    integer: "i64",
    number: "f64",
    boolean: "bool",
    null: "Option<serde_json::Value>",
    any: "serde_json::Value",
  },
};
function renderType(ref: TypeRef, language: CodegenLanguage): string {
  if (ref.kind === "primitive") return typeMaps[language][ref.value];
  if (ref.kind === "model") return ref.name;
  const inner = renderType(ref.item, language);
  return language === "typescript" || language === "javascript"
    ? `${inner}[]`
    : language === "go"
      ? `[]${inner}`
      : language === "java"
        ? `List<${inner}>`
        : language === "python"
          ? `list[${inner}]`
          : language === "csharp"
            ? `List<${inner}>`
            : `Vec<${inner}>`;
}
function render(
  models: Model[],
  root: TypeRef,
  language: CodegenLanguage,
  rootName: string,
): string {
  if (language === "typescript")
    return [
      ...models.map(
        (model) =>
          `export interface ${model.name} {\n${model.fields.map((field) => `  ${JSON.stringify(field.jsonName)}${field.optional ? "?" : ""}: ${renderType(field.type, language)};`).join("\n")}\n}`,
      ),
      root.kind !== "model"
        ? `export type ${rootName} = ${renderType(root, language)};`
        : "",
    ]
      .filter(Boolean)
      .join("\n\n");
  if (language === "javascript")
    return [
      ...models.map(
        (model) =>
          `/**\n * @typedef {Object} ${model.name}\n${model.fields.map((field) => ` * @property {${renderType(field.type, language)}} ${field.optional ? "[" : ""}${field.jsonName}${field.optional ? "]" : ""}`).join("\n")}\n */`,
      ),
      root.kind !== "model"
        ? `/** @typedef {${renderType(root, language)}} ${rootName} */`
        : "",
    ]
      .filter(Boolean)
      .join("\n\n");
  if (language === "go")
    return [
      ...models.map(
        (model) =>
          `type ${model.name} struct {\n${model.fields.map((field) => `\t${pascal(field.name)} ${renderType(field.type, language)} \`json:"${field.jsonName}${field.optional ? ",omitempty" : ""}"\``).join("\n")}\n}`,
      ),
      root.kind !== "model"
        ? `type ${rootName} ${renderType(root, language)}`
        : "",
    ]
      .filter(Boolean)
      .join("\n\n");
  if (language === "java") {
    const declarations = models.map(
      (model) =>
        `public class ${model.name} {\n${model.fields.map((field) => `    private ${renderType(field.type, language)} ${field.name};`).join("\n")}\n}`,
    );
    if (root.kind !== "model")
      declarations.push(
        `public class ${rootName} {\n    private ${renderType(root, language)} value;\n}`,
      );
    return `import java.util.List;\n\n${declarations.join("\n\n")}`;
  }
  if (language === "python") {
    const declarations = models.map(
      (model) =>
        `@dataclass\nclass ${model.name}:\n${model.fields.length ? model.fields.map((field) => `    ${snake(field.name)}: ${renderType(field.type, language)}${field.optional ? " | None = None" : ""}`).join("\n") : "    pass"}`,
    );
    if (root.kind !== "model")
      declarations.push(`${rootName} = ${renderType(root, language)}`);
    return `from dataclasses import dataclass\nfrom typing import Any\n\n${declarations.join("\n\n")}`;
  }
  if (language === "csharp") {
    const declarations = models.map(
      (model) =>
        `public class ${model.name}\n{\n${model.fields.map((field) => `    [JsonPropertyName("${field.jsonName}")]\n    public ${renderType(field.type, language)} ${pascal(field.name)} { get; set; }`).join("\n\n")}\n}`,
    );
    if (root.kind !== "model")
      declarations.push(
        `public class ${rootName}\n{\n    public ${renderType(root, language)} Value { get; set; }\n}`,
      );
    return `using System.Collections.Generic;\nusing System.Text.Json.Serialization;\n\n${declarations.join("\n\n")}`;
  }
  return [
    ...models.map(
      (model) =>
        `#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]\npub struct ${model.name} {\n${model.fields.map((field) => `    #[serde(rename = "${field.jsonName}")]\n    pub ${snake(field.name)}: ${field.optional ? `Option<${renderType(field.type, language)}>` : renderType(field.type, language)},`).join("\n")}\n}`,
    ),
    root.kind !== "model"
      ? `pub type ${rootName} = ${renderType(root, language)};`
      : "",
  ]
    .filter(Boolean)
    .join("\n\n");
}

export async function generateDataStructure(
  input: CodegenInput,
): Promise<ToolExecutionResult<CodegenOutput>> {
  try {
    const parsed = parseStructuredData(input.sourceFormat, input.text);
    if (!parsed.ok) return parsed;
    const rootName = pascal(input.rootName);
    const { root, models } = inferModels(parsed.value, rootName);
    const text = render(models, root, input.language, rootName);
    return {
      ok: true,
      value: {
        text: `${text.replace(/\s+$/, "")}\n`,
        fileName: `${rootName}.${extensions[input.language]}`,
        mimeType: "text/plain",
      },
    };
  } catch (error) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message:
          error instanceof Error ? error.message : "Code generation failed.",
      },
    };
  }
}
