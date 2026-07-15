import AjvDraft7, { type ErrorObject, type AnySchema } from "ajv";
import Ajv2019 from "ajv/dist/2019";
import Ajv2020 from "ajv/dist/2020";
import addFormats from "ajv-formats";
import { generate } from "json-schema-faker";

import type { JsonValue } from "@/lib/tools/data-format/types";
import type { ToolExecutionResult } from "@/lib/tools/types";
import type { SchemaIssue, SchemaToolInput, SchemaToolOutput } from "./types";

const DRAFT_7 = "http://json-schema.org/draft-07/schema#";
const DRAFT_2020 = "https://json-schema.org/draft/2020-12/schema";

function parseJson(text: string | undefined, label: string): JsonValue {
  if (!text?.trim()) throw new Error(`${label} is empty.`);
  try {
    return JSON.parse(text) as JsonValue;
  } catch (error) {
    throw new Error(
      `${label}: ${error instanceof Error ? error.message : "Invalid JSON."}`,
    );
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function rejectRemoteRefs(value: unknown): void {
  if (Array.isArray(value)) {
    value.forEach(rejectRemoteRefs);
    return;
  }
  if (!isObject(value)) return;
  if (typeof value.$ref === "string" && !value.$ref.startsWith("#")) {
    throw new Error("Remote JSON Schema references are disabled.");
  }
  Object.values(value).forEach(rejectRemoteRefs);
}

function createValidator(schema: Record<string, unknown>) {
  const declared =
    typeof schema.$schema === "string" ? schema.$schema : DRAFT_2020;
  const ajv = declared.includes("draft-07")
    ? new AjvDraft7({ allErrors: true, strict: false })
    : declared.includes("2019-09")
      ? new Ajv2019({ allErrors: true, strict: false })
      : new Ajv2020({ allErrors: true, strict: false });
  addFormats(ajv);
  return ajv.compile(schema as AnySchema);
}

function issuesOf(errors: ErrorObject[] | null | undefined): SchemaIssue[] {
  return (errors ?? []).map((error) => ({
    instancePath: error.instancePath || "/",
    schemaPath: error.schemaPath,
    message: error.message ?? "Validation failed.",
  }));
}

function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (isObject(value)) {
    return `{${Object.keys(value)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${canonical(value[key])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value);
}

function mergeSchemas(
  schemas: Record<string, unknown>[],
): Record<string, unknown> {
  const unique = [
    ...new Map(schemas.map((schema) => [canonical(schema), schema])).values(),
  ];
  return unique.length === 1 ? unique[0] : { anyOf: unique };
}

function inferSchema(value: JsonValue): Record<string, unknown> {
  if (value === null) return { type: "null" };
  if (typeof value === "boolean") return { type: "boolean" };
  if (typeof value === "string") return { type: "string" };
  if (typeof value === "number") {
    return { type: Number.isInteger(value) ? "integer" : "number" };
  }
  if (Array.isArray(value)) {
    return {
      type: "array",
      items: value.length ? mergeSchemas(value.map(inferSchema)) : true,
    };
  }
  const properties = Object.fromEntries(
    Object.entries(value).map(([key, child]) => [key, inferSchema(child)]),
  );
  return {
    type: "object",
    properties,
    required: Object.keys(properties),
  };
}

export function generateSchema(sample: JsonValue): Record<string, unknown> {
  return { $schema: DRAFT_2020, ...inferSchema(sample) };
}

function migrateDraft7(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(migrateDraft7);
  if (!isObject(value)) return value;
  const migrated: Record<string, unknown> = {};
  for (const [key, child] of Object.entries(value)) {
    if (key === "$schema") {
      migrated.$schema = DRAFT_2020;
    } else if (key === "definitions") {
      migrated.$defs = migrateDraft7(child);
    } else if (key === "$ref" && typeof child === "string") {
      migrated.$ref = child.replace(/^#\/definitions\//, "#/$defs/");
    } else if (key === "items" && Array.isArray(child)) {
      migrated.prefixItems = child.map(migrateDraft7);
      migrated.items =
        value.additionalItems === undefined
          ? true
          : migrateDraft7(value.additionalItems);
    } else if (key !== "additionalItems") {
      migrated[key] = migrateDraft7(child);
    }
  }
  return migrated;
}

function success(
  text: string,
  fileName: string,
  extra: Partial<SchemaToolOutput> = {},
): ToolExecutionResult<SchemaToolOutput> {
  return {
    ok: true,
    value: { text, fileName, mimeType: "application/json", ...extra },
  };
}

export async function executeSchemaTool(
  input: SchemaToolInput,
): Promise<ToolExecutionResult<SchemaToolOutput>> {
  try {
    if (input.mode === "generate") {
      const sample = parseJson(input.sampleText, "JSON sample");
      return success(
        `${JSON.stringify(generateSchema(sample), null, 2)}\n`,
        "schema.json",
      );
    }

    const rawSchema = parseJson(input.schemaText, "JSON Schema");
    if (!isObject(rawSchema)) throw new Error("JSON Schema must be an object.");
    rejectRemoteRefs(rawSchema);

    if (input.mode === "validate") {
      const data = parseJson(input.dataText, "JSON data");
      const validate = createValidator(rawSchema);
      const valid = Boolean(validate(data));
      const issues = issuesOf(validate.errors);
      return success(
        valid
          ? `${JSON.stringify(data, null, 2)}\n`
          : `${JSON.stringify(issues, null, 2)}\n`,
        valid ? "validated.json" : "validation-errors.json",
        { valid, issues },
      );
    }

    const count = Math.max(1, Math.min(100, input.count ?? 1));
    const seed = Number.isFinite(input.seed) ? Number(input.seed) : 1;
    const schema =
      rawSchema.$schema === DRAFT_7
        ? (migrateDraft7(rawSchema) as Record<string, unknown>)
        : rawSchema;
    const validate = createValidator(schema);
    const values: unknown[] = [];
    for (let index = 0; index < count; index += 1) {
      const generated = await generate(schema, {
        seed: seed + index,
        maxDepth: 5,
        validateSchemaVersion: true,
      });
      if (!validate(generated)) {
        throw new Error(
          `Generated mock failed validation: ${issuesOf(validate.errors)[0]?.message ?? "unknown error"}`,
        );
      }
      values.push(generated);
    }
    const value = count === 1 ? values[0] : values;
    return success(`${JSON.stringify(value, null, 2)}\n`, "mock.json", {
      valid: true,
    });
  } catch (error) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message:
          error instanceof Error ? error.message : "Schema processing failed.",
      },
    };
  }
}
