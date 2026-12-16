import type {
  MarkdownRequest,
  MarkdownResponse,
} from "@/lib/tools/markdown/types";

import { createWorkerToolExecutor } from "../worker-tool-executor";

export const markdownWorkerExecutor = createWorkerToolExecutor<
  MarkdownRequest,
  MarkdownResponse
>({ worker: "markdown" });
