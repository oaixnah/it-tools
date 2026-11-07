import type { RegexRequest, RegexResponse } from "@/lib/tools/regex/types";
import { createWorkerToolExecutor } from "../worker-tool-executor";

export const regexWorkerExecutor = createWorkerToolExecutor<
  RegexRequest,
  RegexResponse
>({ workerUrl: "/workers/regex.worker.js", timeoutMs: 2_000, label: "Regex" });
