import type {
  ImageCompressionBatchArchiveResult,
  ImageCompressionResult,
  ImageConversionBatchArchiveResult,
  ImageConversionResult,
  ImageCropBatchArchiveResult,
  ImageCropResult,
  FaviconPackageResult,
  PwaIconPackageResult,
  ImageResizeBatchArchiveResult,
  ImageResizeResult,
  SvgPngResult,
  ImageTransformationWorkerRequest,
} from "@/lib/tools/image-transformation/types";
import type {
  ToolExecutionOptions,
  ToolExecutionResult,
  ToolExecutor,
} from "@/lib/tools/types";
import {
  executeWorkerTask,
  workerCompleteProgress,
  workerProcessingProgress,
} from "@/lib/workers/executor";

export class ImageTransformationWorkerExecutor<Output> implements ToolExecutor<
  ImageTransformationWorkerRequest,
  Output
> {
  execute(
    input: ImageTransformationWorkerRequest,
    options: ToolExecutionOptions = {},
  ): Promise<ToolExecutionResult<Output>> {
    return executeWorkerTask<ImageTransformationWorkerRequest, Output>(
      input,
      options,
      {
        worker: "image-transformation",
        initialProgress: workerProcessingProgress,
        completeProgress: workerCompleteProgress,
        transfers: (input) =>
          input.task === "svg-png" ? [input.bitmap] : undefined,
        timeoutPath: "timeout",
        workerError: {
          fallback:
            "The image worker is unavailable. Open this tool online once before using it offline.",
          path: "worker",
        },
      },
    );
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
