import type {
  ToolExecutionOptions,
  ToolExecutionResult,
  ToolExecutor,
} from "@/lib/tools/types";
import type { TabularTask, TabularTaskOutput } from "@/lib/tools/tabular/types";
import { executeWorkerTask } from "@/lib/workers/executor";

export class AdvancedTableWorkerExecutor implements ToolExecutor<
  TabularTask,
  TabularTaskOutput
> {
  execute(
    task: TabularTask,
    options: ToolExecutionOptions = {},
  ): Promise<ToolExecutionResult<TabularTaskOutput>> {
    return executeWorkerTask<TabularTask, TabularTaskOutput>(task, options, {
      worker: "tabular",
      request: (task, id) => ({ id, task }),
      workerError: { mapMessage: (message) => message },
    });
  }
}

export const advancedTableWorkerExecutor = new AdvancedTableWorkerExecutor();
