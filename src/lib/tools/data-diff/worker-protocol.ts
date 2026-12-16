import type {
  DataDiffInput,
  DataDiffOutput,
} from "@/lib/tools/data-diff/types";
import type { ToolExecutionResult } from "@/lib/tools/types";

export interface DataDiffWorkerRequest {
  id: string;
  input: DataDiffInput;
}

export interface DataDiffWorkerResponse {
  id: string;
  result: ToolExecutionResult<DataDiffOutput>;
}
