import { describe, expect, it } from "vitest";

import { getTool } from "@/lib/tools/registry";
import { codeEditorHistorySourceContracts } from "./editor-history-governance";

const encodingHistoryTools = [
  "unicode-inspector",
  "base-encoder",
  "mail-encoding",
  "compression",
  "binary-serialization",
] as const;

const expectedEditorContracts = {
  "unicode-inspector": {
    editableEditors: 1,
    editableFields: ["invisible-character inspection text"],
    excludedFields: [
      "character lookup, binary encoding detection, and visible escaped output",
    ],
  },
  "base-encoder": {
    editableEditors: 1,
    editableFields: ["text codec input"],
    excludedFields: ["selected binary file state and read-only output"],
  },
  "mail-encoding": {
    editableEditors: 1,
    editableFields: ["shared mail text input"],
    excludedFields: ["selected binary file state and read-only output"],
  },
  compression: {
    editableEditors: 2,
    editableFields: ["compression text", "decompression Hex/Base64 text"],
    excludedFields: ["selected file bytes and read-only output"],
  },
  "binary-serialization": {
    editableEditors: 3,
    editableFields: [
      "dynamic Protobuf schemas",
      "extended JSON input",
      "Hex/Base64 binary text input",
    ],
    excludedFields: [
      "schema paths and message type",
      "selected binary file state",
      "read-only output",
    ],
  },
} as const;

describe("encoding edit history module governance", () => {
  it("locks the complete five-tool editor and exclusion matrix", () => {
    const contracts = codeEditorHistorySourceContracts.filter((contract) =>
      contract.toolSlugs.some((slug) =>
        encodingHistoryTools.includes(
          slug as (typeof encodingHistoryTools)[number],
        ),
      ),
    );
    expect(contracts).toHaveLength(encodingHistoryTools.length);

    for (const slug of encodingHistoryTools) {
      const contract = contracts.find((candidate) =>
        candidate.toolSlugs.includes(slug),
      );
      expect(contract, slug).toMatchObject({
        toolSlugs: [slug],
        ...expectedEditorContracts[slug],
        readOnlyEditors: 0,
        conditionalEditors: 0,
      });
    }

    expect(
      contracts.reduce(
        (total, contract) => total + contract.editableEditors,
        0,
      ),
    ).toBe(8);
  });

  it("keeps every adopter local, free, offline, restorable, and zero-retention", () => {
    for (const slug of encodingHistoryTools) {
      const tool = getTool(slug);
      expect(tool).toMatchObject({
        slug,
        category:
          slug === "unicode-inspector" ? "text-code" : "encoding-decoding",
        executionMode: "local",
        sensitivity: "normal",
        privacy: { retention: "none" },
        inputTypes: ["text", "file"],
        outputTypes: ["text", "file"],
        capabilities: [
          "offline",
          "file-input",
          "file-output",
          "progress",
          "cancel",
          "history",
        ],
        requiredPlan: "free",
      });
      expect(tool?.workspace.ports).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            direction: "input",
            kind: "text",
            primary: true,
          }),
          expect.objectContaining({
            direction: "output",
            kind: "text",
            primary: true,
          }),
        ]),
      );
    }
  });

  it("preserves the established module discovery links", () => {
    expect(getTool("base-encoder")?.relatedTools).toEqual(
      expect.arrayContaining(["mail-encoding", "unicode-inspector"]),
    );
    expect(getTool("mail-encoding")?.relatedTools).toContain("base-encoder");
    expect(getTool("compression")?.relatedTools).toEqual(
      expect.arrayContaining([
        "base-encoder",
        "binary-serialization",
        "unicode-inspector",
      ]),
    );
    expect(getTool("binary-serialization")?.relatedTools).toEqual(
      expect.arrayContaining(["base-encoder", "compression"]),
    );
  });
});
