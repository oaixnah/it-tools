import { describe, expect, it } from "vitest";

import {
  getTool,
  getToolPrivacyCopy,
  hasToolCapability,
  toolCategories,
} from "../registry";

describe("pdf-documents-files registry entries", () => {
  it("registers file inspectors with secret zero-persistence boundaries", () => {
    for (const slug of [
      "file-type-inspector",
      "text-encoding-inspector",
      "hex-viewer",
      "archive-inspector",
    ]) {
      const tool = getTool(slug)!;
      expect(tool).toMatchObject({
        category: "pdf-documents-files",
        sensitivity: "secret",
        privacy: { retention: "none" },
        inputTypes: ["file"],
        outputTypes: ["text", "file"],
        capabilities: [
          "offline",
          "file-input",
          "file-output",
          "progress",
          "cancel",
        ],
        workspace: { persistence: "disabled" },
      });
      expect(tool.workspace.ports).toHaveLength(1);
      expect(tool.capabilities).not.toContain("history");
    }
  });

  it("registers the File Type Inspector with secret zero-persistence boundaries", () => {
    expect(toolCategories["pdf-documents-files"].name).toEqual({
      zh: "PDF、文档与文件",
      en: "PDF, documents & files",
    });
    const tool = getTool("file-type-inspector")!;
    expect(tool).toMatchObject({
      category: "pdf-documents-files",
      sensitivity: "secret",
      executionMode: "local",
      inputTypes: ["file"],
      outputTypes: ["text", "file"],
      capabilities: [
        "offline",
        "file-input",
        "file-output",
        "progress",
        "cancel",
      ],
      relatedTools: [
        "text-encoding-inspector",
        "hex-viewer",
        "archive-inspector",
        "hash-hmac",
      ],
      privacy: { retention: "none" },
      workspace: { persistence: "disabled" },
    });
    expect(tool.workspace.ports).toEqual([
      {
        id: "primary-file",
        direction: "input",
        kind: "file",
        mediaTypes: ["*/*"],
        maxBytes: 100 * 1024 * 1024,
        label: { zh: "待检查文件", en: "File to inspect" },
        primary: true,
      },
    ]);
    expect(hasToolCapability(tool, "history")).toBe(false);
    expect(getToolPrivacyCopy(tool, "en").workspace).toContain(
      "execution history are unavailable",
    );
  });

  it("registers the PDF Merger with secret zero-persistence boundaries", () => {
    const tool = getTool("pdf-merger")!;
    expect(tool).toMatchObject({
      category: "pdf-documents-files",
      sensitivity: "secret",
      executionMode: "local",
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
      relatedTools: [
        "pdf-page-extractor",
        "pdf-page-organizer",
        "pdf-metadata-inspector",
        "file-type-inspector",
        "archive-inspector",
      ],
      workspace: { ports: [], persistence: "disabled" },
    });
    expect(hasToolCapability(tool, "history")).toBe(false);
  });

  it("registers the PDF Page Extractor with secret zero-persistence boundaries", () => {
    const tool = getTool("pdf-page-extractor")!;
    expect(tool).toMatchObject({
      category: "pdf-documents-files",
      sensitivity: "secret",
      executionMode: "local",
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
      relatedTools: [
        "pdf-merger",
        "pdf-page-organizer",
        "pdf-metadata-inspector",
        "file-type-inspector",
      ],
      workspace: { ports: [], persistence: "disabled" },
    });
    expect(hasToolCapability(tool, "history")).toBe(false);
  });

  it("registers the PDF Page Organizer with secret zero-persistence boundaries", () => {
    const tool = getTool("pdf-page-organizer")!;
    expect(tool).toMatchObject({
      category: "pdf-documents-files",
      sensitivity: "secret",
      executionMode: "local",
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
      relatedTools: [
        "pdf-merger",
        "pdf-page-extractor",
        "pdf-metadata-inspector",
        "file-type-inspector",
      ],
      workspace: { ports: [], persistence: "disabled" },
    });
    expect(hasToolCapability(tool, "history")).toBe(false);
  });

  it("registers the PDF Metadata Inspector with secret zero persistence", () => {
    const tool = getTool("pdf-metadata-inspector")!;
    expect(tool).toMatchObject({
      category: "pdf-documents-files",
      sensitivity: "secret",
      executionMode: "local",
      privacy: { retention: "none" },
      inputTypes: ["file"],
      outputTypes: ["file"],
      capabilities: ["offline", "file-input", "file-output", "cancel"],
      relatedTools: [
        "pdf-metadata-remover",
        "pdf-text-watermark",
        "pdf-page-organizer",
        "pdf-page-extractor",
        "pdf-merger",
        "file-type-inspector",
      ],
      workspace: {
        persistence: "disabled",
        ports: [
          {
            id: "primary-file",
            direction: "input",
            kind: "file",
            mediaTypes: ["application/pdf"],
            maxBytes: 25 * 1024 * 1024,
            label: { zh: "源 PDF", en: "Source PDF" },
            primary: true,
          },
        ],
      },
    });
    expect(hasToolCapability(tool, "history")).toBe(false);
  });

  it("registers the PDF Metadata Remover with secret zero persistence", () => {
    const tool = getTool("pdf-metadata-remover")!;
    expect(tool).toMatchObject({
      category: "pdf-documents-files",
      sensitivity: "secret",
      executionMode: "local",
      privacy: { retention: "none" },
      inputTypes: ["file"],
      outputTypes: ["file"],
      capabilities: ["offline", "file-input", "file-output", "cancel"],
      relatedTools: [
        "pdf-text-watermark",
        "pdf-metadata-inspector",
        "pdf-page-organizer",
        "pdf-page-extractor",
        "pdf-merger",
      ],
      workspace: {
        persistence: "disabled",
        ports: [
          expect.objectContaining({
            id: "primary-file",
            direction: "input",
            kind: "file",
            mediaTypes: ["application/pdf"],
            maxBytes: 25 * 1024 * 1024,
            primary: true,
          }),
          expect.objectContaining({
            id: "primary-file-output",
            direction: "output",
            kind: "file",
            mediaTypes: ["application/pdf"],
            maxBytes: 100 * 1024 * 1024,
            primary: true,
          }),
        ],
      },
    });
    expect(hasToolCapability(tool, "history")).toBe(false);
  });

  it("registers PDF Text Watermark with secret zero persistence", () => {
    const tool = getTool("pdf-text-watermark")!;
    expect(tool).toMatchObject({
      category: "pdf-documents-files",
      sensitivity: "secret",
      executionMode: "local",
      privacy: { retention: "none" },
      inputTypes: ["file"],
      outputTypes: ["file"],
      capabilities: ["offline", "file-input", "file-output", "cancel"],
      relatedTools: [
        "pdf-metadata-remover",
        "pdf-metadata-inspector",
        "pdf-page-organizer",
        "pdf-merger",
      ],
      workspace: {
        persistence: "disabled",
        ports: [
          expect.objectContaining({
            id: "primary-file",
            direction: "input",
            kind: "file",
            mediaTypes: ["application/pdf"],
            maxBytes: 25 * 1024 * 1024,
            primary: true,
          }),
          expect.objectContaining({
            id: "primary-file-output",
            direction: "output",
            kind: "file",
            mediaTypes: ["application/pdf"],
            maxBytes: 100 * 1024 * 1024,
            primary: true,
          }),
        ],
      },
    });
    expect(hasToolCapability(tool, "history")).toBe(false);
  });
});
