import type { ToolExecutionResult } from "@/lib/tools/types";
import type {
  DelimitedWorkerInput,
  DelimitedWorkerOutput,
} from "@/lib/tools/delimited-data/types";

export interface DelimitedWorkerRequest {
  id: string;
  input: DelimitedWorkerInput;
}

export interface DelimitedWorkerResponse {
  id: string;
  result: ToolExecutionResult<DelimitedWorkerOutput>;
}
