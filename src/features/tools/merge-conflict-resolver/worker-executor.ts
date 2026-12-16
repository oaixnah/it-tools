import type {
  MergeConflictRequest,
  MergeConflictResponse,
} from "@/lib/tools/merge-conflict/types";
import { createWorkerToolExecutor } from "../worker-tool-executor";

export const mergeConflictWorkerExecutor = createWorkerToolExecutor<
  MergeConflictRequest,
  MergeConflictResponse
>({ worker: "merge-conflict" });
