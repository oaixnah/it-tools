import type {
  MergeConflictRequest,
  MergeConflictResponse,
} from "@/lib/tools/merge-conflict/types";
import { createWorkerToolExecutor } from "../worker-tool-executor";

export const mergeConflictWorkerExecutor = createWorkerToolExecutor<
  MergeConflictRequest,
  MergeConflictResponse
>({
  workerUrl: "/workers/merge-conflict.worker.js",
  timeoutMs: 8_000,
  label: "Merge conflict resolution",
});
