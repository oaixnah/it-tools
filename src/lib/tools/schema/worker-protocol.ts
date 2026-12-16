import type { ToolExecutionResult, ToolProgress } from "@/lib/tools/types";
import type {
  SchemaToolInput,
  SchemaToolOutput,
} from "@/lib/tools/schema/types";

export interface SchemaWorkerRequest {
  id: string;
  input: SchemaToolInput;
}

export type SchemaWorkerResponse =
  | { id: string; progress: ToolProgress }
  | { id: string; result: ToolExecutionResult<SchemaToolOutput> };
