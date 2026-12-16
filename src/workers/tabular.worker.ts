import { registerWorkerHandler } from "../lib/workers/handler";
import { executeTabularTask } from "../lib/tools/tabular/transform";
import type { AdvancedTableWorkerRequest } from "../lib/tools/tabular/worker-protocol";

registerWorkerHandler(
  "tabular",
  async (
    { task }: AdvancedTableWorkerRequest,
    { postProgress, postResponse },
  ) => {
    postProgress({ phase: task.kind, completed: 0, total: 1 });
    postResponse(await executeTabularTask(task));
  },
);

export {};
