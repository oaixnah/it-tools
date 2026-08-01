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
export const maximumImagePackageOutputBytes = 32 * 1024 * 1024;
export const maximumRasterImageBatchItems = 100;
export const maximumRasterImageBatchInputBytes = 100 * 1024 * 1024;
export const maximumRasterImageBatchOutputBytes = 100 * 1024 * 1024;
export const rasterImageBatchConcurrency = 2;
export const maximumImageCompressionBatchItems = maximumRasterImageBatchItems;
export const maximumImageCompressionBatchInputBytes =
  maximumRasterImageBatchInputBytes;
export const maximumImageCompressionBatchOutputBytes =
  maximumRasterImageBatchOutputBytes;
export const imageCompressionBatchConcurrency = rasterImageBatchConcurrency;
export const imageTransformationWorkerTimeoutMs = 30_000;
export const imageTransformationWorkerUrl =
  "/workers/image-transformation.worker.js";

export type RasterImageMimeType = (typeof rasterImageMimeTypes)[number];
export type ImageOutputFormat = (typeof imageOutputFormats)[number];
export type ImageConversionFormat = (typeof imageConversionFormats)[number];
export type ImageResizeMode = "exact" | "contain";
export type ImageRotation = 0 | 90 | 180 | 270;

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

export interface ImageResizeBatchArchiveInput {
  ordinal: number;
  blob: Blob;
  mimeType: RasterImageMimeType;
}

export interface ImageResizeBatchArchiveWorkerRequest {
  task: "resize-batch-archive";
  outputs: ImageResizeBatchArchiveInput[];
}

export interface ImageCompressionOptions {
  quality: number;
}

export interface ImageCompressionWorkerRequest {
  task: "compress";
  file: File;
  options: ImageCompressionOptions;
}

export interface ImageCompressionBatchArchiveInput {
  ordinal: number;
  blob: Blob;
  mimeType: RasterImageMimeType;
}

