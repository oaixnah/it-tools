import type { ToolExecutionResult } from "@/lib/tools/types";
import type { CodegenInput, CodegenOutput } from "@/lib/tools/codegen/types";

export interface CodegenWorkerRequest {
  id: string;
  input: CodegenInput;
}

export interface CodegenWorkerResponse {
  id: string;
  result: ToolExecutionResult<CodegenOutput>;
}
