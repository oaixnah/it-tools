import type { RegexRequest, RegexResponse } from "@/lib/tools/regex/types";
import { createWorkerToolExecutor } from "../worker-tool-executor";

export const regexWorkerExecutor = createWorkerToolExecutor<
  RegexRequest,
  RegexResponse
>({ worker: "regex" });
