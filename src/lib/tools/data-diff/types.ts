import type {
  JsonValue,
  StructuredDataFormat,
} from "@/lib/tools/data-format/types";

export interface StructuredDocumentInput {
  text: string;
  format: StructuredDataFormat;
}

export type JsonPatchOperation =
  | { op: "add" | "replace" | "test"; path: string; value: JsonValue }
  | { op: "remove"; path: string }
  | { op: "move" | "copy"; path: string; from: string };

export type JsonValueType =
  "null" | "boolean" | "number" | "string" | "array" | "object";

export type DataDiffKind = "added" | "removed" | "changed" | "type-changed";

export interface DataDiffEntry {
  path: string;
  kind: DataDiffKind;
  before?: JsonValue;
  after?: JsonValue;
  beforeType?: JsonValueType;
  afterType?: JsonValueType;
}

export interface StructureDiffEntry {
  path: string;
  kind: Exclude<DataDiffKind, "changed">;
  beforeType?: JsonValueType;
  afterType?: JsonValueType;
}

export type DataDiffInput =
  | {
      operation: "compare";
      left: StructuredDocumentInput;
      right: StructuredDocumentInput;
    }
  | {
      operation: "apply";
      base: StructuredDocumentInput;
      patchText: string;
    };

export interface DataCompareOutput {
  operation: "compare";
  dataDiff: DataDiffEntry[];
  structureDiff: StructureDiffEntry[];
  patch: JsonPatchOperation[];
  patchText: string;
  fileName: "data.patch.json";
  mimeType: "application/json-patch+json";
}

export interface DataPatchOutput {
  operation: "apply";
  text: string;
  format: StructuredDataFormat;
  fileName: string;
  mimeType: string;
}

export type DataDiffOutput = DataCompareOutput | DataPatchOutput;
