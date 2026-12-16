import type { ToolExecutionResult } from "@/lib/tools/types";
import type { TextToolRequest, TextToolResponse } from "@/lib/tools/text/types";

export interface TextWorkerRequest {
  id: string;
  input: TextToolRequest;
}

export interface TextWorkerResponse {
  id: string;
  result: ToolExecutionResult<TextToolResponse>;
}
