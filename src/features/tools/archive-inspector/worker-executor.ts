import type {
  ArchiveInspectionResult,
  ArchiveWorkerRequest,
} from "@/lib/tools/file-inspection/archive-types";
import { FileInspectionWorkerExecutor } from "../file-inspection-worker-executor";

export const archiveInspectionWorkerExecutor = new FileInspectionWorkerExecutor<
  ArchiveWorkerRequest,
  ArchiveInspectionResult
>();
