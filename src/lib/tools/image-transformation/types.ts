export const rasterImageMimeTypes = [
  "image/png",
  "image/jpeg",
  "image/webp",
] as const;

export const imageOutputFormats = ["source", "png", "jpeg", "webp"] as const;
export const imageConversionFormats = ["png", "jpeg", "webp"] as const;

export const maximumRasterImageInputBytes = 25 * 1024 * 1024;
export const maximumRasterImageOutputBytes = 25 * 1024 * 1024;
export const maximumRasterImagePixels = 40_000_000;
export const maximumRasterImageDimension = 8192;
export const imageTransformationWorkerTimeoutMs = 30_000;
export const imageTransformationWorkerUrl =
  "/workers/image-transformation.worker.js";

export type RasterImageMimeType = (typeof rasterImageMimeTypes)[number];
export type ImageOutputFormat = (typeof imageOutputFormats)[number];
export type ImageConversionFormat = (typeof imageConversionFormats)[number];
export type ImageResizeMode = "exact" | "contain";

export interface ImageResizeOptions {
  width: number;
  height: number;
  mode: ImageResizeMode;
  outputFormat: ImageOutputFormat;
  quality: number;
}

export interface ImageResizeWorkerRequest {
  task: "resize";
  file: File;
  options: ImageResizeOptions;
}

export interface ImageCompressionOptions {
  quality: number;
}

export interface ImageCompressionWorkerRequest {
  task: "compress";
  file: File;
  options: ImageCompressionOptions;
}

export interface ImageConversionOptions {
  outputFormat: ImageConversionFormat;
  quality: number;
}

export interface ImageConversionWorkerRequest {
  task: "convert";
  file: File;
  options: ImageConversionOptions;
}

export type ImageTransformationWorkerRequest =
  | ImageResizeWorkerRequest
  | ImageCompressionWorkerRequest
  | ImageConversionWorkerRequest;

export interface RasterImageDimensions {
  width: number;
  height: number;
}

export interface ImageResizePlan extends RasterImageDimensions {
  mode: ImageResizeMode;
}

export interface ImageResizeResult {
  schemaVersion: 1;
  blob: Blob;
  sourceMimeType: RasterImageMimeType;
  sourceWidth: number;
  sourceHeight: number;
  outputMimeType: RasterImageMimeType;
  outputWidth: number;
  outputHeight: number;
  outputBytes: number;
  fileName: string;
}

export interface ImageCompressionResult {
  schemaVersion: 1;
  blob: Blob;
  mimeType: RasterImageMimeType;
  width: number;
  height: number;
  inputBytes: number;
  outputBytes: number;
  sizeChangeBytes: number;
  sizeChangePercent: number;
  fileName: string;
}

export interface ImageConversionResult {
  schemaVersion: 1;
  blob: Blob;
  sourceMimeType: RasterImageMimeType;
  outputMimeType: RasterImageMimeType;
  width: number;
  height: number;
  inputBytes: number;
  outputBytes: number;
  fileName: string;
}

export type ImageTransformationResult =
  ImageResizeResult | ImageCompressionResult | ImageConversionResult;

export interface DecodedRasterImage extends RasterImageDimensions {
  source: CanvasImageSource;
  close(): void;
}

export interface ImageResizeRuntime {
  decode(file: File): Promise<DecodedRasterImage>;
  render(
    image: DecodedRasterImage,
    plan: ImageResizePlan,
    outputMimeType: RasterImageMimeType,
    quality: number,
  ): Promise<Blob>;
}
