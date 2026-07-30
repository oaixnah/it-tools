import type {
  HexPageResult,
  HexPageWorkerRequest,
} from "@/lib/tools/file-inspection/hex-types";
import { FileInspectionWorkerExecutor } from "../file-inspection-worker-executor";

export const hexPageWorkerExecutor = new FileInspectionWorkerExecutor<
  HexPageWorkerRequest,
  HexPageResult
>();
