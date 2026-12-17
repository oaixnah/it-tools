import { describe, expect, it, vi } from "vitest";

import type { FileBatchSnapshot } from "./types";
import {
  createFileBatchArtifactContract,
  fileBatchArtifactKinds,
} from "./artifact-contract";

const snapshot: FileBatchSnapshot = {
  schemaVersion: 1,
  id: "batch-1",
  status: "completed",
  disposed: false,
  concurrency: 2,
  limits: {
    maximumItems: 100,
    maximumInputBytesPerItem: 25 * 1024 * 1024,
    maximumInputBytesTotal: 100 * 1024 * 1024,
    maximumOutputBytesPerItem: 25 * 1024 * 1024,
    maximumRetainedOutputBytes: 100 * 1024 * 1024,
  },
  items: [],
  summary: {
    queued: 0,
    running: 0,
    succeeded: 0,
    failed: 0,
    cancelled: 0,
    settled: 0,
    total: 0,
    inputBytes: 0,
    retainedOutputBytes: 0,
    progress: 0,
  },
};

describe("file batch artifact contract", () => {
  it("declares the manifest and raster archive artifact kinds", () => {
    expect(fileBatchArtifactKinds).toEqual([
      "manifest",
      "raster-image-archive",
    ]);
  });

  it("passes the snapshot and result lookup to the artifact builder", () => {
    const resultAt = vi.fn((index: number) => (index === 1 ? 1 : undefined));
    const contract = createFileBatchArtifactContract<number, string>(
      "manifest",
      (source) => ({
        ok: true,
        value: `${source.snapshot.id}:${source.resultAt(1)}`,
      }),
    );
    expect(contract.kind).toBe("manifest");
    expect(contract.create({ snapshot, resultAt })).toEqual({
      ok: true,
      value: "batch-1:1",
    });
    expect(resultAt).toHaveBeenCalledWith(1);
  });

  it("passes through tool execution failures", () => {
    const error = {
      code: "INTERNAL_ERROR" as const,
      message: "manifest unavailable",
    };
    const contract = createFileBatchArtifactContract<number, string>(
      "manifest",
      () => ({ ok: false, error }),
    );
    expect(contract.create({ snapshot, resultAt: () => undefined })).toEqual({
      ok: false,
      error,
    });
  });
});
