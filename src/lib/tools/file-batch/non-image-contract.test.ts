import { describe, expect, it } from "vitest";

import {
  createNonImageFileBatchArtifact,
  createNonImageFileBatchArtifactContract,
  isSafeFileBatchErrorCode,
  isTerminalFileBatchStatus,
  maximumNonImageFileBatchInputBytes,
  maximumNonImageFileBatchItems,
  minimumNonImageFileBatchItems,
  nonImageFileBatchConcurrency,
  summarizeNonImageFileBatch,
} from "./non-image-contract";

describe("non-image file batch contract", () => {
  it("locks shared item, total-input, and concurrency boundaries", () => {
    expect(minimumNonImageFileBatchItems).toBe(2);
    expect(maximumNonImageFileBatchItems).toBe(100);
    expect(maximumNonImageFileBatchInputBytes).toBe(100 * 1024 * 1024);
    expect(nonImageFileBatchConcurrency).toBe(2);
  });

  it("summarizes terminal outcomes without inspecting result content", () => {
    expect(
      summarizeNonImageFileBatch([
        {
          ordinal: 1,
          fileName: "first.bin",
          byteLength: 5,
          status: "succeeded",
        },
        {
          ordinal: 2,
          fileName: "second.bin",
          byteLength: 7,
          status: "failed",
          errorCode: "INTERNAL_ERROR",
        },
        {
          ordinal: 3,
          fileName: "third.bin",
          byteLength: 11,
          status: "cancelled",
          errorCode: "CANCELLED",
        },
      ]),
    ).toEqual({
      total: 3,
      succeeded: 1,
      failed: 1,
      cancelled: 1,
      inputBytes: 23,
    });
  });

  it("locks terminal statuses, safe error codes, and newline JSON artifacts", () => {
    expect(isTerminalFileBatchStatus("succeeded")).toBe(true);
    expect(isTerminalFileBatchStatus("failed")).toBe(true);
    expect(isTerminalFileBatchStatus("cancelled")).toBe(true);
    expect(isTerminalFileBatchStatus("running")).toBe(false);
    expect(isSafeFileBatchErrorCode("LIMIT_EXCEEDED")).toBe(true);
    expect(isSafeFileBatchErrorCode("lowercase")).toBe(false);

    const artifact = createNonImageFileBatchArtifact(
      { schemaVersion: 1, task: "test" },
      "fixed.json" as const,
    );
    expect(artifact.downloadName).toBe("fixed.json");
    expect(artifact.text).toBe(
      '{\n  "schemaVersion": 1,\n  "task": "test"\n}\n',
    );
  });

  it("adapts non-image manifests to the unified artifact contract", () => {
    const contract = createNonImageFileBatchArtifactContract<
      string,
      ReturnType<typeof createNonImageFileBatchArtifact>
    >(() => ({
      ok: true,
      value: createNonImageFileBatchArtifact(
        { schemaVersion: 1, task: "test" },
        "fixed.json",
      ),
    }));
    expect(contract.kind).toBe("manifest");
    expect(
      contract.create({
        snapshot: { id: "batch-1" } as never,
        resultAt: () => "result",
      }),
    ).toMatchObject({
      ok: true,
      value: { downloadName: "fixed.json" },
    });
  });
});
