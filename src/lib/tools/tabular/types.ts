import type { ToolWarning } from "@/lib/tools/types";
import type {
  DataToSqlRequest,
  GeneratedDataSql,
} from "@/lib/tools/data-to-sql/types";

export const tabularWorkerUrl = "/workers/tabular.worker.js";

export type TabularFormat =
  "csv" | "tsv" | "json" | "markdown" | "sql" | "xlsx";
export type TabularCell = string | number | boolean | null;
export type TabularColumnType =
  "auto" | "string" | "integer" | "number" | "boolean" | "date";
export interface TabularColumn {
  id: string;
  name: string;
  type: TabularColumnType;
}
export interface TabularDataset {
  columns: TabularColumn[];
  rows: TabularCell[][];
  name?: string;
}
export interface TabularArtifact {
  text?: string;
  bytes?: Uint8Array;
  fileName: string;
  mimeType: string;
}
export type JoinType = "inner" | "left" | "full";
export type TabularTask =
  | {
      kind: "parse";
      input: string | Uint8Array;
      format: TabularFormat;
      options?: { hasHeader?: boolean; sheetName?: string };
    }
  | { kind: "export"; dataset: TabularDataset; format: TabularFormat }
  | {
      kind: "convert-column";
      dataset: TabularDataset;
      columnIndex: number;
      columnType: TabularColumnType;
      name?: string;
    }
  | { kind: "remove-column"; dataset: TabularDataset; columnIndex: number }
  | {
      kind: "move-column";
      dataset: TabularDataset;
      from: number;
      to: number;
    }
  | {
      kind: "deduplicate";
      dataset: TabularDataset;
      columnIndexes: number[];
    }
  | { kind: "append"; left: TabularDataset; right: TabularDataset }
  | {
      kind: "join";
      left: TabularDataset;
      right: TabularDataset;
      leftKey: number;
      rightKey: number;
      joinType: JoinType;
    }
  | {
      kind: "split";
      dataset: TabularDataset;
      options: { rowCount?: number; columnIndex?: number };
      format: TabularFormat;
    }
  | { kind: "data-to-sql"; request: DataToSqlRequest };

export type TabularTaskOutput =
  | {
      kind: "parsed";
      dataset: TabularDataset;
      sheetNames?: string[];
      warnings?: ToolWarning[];
    }
  | { kind: "dataset"; dataset: TabularDataset }
  | { kind: "artifact"; artifact: TabularArtifact }
  | { kind: "generated-sql"; result: GeneratedDataSql };
