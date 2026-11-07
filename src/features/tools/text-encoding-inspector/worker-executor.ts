import type {
  TextEncodingInspectionResult,
  TextEncodingWorkerRequest,
} from "@/lib/tools/file-inspection/text-encoding-types";
import { FileInspectionWorkerExecutor } from "../file-inspection-worker-executor";

export const textEncodingWorkerExecutor = new FileInspectionWorkerExecutor<
  TextEncodingWorkerRequest,
  TextEncodingInspectionResult
>();
