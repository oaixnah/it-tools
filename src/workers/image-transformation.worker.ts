import type {
  WorkerToolRequest,
  WorkerToolResponse,
} from "../features/tools/worker-tool-executor";
import {
  browserImageResizeRuntime,
  executeImageResize,
} from "../lib/tools/image-transformation/resize";
import {
  browserImageResizeBatchArchiveRuntime,
  executeImageResizeBatchArchive,
} from "../lib/tools/image-transformation/resize-batch";
import { executeImageCompression } from "../lib/tools/image-transformation/compress";
import {
  browserImageCompressionBatchArchiveRuntime,
  executeImageCompressionBatchArchive,
} from "../lib/tools/image-transformation/compression-batch";
import { executeImageConversion } from "../lib/tools/image-transformation/convert";
import {
  browserImageConversionBatchArchiveRuntime,
  executeImageConversionBatchArchive,
} from "../lib/tools/image-transformation/conversion-batch";
import {
  browserImageCropBatchArchiveRuntime,
  executeImageCropBatchArchive,
} from "../lib/tools/image-transformation/crop-batch";
import {
  browserImageCropRuntime,
  executeImageCrop,
} from "../lib/tools/image-transformation/crop";
import {
  browserFaviconPackageRuntime,
  executeFaviconPackage,
} from "../lib/tools/image-transformation/favicon-package";
import {
  browserPwaIconPackageRuntime,
  executePwaIconPackage,
} from "../lib/tools/image-transformation/pwa-icon-package";
import {
  browserSvgPngRuntime,
  executeSvgPng,
} from "../lib/tools/image-transformation/svg-png";
import type {
  ImageTransformationResult,
  ImageTransformationWorkerRequest,
} from "../lib/tools/image-transformation/types";

self.onmessage = async (
  event: MessageEvent<WorkerToolRequest<ImageTransformationWorkerRequest>>,
) => {
  const { input } = event.data;
  const result =
    input.task === "resize"
      ? await executeImageResize(
          input.file,
          input.options,
          browserImageResizeRuntime,
        )
      : input.task === "resize-batch-archive"
        ? await executeImageResizeBatchArchive(
            input.outputs,
            browserImageResizeBatchArchiveRuntime,
          )
        : input.task === "compress"
          ? await executeImageCompression(
              input.file,
              input.options,
              browserImageResizeRuntime,
            )
          : input.task === "compression-batch-archive"
            ? await executeImageCompressionBatchArchive(
                input.outputs,
                browserImageCompressionBatchArchiveRuntime,
              )
            : input.task === "convert"
              ? await executeImageConversion(
                  input.file,
                  input.options,
                  browserImageResizeRuntime,
                )
              : input.task === "conversion-batch-archive"
                ? await executeImageConversionBatchArchive(
                    input.outputs,
                    browserImageConversionBatchArchiveRuntime,
                  )
                : input.task === "crop"
                  ? await executeImageCrop(
                      input.file,
                      input.options,
                      browserImageCropRuntime,
                    )
                  : input.task === "crop-batch-archive"
                    ? await executeImageCropBatchArchive(
                        input.outputs,
                        browserImageCropBatchArchiveRuntime,
                      )
                    : input.task === "favicon-package"
                      ? await executeFaviconPackage(
                          input.file,
                          browserFaviconPackageRuntime,
                        )
                      : input.task === "pwa-icon-package"
                        ? await executePwaIconPackage(
                            input.file,
                            input.options,
                            browserPwaIconPackageRuntime,
                          )
                        : await executeSvgPng(
                            input.bitmap,
                            input.width,
                            input.height,
                            browserSvgPngRuntime,
                          );
  const response: WorkerToolResponse<ImageTransformationResult> = {
    id: event.data.id,
    result,
  };
  self.postMessage(response);
};

export {};
