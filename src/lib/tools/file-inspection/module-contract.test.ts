import { describe, expect, it } from "vitest";

import {
  getRelatedTools,
  getTool,
  getToolPrivacyCopy,
  hasToolCapability,
  toolCategories,
} from "../registry";
import { searchTools } from "../search";
import {
  maximumArchiveEntries,
  maximumArchiveMetadataBytes,
} from "./archive-types";
import { hexPageBytes, hexRowBytes } from "./hex-types";
import {
  maximumEncodingPreviewBytes,
  maximumEncodingPreviewCharacters,
  maximumEncodingSampleBytes,
} from "./text-encoding-types";
import {
  fileInspectionWorkerTimeoutMs,
  maximumFileSliceBytes,
  maximumMagicBytes,
} from "./types";

const fileInspectionTools = [
  {
    slug: "file-type-inspector",
    search: { en: "Magic Number", zh: "魔数" },
    adjacent: "hash-hmac",
  },
  {
    slug: "text-encoding-inspector",
    search: { en: "mojibake", zh: "乱码" },
    adjacent: "unicode-inspector",
  },
  {
    slug: "hex-viewer",
    search: { en: "hex dump", zh: "十六进制转储" },
    adjacent: "binary-serialization",
  },
  {
    slug: "archive-inspector",
    search: { en: "ZIP directory", zh: "压缩包浏览" },
    adjacent: "compression",
  },
] as const;

const fileInspectionSlugs = fileInspectionTools.map(({ slug }) => slug);

describe("file inspection foundations module contracts", () => {
  it("keeps the governed bilingual category", () => {
    expect(toolCategories["pdf-documents-files"].name).toEqual({
      zh: "PDF、文档与文件",
      en: "PDF, documents & files",
    });
  });

  it.each(fileInspectionTools)(
    "keeps $slug local, secret, offline, cancellable, and zero-persistence",
    ({ slug }) => {
      const tool = getTool(slug);
      expect(tool).toMatchObject({
        category: "pdf-documents-files",
        executionMode: "local",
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
      expect(tool).toBeDefined();
      if (!tool) throw new Error(`Missing registered tool: ${slug}`);
      expect(hasToolCapability(tool, "history")).toBe(false);
      expect(getToolPrivacyCopy(tool, "en").workspace).toContain(
        "Drafts, presets, and execution history are unavailable",
      );
      expect(tool.workspace.ports).toEqual(
        slug === "archive-inspector"
          ? [
              {
                id: "primary-file",
                direction: "input",
                kind: "file",
                mediaTypes: [
                  "application/zip",
                  "application/x-tar",
                  "application/gzip",
                ],
                maxBytes: 100 * 1024 * 1024,
                label: { zh: "源归档", en: "Source archive" },
                primary: true,
              },
            ]
          : [
              {
                id: "primary-file",
                direction: "input",
                kind: "file",
                mediaTypes: ["*/*"],
                maxBytes: 100 * 1024 * 1024,
                label: { zh: "待检查文件", en: "File to inspect" },
                primary: true,
              },
            ],
      );
    },
  );

  it("keeps all four tools mutually related with one adjacent workflow each", () => {
    for (const { slug, adjacent } of fileInspectionTools) {
      const tool = getTool(slug);
      expect(tool).toBeDefined();
      if (!tool) throw new Error(`Missing registered tool: ${slug}`);
      const related = getRelatedTools(tool).map((item) => item.slug);
      expect(related).toEqual([
        ...(slug === "archive-inspector"
          ? ["archive-creator", "archive-entry-extractor"]
          : []),
        ...fileInspectionSlugs.filter((item) => item !== slug),
        adjacent,
      ]);
    }
  });

  it.each(fileInspectionTools)(
    "keeps $slug discoverable by governed English and Chinese concepts",
    ({ slug, search }) => {
      expect(searchTools(search.en, "en").map((tool) => tool.slug)).toContain(
        slug,
      );
      expect(searchTools(search.zh, "zh").map((tool) => tool.slug)).toContain(
        slug,
      );
    },
  );

  it("locks shared slice, worker, preview, page, and archive ceilings", () => {
    expect(maximumFileSliceBytes).toBe(1024 * 1024);
    expect(maximumMagicBytes).toBe(64 * 1024);
    expect(fileInspectionWorkerTimeoutMs).toBe(30_000);
    expect(maximumEncodingSampleBytes).toBe(256 * 1024);
    expect(maximumEncodingPreviewBytes).toBe(16 * 1024);
    expect(maximumEncodingPreviewCharacters).toBe(4096);
    expect(hexPageBytes).toBe(256);
    expect(hexRowBytes).toBe(16);
    expect(maximumArchiveEntries).toBe(10_000);
    expect(maximumArchiveMetadataBytes).toBe(8 * 1024 * 1024);
  });
});
