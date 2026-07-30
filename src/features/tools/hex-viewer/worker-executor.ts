import type {
  HexPageResult,
  HexPageWorkerRequest,
} from "@/lib/tools/file-inspection/hex-types";
import { FileInspectionWorkerExecutor } from "../file-type-inspector/worker-executor";

export const hexPageWorkerExecutor = new FileInspectionWorkerExecutor<
  HexPageWorkerRequest,
  HexPageResult
>();
