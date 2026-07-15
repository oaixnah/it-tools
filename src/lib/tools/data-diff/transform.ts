import { applyPatch, type Operation } from "fast-json-patch/module/core";
import { compare } from "fast-json-patch/module/duplex";

import {
  parseStructuredData,
  serializeStructuredData,
} from "@/lib/tools/data-format/transform";
import type {
  JsonValue,
  StructuredDataFormat,
} from "@/lib/tools/data-format/types";
import type { ToolError, ToolExecutionResult } from "@/lib/tools/types";
import type {
  DataDiffEntry,
  DataDiffInput,
  DataDiffOutput,
  JsonPatchOperation,
  JsonValueType,
  StructureDiffEntry,
} from "./types";

const outputMetadata: Record<
  StructuredDataFormat,
  { extension: string; mimeType: string }
> = {
  json: { extension: "json", mimeType: "application/json" },
  yaml: { extension: "yaml", mimeType: "application/yaml" },
  xml: { extension: "xml", mimeType: "application/xml" },
  toml: { extension: "toml", mimeType: "application/toml" },
  ini: { extension: "ini", mimeType: "text/plain" },
  properties: { extension: "properties", mimeType: "text/plain" },
};

function withField(
  error: ToolError,
  field: NonNullable<ToolError["field"]>,
): ToolExecutionResult<never> {
  return { ok: false, error: { ...error, field } };
}

function valueType(value: JsonValue): JsonValueType {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  if (typeof value === "object") return "object";
  if (typeof value === "boolean") return "boolean";
  if (typeof value === "number") return "number";
  return "string";
}

function isObject(value: JsonValue): value is Record<string, JsonValue> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function escapePointerToken(token: string) {
  return token.replaceAll("~", "~0").replaceAll("/", "~1");
}

function childPath(path: string, token: string | number) {
  return `${path}/${escapePointerToken(String(token))}`;
}

function canonicalize(value: JsonValue): JsonValue {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (isObject(value)) {
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((key) => [key, canonicalize(value[key])]),
    );
  }
  return value;
}

function valuesEqual(left: JsonValue, right: JsonValue): boolean {
  if (left === right) return true;
  if (valueType(left) !== valueType(right)) return false;
  if (Array.isArray(left) && Array.isArray(right)) {
    return (
      left.length === right.length &&
      left.every((entry, index) => valuesEqual(entry, right[index]))
    );
  }
  if (isObject(left) && isObject(right)) {
    const leftKeys = Object.keys(left).sort();
    const rightKeys = Object.keys(right).sort();
    return (
      leftKeys.length === rightKeys.length &&
      leftKeys.every(
        (key, index) =>
          key === rightKeys[index] && valuesEqual(left[key], right[key]),
      )
    );
  }
  return false;
}

function collectDiffs(
  left: JsonValue,
  right: JsonValue,
  path: string,
  dataDiff: DataDiffEntry[],
  structureDiff: StructureDiffEntry[],
) {
  const beforeType = valueType(left);
  const afterType = valueType(right);

  if (beforeType !== afterType) {
    dataDiff.push({
      path,
      kind: "type-changed",
      before: left,
      after: right,
      beforeType,
      afterType,
    });
    structureDiff.push({
      path,
      kind: "type-changed",
      beforeType,
      afterType,
    });
    return;
  }

  if (Array.isArray(left) && Array.isArray(right)) {
    const sharedLength = Math.min(left.length, right.length);
    for (let index = 0; index < sharedLength; index += 1) {
      collectDiffs(
        left[index],
        right[index],
        childPath(path, index),
        dataDiff,
        structureDiff,
      );
    }
    for (let index = sharedLength; index < left.length; index += 1) {
      const entryPath = childPath(path, index);
      const entryType = valueType(left[index]);
      dataDiff.push({
        path: entryPath,
        kind: "removed",
        before: left[index],
        beforeType: entryType,
      });
      structureDiff.push({
        path: entryPath,
        kind: "removed",
        beforeType: entryType,
      });
    }
    for (let index = sharedLength; index < right.length; index += 1) {
      const entryPath = childPath(path, index);
      const entryType = valueType(right[index]);
      dataDiff.push({
        path: entryPath,
        kind: "added",
        after: right[index],
        afterType: entryType,
      });
      structureDiff.push({
        path: entryPath,
        kind: "added",
        afterType: entryType,
      });
    }
    return;
  }

  if (isObject(left) && isObject(right)) {
    const keys = [
      ...new Set([...Object.keys(left), ...Object.keys(right)]),
    ].sort();
    for (const key of keys) {
      const entryPath = childPath(path, key);
      const hasLeft = Object.prototype.hasOwnProperty.call(left, key);
      const hasRight = Object.prototype.hasOwnProperty.call(right, key);
      if (!hasLeft) {
        const entryType = valueType(right[key]);
        dataDiff.push({
          path: entryPath,
          kind: "added",
          after: right[key],
          afterType: entryType,
        });
        structureDiff.push({
          path: entryPath,
          kind: "added",
          afterType: entryType,
        });
      } else if (!hasRight) {
        const entryType = valueType(left[key]);
        dataDiff.push({
          path: entryPath,
          kind: "removed",
          before: left[key],
          beforeType: entryType,
        });
        structureDiff.push({
          path: entryPath,
          kind: "removed",
          beforeType: entryType,
        });
      } else {
        collectDiffs(left[key], right[key], entryPath, dataDiff, structureDiff);
      }
    }
    return;
  }

  if (!valuesEqual(left, right)) {
    dataDiff.push({
      path,
      kind: "changed",
      before: left,
      after: right,
      beforeType,
      afterType,
    });
  }
}

