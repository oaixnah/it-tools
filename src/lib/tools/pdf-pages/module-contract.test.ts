import { describe, expect, it } from "vitest";

import { getTool, hasToolCapability } from "@/lib/tools/registry";
import {
  pdfDocumentPrivacyToolSlugs,
  pdfPageToolSlugs,
} from "./module-contract";
import {
  maximumPdfFileBytes,
  maximumPdfFiles,
  maximumPdfOutputBytes,
  maximumPdfPages,
  maximumPdfTotalInputBytes,
  pdfPagesWorkerTimeoutMs,
  pdfPagesWorkerUrl,
} from "./types";

describe("PDF page module contract", () => {
  it("locks shared limits and one worker resource", () => {
    expect({
      maximumPdfFileBytes,
      maximumPdfTotalInputBytes,
      maximumPdfOutputBytes,
      maximumPdfFiles,
      maximumPdfPages,
      pdfPagesWorkerTimeoutMs,
      pdfPagesWorkerUrl,
    }).toEqual({
      maximumPdfFileBytes: 25 * 1024 * 1024,
      maximumPdfTotalInputBytes: 75 * 1024 * 1024,
      maximumPdfOutputBytes: 100 * 1024 * 1024,
      maximumPdfFiles: 20,
      maximumPdfPages: 2_000,
      pdfPagesWorkerTimeoutMs: 60_000,
      pdfPagesWorkerUrl: "/workers/pdf-pages.worker.js",
    });
  });

  it("locks secret zero-persistence platform boundaries", () => {
    for (const slug of pdfPageToolSlugs) {
      const tool = getTool(slug);
      expect(tool).toBeDefined();
      expect(tool).toMatchObject({
        category: "pdf-documents-files",
        executionMode: "local",
        sensitivity: "secret",
        privacy: { retention: "none" },
        inputTypes: ["file"],
        outputTypes: ["file"],
        capabilities: [
          "offline",
          "file-input",
          "file-output",
          "progress",
          "cancel",
        ],
        workspace: { ports: [], persistence: "disabled" },
      });
      expect(hasToolCapability(tool!, "history")).toBe(false);
      expect(tool!.relatedTools).toEqual(
        expect.arrayContaining(
          pdfPageToolSlugs.filter((relatedSlug) => relatedSlug !== slug),
        ),
      );
    }
  });
});

describe("PDF document privacy and publishing module contract", () => {
  it("locks the shared local PDF resource envelope and worker", () => {
    expect({
      input: maximumPdfFileBytes,
      output: maximumPdfOutputBytes,
      pages: maximumPdfPages,
      timeout: pdfPagesWorkerTimeoutMs,
      worker: pdfPagesWorkerUrl,
    }).toEqual({
      input: 25 * 1024 * 1024,
      output: 100 * 1024 * 1024,
      pages: 2_000,
      timeout: 60_000,
      worker: "/workers/pdf-pages.worker.js",
    });
  });

  it("locks secret zero-persistence platform boundaries", () => {
    for (const slug of pdfDocumentPrivacyToolSlugs) {
      const tool = getTool(slug);
      expect(tool).toBeDefined();
      expect(tool).toMatchObject({
        category: "pdf-documents-files",
        executionMode: "local",
        sensitivity: "secret",
        privacy: { retention: "none" },
        inputTypes: ["file"],
        outputTypes: ["file"],
        capabilities: ["offline", "file-input", "file-output", "cancel"],
        requiredPlan: "free",
        workspace: { persistence: "disabled" },
      });
      expect(hasToolCapability(tool!, "history")).toBe(false);
      expect(
        tool!.workspace.ports.filter((port) => port.direction === "input"),
      ).toEqual([
        {
          id: "primary-file",
          direction: "input",
          kind: "file",
          mediaTypes: ["application/pdf"],
          maxBytes: 25 * 1024 * 1024,
          label: { zh: "源 PDF", en: "Source PDF" },
          primary: true,
        },
      ]);
      expect(
        tool!.workspace.ports.filter((port) => port.direction === "output"),
      ).toEqual(
        slug === "pdf-metadata-inspector"
          ? []
          : [
              {
                id: "primary-file-output",
                direction: "output",
                kind: "file",
                mediaTypes: ["application/pdf"],
                maxBytes: 100 * 1024 * 1024,
                label: { zh: "处理后 PDF", en: "Processed PDF" },
                primary: true,
              },
            ],
      );
    }
  });

  it("keeps all three tools directly related", () => {
    for (const slug of pdfDocumentPrivacyToolSlugs) {
      const related = new Set(getTool(slug)!.relatedTools);
      for (const candidate of pdfDocumentPrivacyToolSlugs) {
        if (candidate !== slug) expect(related.has(candidate)).toBe(true);
      }
    }
  });
});
