import type {
  CompressionRequest,
  CompressionResponse,
} from "@/lib/tools/compression/types";
import { createWorkerToolExecutor } from "../worker-tool-executor";

export const compressionWorkerExecutor = createWorkerToolExecutor<
  CompressionRequest,
  CompressionResponse
>({ worker: "compression" });
