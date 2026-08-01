import {
  imageTransformationWorkerTimeoutMs,
  imageTransformationWorkerUrl,
  type ImageCompressionBatchArchiveResult,
  type ImageCompressionResult,
  type ImageConversionBatchArchiveResult,
  type ImageConversionResult,
  type ImageCropBatchArchiveResult,
  type ImageCropResult,
  type FaviconPackageResult,
  type PwaIconPackageResult,
  type ImageResizeBatchArchiveResult,
  type ImageResizeResult,
  type SvgPngResult,
  type ImageTransformationWorkerRequest,
} from "@/lib/tools/image-transformation/types";
import type {
  ToolExecutionOptions,
  ToolExecutionResult,
  ToolExecutor,
} from "@/lib/tools/types";
import type {
  WorkerToolRequest,
  WorkerToolResponse,
} from "./worker-tool-executor";

export class ImageTransformationWorkerExecutor<Output> implements ToolExecutor<
  ImageTransformationWorkerRequest,
  Output
> {
  execute(
    input: ImageTransformationWorkerRequest,
    options: ToolExecutionOptions = {},
  ): Promise<ToolExecutionResult<Output>> {
    return new Promise((resolve) => {
      if (options.signal?.aborted) {
        resolve({
          ok: false,
          error: { code: "CANCELLED", message: "Processing cancelled." },
        });
        return;
      }
      const worker = new Worker(imageTransformationWorkerUrl, {
        type: "module",
      });
      const id = crypto.randomUUID();
      let settled = false;
      const finish = (result: ToolExecutionResult<Output>) => {
        if (settled) return;
        settled = true;
        globalThis.clearTimeout(timer);
        worker.terminate();
        options.signal?.removeEventListener("abort", abort);
        if (result.ok)
          options.onProgress?.({ phase: "complete", completed: 1, total: 1 });
        resolve(result);
      };
      const abort = () =>
        finish({
          ok: false,
          error: { code: "CANCELLED", message: "Processing cancelled." },
        });
      const timer = globalThis.setTimeout(
        () =>
          finish({
            ok: false,
            error: {
              code: "LIMIT_EXCEEDED",
              message: "Image processing exceeded the safe execution time.",
              path: "timeout",
            },
          }),
        imageTransformationWorkerTimeoutMs,
      );
      worker.onmessage = (event: MessageEvent<WorkerToolResponse<Output>>) => {
        if (event.data.id === id) finish(event.data.result);
      };
      worker.onerror = (event) =>
        finish({
          ok: false,
          error: {
            code: "INTERNAL_ERROR",
            message:
              event.message ||
              "The image worker is unavailable. Open this tool online once before using it offline.",
            path: "worker",
          },
        });
      options.signal?.addEventListener("abort", abort, { once: true });
      options.onProgress?.({ phase: "processing", completed: 0, total: 1 });
      const message: WorkerToolRequest<ImageTransformationWorkerRequest> = {
        id,
        input,
      };
      if (input.task === "svg-png") worker.postMessage(message, [input.bitmap]);
      else worker.postMessage(message);
    });
  }
}

export const imageTransformationWorkerExecutor =
  new ImageTransformationWorkerExecutor<ImageResizeResult>();

export const imageResizeBatchArchiveWorkerExecutor =
  new ImageTransformationWorkerExecutor<ImageResizeBatchArchiveResult>();

export const imageCompressionWorkerExecutor =
  new ImageTransformationWorkerExecutor<ImageCompressionResult>();

export const imageCompressionBatchArchiveWorkerExecutor =
  new ImageTransformationWorkerExecutor<ImageCompressionBatchArchiveResult>();

export const imageConversionWorkerExecutor =
  new ImageTransformationWorkerExecutor<ImageConversionResult>();

export const imageConversionBatchArchiveWorkerExecutor =
  new ImageTransformationWorkerExecutor<ImageConversionBatchArchiveResult>();

export const imageCropWorkerExecutor =
  new ImageTransformationWorkerExecutor<ImageCropResult>();

export const imageCropBatchArchiveWorkerExecutor =
  new ImageTransformationWorkerExecutor<ImageCropBatchArchiveResult>();

export const faviconPackageWorkerExecutor =
  new ImageTransformationWorkerExecutor<FaviconPackageResult>();

export const pwaIconPackageWorkerExecutor =
  new ImageTransformationWorkerExecutor<PwaIconPackageResult>();

export const svgPngWorkerExecutor =
  new ImageTransformationWorkerExecutor<SvgPngResult>();
