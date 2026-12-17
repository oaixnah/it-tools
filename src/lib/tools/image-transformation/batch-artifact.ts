import {
  createFileBatchArtifactContract,
  type FileBatchArtifactContract,
} from "../file-batch/artifact-contract";
import type { FileBatchSnapshot } from "../file-batch/types";
import {
  rasterImageMimeTypes,
  type RasterImageBatchArchiveInput,
  type RasterImageMimeType,
} from "./types";

export function numberedRasterImageOutputName(
  fileName: string,
  ordinal: number,
) {
  const dot = fileName.lastIndexOf(".");
  const suffix = `-${String(ordinal).padStart(3, "0")}`;
  return dot > 0
    ? `${fileName.slice(0, dot)}${suffix}${fileName.slice(dot)}`
    : `${fileName}${suffix}`;
}

export function collectRasterImageArchiveOutputs(
  snapshot: FileBatchSnapshot,
): RasterImageBatchArchiveInput[] {
  return snapshot.items.flatMap((item, index) => {
    const mediaType = item.output?.mediaType;
    if (
      !item.output ||
      !rasterImageMimeTypes.includes(mediaType as RasterImageMimeType)
    )
      return [];
    return [
      {
        ordinal: index + 1,
        blob: item.output.blob,
        mimeType: mediaType as RasterImageMimeType,
      },
    ];
  });
}

export function createRasterImageBatchArtifactContract<
  TResult = never,
>(): FileBatchArtifactContract<TResult, RasterImageBatchArchiveInput[]> {
  return createFileBatchArtifactContract(
    "raster-image-archive",
    ({ snapshot }) => ({
      ok: true,
      value: collectRasterImageArchiveOutputs(snapshot),
    }),
  );
}