function generatePatch(
  left: JsonValue,
  right: JsonValue,
): JsonPatchOperation[] {
  if (valuesEqual(left, right)) return [];
  const leftType = valueType(left);
  const rightType = valueType(right);
  if (
    leftType !== rightType ||
    (!Array.isArray(left) && !isObject(left)) ||
    (!Array.isArray(right) && !isObject(right))
  ) {
    return [{ op: "replace", path: "", value: canonicalize(right) }];
  }
  return compare(
    canonicalize(left) as object | JsonValue[],
    canonicalize(right) as object | JsonValue[],
  ) as JsonPatchOperation[];
}

function parsePatch(text: string): ToolExecutionResult<JsonPatchOperation[]> {
  if (!text.trim()) {
    return {
      ok: false,
      error: {
        code: "EMPTY_INPUT",
        message: "Patch input is empty.",
        field: "patch",
      },
    };
  }

  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch (error) {
    return {
      ok: false,
      error: {
        code: "INVALID_PATCH",
        message: error instanceof Error ? error.message : "Invalid JSON Patch.",
        field: "patch",
      },
    };
  }

  if (!Array.isArray(value)) {
    return {
      ok: false,
      error: {
        code: "INVALID_PATCH",
        message: "A JSON Patch document must be an array of operations.",
        field: "patch",
      },
    };
  }
  return { ok: true, value: value as JsonPatchOperation[] };
}

function applyJsonPatch(
  base: JsonValue,
  patch: JsonPatchOperation[],
): ToolExecutionResult<JsonValue> {
  try {
    const result = applyPatch(
      canonicalize(base),
      patch as Operation[],
      true,
      false,
      true,
    );
    return { ok: true, value: result.newDocument as JsonValue };
  } catch (error) {
    return {
      ok: false,
      error: {
        code: "INVALID_PATCH",
        message:
          error instanceof Error
            ? error.message
            : "Unable to apply JSON Patch.",
        field: "patch",
      },
    };
  }
}

export function transformDataDiff(
  input: DataDiffInput,
): ToolExecutionResult<DataDiffOutput> {
  if (input.operation === "compare") {
    const left = parseStructuredData(input.left.format, input.left.text);
    if (!left.ok) return withField(left.error, "left");
    const right = parseStructuredData(input.right.format, input.right.text);
    if (!right.ok) return withField(right.error, "right");

    const dataDiff: DataDiffEntry[] = [];
    const structureDiff: StructureDiffEntry[] = [];
    collectDiffs(left.value, right.value, "", dataDiff, structureDiff);
    const patch = generatePatch(left.value, right.value);
    const verification = applyJsonPatch(left.value, patch);
    if (!verification.ok || !valuesEqual(verification.value, right.value)) {
      return {
        ok: false,
        error: {
          code: "INTERNAL_ERROR",
          message: "The generated patch did not reproduce the right input.",
        },
      };
    }

    return {
      ok: true,
      value: {
        operation: "compare",
        dataDiff,
        structureDiff,
        patch,
        patchText: JSON.stringify(patch, null, 2),
        fileName: "data.patch.json",
        mimeType: "application/json-patch+json",
      },
    };
  }

  const base = parseStructuredData(input.base.format, input.base.text);
  if (!base.ok) return withField(base.error, "base");
  const patch = parsePatch(input.patchText);
  if (!patch.ok) return patch;
  const applied = applyJsonPatch(base.value, patch.value);
  if (!applied.ok) return applied;
  const serialized = serializeStructuredData(input.base.format, applied.value);
  if (!serialized.ok) return withField(serialized.error, "base");
  const metadata = outputMetadata[input.base.format];

  return {
    ok: true,
    value: {
      operation: "apply",
      text: serialized.value,
      format: input.base.format,
      fileName: `patched.${metadata.extension}`,
      mimeType: metadata.mimeType,
    },
  };
}
