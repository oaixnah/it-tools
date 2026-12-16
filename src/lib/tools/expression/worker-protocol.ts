import type { ToolExecutionResult } from "@/lib/tools/types";
import type {
  ExpressionInput,
  ExpressionOutput,
} from "@/lib/tools/expression/types";

export interface ExpressionWorkerRequest {
  id: string;
  input: ExpressionInput;
}

export interface ExpressionWorkerResponse {
  id: string;
  result: ToolExecutionResult<ExpressionOutput>;
}
