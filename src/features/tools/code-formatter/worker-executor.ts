import type {
  CodeFormatRequest,
  CodeFormatResponse,
} from "@/lib/tools/code-format/types";
import { createWorkerToolExecutor } from "../worker-tool-executor";

export const codeFormatWorkerExecutor = createWorkerToolExecutor<
  CodeFormatRequest,
  CodeFormatResponse
>({ worker: "code-format" });
