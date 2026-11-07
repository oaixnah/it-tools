import type {
  AdvancedTableWorkerRequest,
  AdvancedTableWorkerResponse,
} from "../features/tools/delimited-data/advanced-worker-messages";
import { executeTabularTask } from "../lib/tools/tabular/transform";

self.onmessage = async (event: MessageEvent<AdvancedTableWorkerRequest>) => {
  const { id, task } = event.data;
  const progress: AdvancedTableWorkerResponse = {
    id,
    progress: { phase: task.kind, completed: 0, total: 1 },
  };
  self.postMessage(progress);
  const result: AdvancedTableWorkerResponse = {
    id,
    result: await executeTabularTask(task),
  };
  self.postMessage(result);
};

export {};
