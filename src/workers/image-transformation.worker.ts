import { registerWorkerHandler } from "../lib/workers/handler";
import type { WorkerToolRequest } from "../lib/workers/protocol";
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
  browserImageCropRuntime,
  executeImageCrop,
} from "../lib/tools/image-transformation/crop";
import {
  browserImageCropBatchArchiveRuntime,
  executeImageCropBatchArchive,
} from "../lib/tools/image-transformation/crop-batch";
import {
  browserFaviconPackageRuntime,
  executeFaviconPackage,
} from "../lib/tools/image-transformation/favicon-package";
import {
  browserPwaIconPackageRuntime,
  executePwaIconPackage,
} from "../lib/tools/image-transformation/pwa-icon-package";
import {
  browserImageResizeRuntime,
  executeImageResize,
} from "../lib/tools/image-transformation/resize";
import {
  browserImageResizeBatchArchiveRuntime,
  executeImageResizeBatchArchive,
} from "../lib/tools/image-transformation/resize-batch";
import {
  browserSvgPngRuntime,
  executeSvgPng,
} from "../lib/tools/image-transformation/svg-png";
import type { ImageTransformationWorkerRequest } from "../lib/tools/image-transformation/types";

registerWorkerHandler(
  "image-transformation",
  async (
    { input }: WorkerToolRequest<ImageTransformationWorkerRequest>,
    { postResponse },
  ) => {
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
    postResponse(result);
  },
);

export {};
