import type {
  FileTypeInspectionResult,
  FileTypeWorkerRequest,
} from "@/lib/tools/file-inspection/types";
import { FileInspectionWorkerExecutor } from "../file-inspection-worker-executor";

export const fileInspectionWorkerExecutor = new FileInspectionWorkerExecutor<
  FileTypeWorkerRequest,
  FileTypeInspectionResult
>();