export interface ImageCompressionBatchArchiveWorkerRequest {
  task: "compression-batch-archive";
  outputs: ImageCompressionBatchArchiveInput[];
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

export interface ImageConversionBatchArchiveInput {
  ordinal: number;
  blob: Blob;
  mimeType: RasterImageMimeType;
}

export interface ImageConversionBatchArchiveWorkerRequest {
  task: "conversion-batch-archive";
  outputs: ImageConversionBatchArchiveInput[];
}

export interface ImageCropOptions {
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: ImageRotation;
  outputFormat: ImageOutputFormat;
  quality: number;
}

export interface ImageCropWorkerRequest {
  task: "crop";
  file: File;
  options: ImageCropOptions;
}

export interface ImageCropBatchArchiveInput {
  ordinal: number;
  blob: Blob;
  mimeType: RasterImageMimeType;
}

export interface ImageCropBatchArchiveWorkerRequest {
  task: "crop-batch-archive";
  outputs: ImageCropBatchArchiveInput[];
}

export interface FaviconPackageWorkerRequest {
  task: "favicon-package";
  file: File;
}

export interface PwaIconPackageOptions {
  backgroundColor: string;
}

export interface PwaIconPackageWorkerRequest {
  task: "pwa-icon-package";
  file: File;
  options: PwaIconPackageOptions;
}

export interface SvgPngWorkerRequest {
  task: "svg-png";
  bitmap: ImageBitmap;
  width: number;
  height: number;
}

export type ImageTransformationWorkerRequest =
  | ImageResizeWorkerRequest
  | ImageResizeBatchArchiveWorkerRequest
  | ImageCompressionWorkerRequest
  | ImageCompressionBatchArchiveWorkerRequest
  | ImageConversionWorkerRequest
  | ImageConversionBatchArchiveWorkerRequest
  | ImageCropWorkerRequest
  | ImageCropBatchArchiveWorkerRequest
  | FaviconPackageWorkerRequest
  | PwaIconPackageWorkerRequest
  | SvgPngWorkerRequest;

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

export interface ImageResizeBatchArchiveEntry {
  ordinal: number;
  fileName: string;
  mimeType: RasterImageMimeType;
  bytes: number;
}

export interface ImageResizeBatchArchiveResult {
  schemaVersion: 1;
  blob: Blob;
  entries: ImageResizeBatchArchiveEntry[];
  outputBytes: number;
  fileName: "resized-images.zip";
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

export interface ImageCompressionBatchArchiveEntry {
  ordinal: number;
  fileName: string;
  mimeType: RasterImageMimeType;
  bytes: number;
}

export interface ImageCompressionBatchArchiveResult {
  schemaVersion: 1;
  blob: Blob;
  entries: ImageCompressionBatchArchiveEntry[];
  outputBytes: number;
  fileName: "compressed-images.zip";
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

export interface ImageConversionBatchArchiveEntry {
  ordinal: number;
  fileName: string;
  mimeType: RasterImageMimeType;
  bytes: number;
}

export interface ImageConversionBatchArchiveResult {
  schemaVersion: 1;
  blob: Blob;
  entries: ImageConversionBatchArchiveEntry[];
  outputBytes: number;
  fileName: "converted-images.zip";
}

export interface ImageCropPlan {
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: ImageRotation;
  outputWidth: number;
  outputHeight: number;
}

export interface ImageCropResult {
  schemaVersion: 1;
  blob: Blob;
  sourceMimeType: RasterImageMimeType;
  sourceWidth: number;
  sourceHeight: number;
  outputMimeType: RasterImageMimeType;
  crop: Pick<ImageCropPlan, "x" | "y" | "width" | "height">;
  rotation: ImageRotation;
  outputWidth: number;
  outputHeight: number;
  outputBytes: number;
  fileName: string;
}

export interface ImageCropBatchArchiveEntry {
  ordinal: number;
  fileName: string;
  mimeType: RasterImageMimeType;
  bytes: number;
}

export interface ImageCropBatchArchiveResult {
  schemaVersion: 1;
  blob: Blob;
  entries: ImageCropBatchArchiveEntry[];
  outputBytes: number;
  fileName: "cropped-images.zip";
}

export interface FaviconPackageEntry {
  fileName: string;
  width: number | null;
  height: number | null;
  bytes: number;
  format: "ICO" | "PNG";
}

export interface FaviconPackageResult {
  schemaVersion: 1;
  blob: Blob;
  previewBlob: Blob;
  sourceMimeType: RasterImageMimeType;
  sourceWidth: number;
  sourceHeight: number;
  entries: FaviconPackageEntry[];
  outputBytes: number;
  fileName: "favicon-package.zip";
}

export interface PwaIconPackageEntry {
  fileName: "icon-192.png" | "icon-512.png" | "icon-maskable-512.png";
  width: 192 | 512;
  height: 192 | 512;
  purpose: "any" | "maskable";
  bytes: number;
}

export interface PwaIconPackageResult {
  schemaVersion: 1;
  blob: Blob;
  previewBlob: Blob;
  sourceMimeType: RasterImageMimeType;
  sourceWidth: number;
  sourceHeight: number;
  backgroundColor: string;
  maskableSafeZoneDiameter: number;
  maskableArtworkBox: number;
  entries: PwaIconPackageEntry[];
  outputBytes: number;
  fileName: "pwa-icon-package.zip";
}

export interface SvgPngResult {
  schemaVersion: 1;
  blob: Blob;
  outputMimeType: "image/png";
  outputWidth: number;
  outputHeight: number;
  outputBytes: number;
  fileName: "converted-svg.png";
}

export type ImageTransformationResult =
  | ImageResizeResult
  | ImageResizeBatchArchiveResult
  | ImageCompressionResult
  | ImageCompressionBatchArchiveResult
  | ImageConversionResult
  | ImageConversionBatchArchiveResult
  | ImageCropResult
  | ImageCropBatchArchiveResult
  | FaviconPackageResult
  | PwaIconPackageResult
  | SvgPngResult;

export interface SvgPngRuntime {
  render(bitmap: ImageBitmap, width: number, height: number): Promise<Blob>;
}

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

export interface ImageCropRuntime {
  decode(file: File): Promise<DecodedRasterImage>;
  render(
    image: DecodedRasterImage,
    plan: ImageCropPlan,
    outputMimeType: RasterImageMimeType,
    quality: number,
  ): Promise<Blob>;
}

export interface FaviconPackageRuntime {
  decode(file: File): Promise<DecodedRasterImage>;
  renderSquare(image: DecodedRasterImage, size: number): Promise<Blob>;
  createZip(files: Record<string, Uint8Array>): Uint8Array;
}

export interface PwaIconPackageRuntime {
  decode(file: File): Promise<DecodedRasterImage>;
  render(
    image: DecodedRasterImage,
    size: 192 | 512,
    purpose: "any" | "maskable",
    backgroundColor: string,
    artworkBox: number,
  ): Promise<Blob>;
  createZip(files: Record<string, Uint8Array>): Uint8Array;
}

export interface ImageCompressionBatchArchiveRuntime {
  readBlob(blob: Blob): Promise<Uint8Array>;
  createZip(files: Record<string, Uint8Array>): Uint8Array;
}

export type ImageResizeBatchArchiveRuntime =
  ImageCompressionBatchArchiveRuntime;

export type ImageConversionBatchArchiveRuntime =
  ImageCompressionBatchArchiveRuntime;

export type ImageCropBatchArchiveRuntime = ImageCompressionBatchArchiveRuntime;
