import type {
  ArchiveCreationRequest,
  ArchiveExtractionRequest,
  ArchiveExtractionResult,
  CreatedArchive,
} from "@/lib/tools/archive-workflows/types";
import { createWorkerToolExecutor } from "./worker-tool-executor";

export const archiveCreationWorkerExecutor = createWorkerToolExecutor<
  ArchiveCreationRequest,
  CreatedArchive
>({ worker: "archive-creation" });

export const archiveExtractionWorkerExecutor = createWorkerToolExecutor<
  ArchiveExtractionRequest,
  ArchiveExtractionResult
>({ worker: "archive-extraction" });
