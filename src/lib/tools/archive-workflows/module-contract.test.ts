import { describe, expect, it } from "vitest";

import { getTool, hasToolCapability } from "../registry";
import { executeArchiveInspection } from "../file-inspection/archive";
import {
  maximumArchiveEntries,
  maximumArchiveMetadataBytes,
} from "../file-inspection/archive-types";
import {
  fileInspectionWorkerTimeoutMs,
  fileInspectionWorkerUrl,
  maximumFileSliceBytes,
} from "../file-inspection/types";
import { createArchive } from "./create";
import { executeArchiveExtraction } from "./extract";
import {
  archiveWorkflowWorkerTimeoutMs,
  archiveWorkflowWorkerUrl,
  maximumArchiveCreationFileBytes,
  maximumArchiveCreationFiles,
  maximumArchiveCreationInputBytes,
  maximumArchiveCreationOutputBytes,
  maximumArchiveExpandedBytes,
  maximumArchiveExtractionEntries,
  maximumArchiveExtractionInputBytes,
  maximumArchiveExtractionOutputBytes,
  maximumArchivePathBytes,
  type ArchiveCreationFormat,
} from "./types";

const archiveToolSlugs = [
  "archive-inspector",
  "archive-creator",
  "archive-entry-extractor",
] as const;

describe("local archive workflows module contract", () => {
  it("locks the shared Worker and the inspection and workflow limits", () => {
    expect({
      worker: archiveWorkflowWorkerUrl,
      inspectionWorker: fileInspectionWorkerUrl,
      inspectionTimeout: fileInspectionWorkerTimeoutMs,
      workflowTimeout: archiveWorkflowWorkerTimeoutMs,
      slice: maximumFileSliceBytes,
      metadata: maximumArchiveMetadataBytes,
      inspectedEntries: maximumArchiveEntries,
      createdFiles: maximumArchiveCreationFiles,
      createdFileBytes: maximumArchiveCreationFileBytes,
      createdInput: maximumArchiveCreationInputBytes,
      createdOutput: maximumArchiveCreationOutputBytes,
      extractedInput: maximumArchiveExtractionInputBytes,
      extractedOutput: maximumArchiveExtractionOutputBytes,
      expanded: maximumArchiveExpandedBytes,
      extractedEntries: maximumArchiveExtractionEntries,
      path: maximumArchivePathBytes,
    }).toEqual({
      worker: "/workers/file-inspection.worker.js",
      inspectionWorker: "/workers/file-inspection.worker.js",
      inspectionTimeout: 30_000,
      workflowTimeout: 60_000,
      slice: 1024 * 1024,
      metadata: 8 * 1024 * 1024,
      inspectedEntries: 10_000,
      createdFiles: 100,
      createdFileBytes: 25 * 1024 * 1024,
      createdInput: 100 * 1024 * 1024,
      createdOutput: 100 * 1024 * 1024,
      extractedInput: 100 * 1024 * 1024,
      extractedOutput: 50 * 1024 * 1024,
      expanded: 100 * 1024 * 1024,
      extractedEntries: 10_000,
      path: 1024,
    });
  });

  it.each<ArchiveCreationFormat>(["zip", "tar", "tar-gzip"])(
    "keeps %s creation, inspection, and extraction interoperable",
    async (format) => {
      const marker = new TextEncoder().encode("archive-contract");
      const created = await createArchive({
        task: "archive-create",
        format,
        files: [
          {
            path: "folder/marker.txt",
            file: new File([marker], "marker.txt"),
          },
        ],
      });
      expect(created.ok).toBe(true);
      if (!created.ok) return;

      expect(created.value.fileName).toBe(
        format === "zip"
          ? "archive.zip"
          : format === "tar"
            ? "archive.tar"
            : "archive.tar.gz",
      );
      const archive = new File([created.value.blob], created.value.fileName, {
        type: created.value.mimeType,
      });
      const inspected = await executeArchiveInspection(archive);
      expect(inspected.ok && inspected.value.report.format).toBe(
        format === "tar-gzip" ? "gzip" : format,
      );

      const listing = await executeArchiveExtraction({
        task: "archive-extract",
        action: "list",
        file: archive,
      });
      expect(listing.ok).toBe(true);
      if (!listing.ok || listing.value.kind !== "listing") return;
      expect(listing.value.entries).toEqual([
        { index: 0, path: "folder/marker.txt", bytes: marker.byteLength },
      ]);

      const extracted = await executeArchiveExtraction({
        task: "archive-extract",
        action: "extract",
        file: archive,
        entryIndex: 0,
      });
      expect(extracted.ok).toBe(true);
      if (!extracted.ok || extracted.value.kind !== "extracted") return;
      expect(extracted.value.fileName).toBe("extracted-entry.bin");
      expect(new Uint8Array(await extracted.value.blob.arrayBuffer())).toEqual(
        marker,
      );
    },
  );

  it("keeps all tools local, secret, non-persistent, and mutually related", () => {
    for (const slug of archiveToolSlugs) {
      const tool = getTool(slug)!;
      expect(tool).toMatchObject({
        category: "pdf-documents-files",
        executionMode: "local",
        sensitivity: "secret",
        privacy: { retention: "none" },
        inputTypes: ["file"],
        outputTypes: slug === "archive-inspector" ? ["text", "file"] : ["file"],
        capabilities: [
          "offline",
          "file-input",
          "file-output",
          "progress",
          "cancel",
        ],
        requiredPlan: "free",
        workspace: { ports: [], persistence: "disabled" },
      });
      expect(hasToolCapability(tool, "history")).toBe(false);
      for (const candidate of archiveToolSlugs)
        if (candidate !== slug) expect(tool.relatedTools).toContain(candidate);
    }
  });
});
