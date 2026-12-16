import type { ToolExecutionResult, ToolProgress } from "@/lib/tools/types";

export interface WorkerToolRequest<Input> {
  id: string;
  input: Input;
}

export interface WorkerToolResponse<Output> {
  id: string;
  result: ToolExecutionResult<Output>;
}

export interface WorkerProgressResponse {
  id: string;
  progress: ToolProgress;
}

export type WorkerResponseMessage<Output> =
  WorkerToolResponse<Output> | WorkerProgressResponse;
