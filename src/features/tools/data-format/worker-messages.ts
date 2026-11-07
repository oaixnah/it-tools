import type { ToolExecutionResult } from "@/lib/tools/types";
import type {
  DataTransformInput,
  DataTransformOutput,
} from "@/lib/tools/data-format/types";

export interface DataWorkerRequest {
  id: string;
  input: DataTransformInput;
}

export interface DataWorkerResponse {
  id: string;
  result: ToolExecutionResult<DataTransformOutput>;
}
