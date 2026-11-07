import type {
  EncodingRequest,
  EncodingResponse,
} from "@/lib/tools/encoding/types";
import { createWorkerToolExecutor } from "../worker-tool-executor";

export const encodingWorkerExecutor = createWorkerToolExecutor<
  EncodingRequest,
  EncodingResponse
>({
  workerUrl: "/workers/encoding.worker.js",
  timeoutMs: 10_000,
  label: "Encoding conversion",
});
