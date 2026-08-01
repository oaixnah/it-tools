import {
  archiveWorkflowWorkerTimeoutMs,
  archiveWorkflowWorkerUrl,
  type ArchiveCreationRequest,
  type CreatedArchive,
} from "@/lib/tools/archive-workflows/types";
import { createWorkerToolExecutor } from "./worker-tool-executor";

export const archiveCreationWorkerExecutor = createWorkerToolExecutor<
  ArchiveCreationRequest,
  CreatedArchive
>({
  workerUrl: archiveWorkflowWorkerUrl,
  timeoutMs: archiveWorkflowWorkerTimeoutMs,
  label: "Archive creation",
});
