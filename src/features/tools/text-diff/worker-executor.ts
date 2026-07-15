import type {
  TextDiffRequest,
  TextDiffResponse,
} from "@/lib/tools/text-diff/types";
import { createWorkerToolExecutor } from "../worker-tool-executor";

export const textDiffWorkerExecutor = createWorkerToolExecutor<
  TextDiffRequest,
  TextDiffResponse
>({
  workerUrl: "/workers/text-diff.worker.js",
  timeoutMs: 5_000,
  label: "Text diff",
});
