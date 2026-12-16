import type {
  TextDiffRequest,
  TextDiffResponse,
} from "@/lib/tools/text-diff/types";
import { createWorkerToolExecutor } from "../worker-tool-executor";

export const textDiffWorkerExecutor = createWorkerToolExecutor<
  TextDiffRequest,
  TextDiffResponse
>({ worker: "text-diff" });
