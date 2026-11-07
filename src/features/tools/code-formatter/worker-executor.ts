import type {
  CodeFormatRequest,
  CodeFormatResponse,
} from "@/lib/tools/code-format/types";
import { createWorkerToolExecutor } from "../worker-tool-executor";

export const codeFormatWorkerExecutor = createWorkerToolExecutor<
  CodeFormatRequest,
  CodeFormatResponse
>({
  workerUrl: "/workers/code-format.worker.js",
  timeoutMs: 10_000,
  label: "Code formatting",
});
