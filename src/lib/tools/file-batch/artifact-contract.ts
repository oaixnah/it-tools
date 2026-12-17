import type { ToolExecutionResult } from "../types";
import type { FileBatchSnapshot } from "./types";

export const fileBatchArtifactKinds = [
  "manifest",
  "raster-image-archive",
] as const;

export type FileBatchArtifactKind = (typeof fileBatchArtifactKinds)[number];

export interface FileBatchArtifactSource<TResult> {
  snapshot: FileBatchSnapshot;
  resultAt(index: number): TResult | undefined;
}

export interface FileBatchArtifactContract<TResult, TArtifact> {
  readonly kind: FileBatchArtifactKind;
  create(
    source: FileBatchArtifactSource<TResult>,
  ): ToolExecutionResult<TArtifact>;
}

export function createFileBatchArtifactContract<TResult, TArtifact>(
  kind: FileBatchArtifactKind,
  build: (
    source: FileBatchArtifactSource<TResult>,
  ) => ToolExecutionResult<TArtifact>,
): FileBatchArtifactContract<TResult, TArtifact> {
  return {
    kind,
    create: (source) => build(source),
  };
}
