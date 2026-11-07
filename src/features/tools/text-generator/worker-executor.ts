import type {
  TextGeneratorRequest,
  TextGeneratorResponse,
} from "@/lib/tools/text-generator/types";
import { createWorkerToolExecutor } from "../worker-tool-executor";

export const textGeneratorWorkerExecutor = createWorkerToolExecutor<
  TextGeneratorRequest,
  TextGeneratorResponse
>({
  workerUrl: "/workers/text-generator.worker.js",
  timeoutMs: 10_000,
  label: "Text generation",
});
