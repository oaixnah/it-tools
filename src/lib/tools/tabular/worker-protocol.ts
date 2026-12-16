import type { ToolExecutionResult, ToolProgress } from "@/lib/tools/types";
import type { TabularTask, TabularTaskOutput } from "@/lib/tools/tabular/types";

export interface AdvancedTableWorkerRequest {
  id: string;
  task: TabularTask;
}

export type AdvancedTableWorkerResponse =
  | { id: string; progress: ToolProgress }
  | { id: string; result: ToolExecutionResult<TabularTaskOutput> };
