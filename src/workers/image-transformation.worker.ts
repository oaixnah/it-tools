import type {
  WorkerToolRequest,
  WorkerToolResponse,
} from "../features/tools/worker-tool-executor";
import {
  browserImageResizeRuntime,
  executeImageResize,
} from "../lib/tools/image-transformation/resize";
import type {
  ImageResizeResult,
  ImageTransformationWorkerRequest,
} from "../lib/tools/image-transformation/types";

self.onmessage = async (
  event: MessageEvent<WorkerToolRequest<ImageTransformationWorkerRequest>>,
) => {
  const { input } = event.data;
  const result = await executeImageResize(
    input.file,
    input.options,
    browserImageResizeRuntime,
  );
  const response: WorkerToolResponse<ImageResizeResult> = {
    id: event.data.id,
    result,
  };
  self.postMessage(response);
};

export {};
