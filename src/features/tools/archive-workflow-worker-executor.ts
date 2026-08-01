import {
  archiveWorkflowWorkerTimeoutMs,
  archiveWorkflowWorkerUrl,
  type ArchiveCreationRequest,
  type ArchiveExtractionRequest,
  type ArchiveExtractionResult,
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

export const archiveExtractionWorkerExecutor = createWorkerToolExecutor<
  ArchiveExtractionRequest,
  ArchiveExtractionResult
>({
  workerUrl: archiveWorkflowWorkerUrl,
  timeoutMs: archiveWorkflowWorkerTimeoutMs,
  label: "Archive extraction",
});
