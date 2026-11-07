import { describe, expect, it } from "vitest";

import {
  defaultFileBatchConcurrency,
  fileBatchHardLimits,
  fileBatchItemStatuses,
  fileBatchSchemaVersion,
  fileBatchStatuses,
  maximumFileBatchConcurrency,
  maximumFileBatchNameBytes,
} from "./types";

describe("in-memory file batch platform contract", () => {
  it("locks the version, item states, and aggregate states", () => {
    expect(fileBatchSchemaVersion).toBe(1);
    expect(fileBatchItemStatuses).toEqual([
      "queued",
      "running",
      "succeeded",
      "failed",
      "cancelled",
    ]);
    expect(fileBatchStatuses).toEqual([
      "idle",
      "running",
      "completed",
      "cancelled",
    ]);
  });

  it("locks bounded local concurrency and memory ceilings", () => {
    expect(defaultFileBatchConcurrency).toBe(2);
    expect(maximumFileBatchConcurrency).toBe(4);
    expect(maximumFileBatchNameBytes).toBe(1024);
    expect(fileBatchHardLimits).toEqual({
      maximumItems: 100,
      maximumInputBytesPerItem: 100 * 1024 * 1024,
      maximumInputBytesTotal: 100 * 1024 * 1024,
      maximumOutputBytesPerItem: 100 * 1024 * 1024,
      maximumRetainedOutputBytes: 100 * 1024 * 1024,
    });
  });
});
