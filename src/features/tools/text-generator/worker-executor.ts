import type {
  TextGeneratorRequest,
  TextGeneratorResponse,
} from "@/lib/tools/text-generator/types";
import { createWorkerToolExecutor } from "../worker-tool-executor";

export const textGeneratorWorkerExecutor = createWorkerToolExecutor<
  TextGeneratorRequest,
  TextGeneratorResponse
>({ worker: "text-generator" });
