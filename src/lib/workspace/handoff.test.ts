import { describe, expect, it } from "vitest";

import {
  areWorkspacePortsCompatible,
  fileHandoffMatchesPort,
  isFreshToolFileHandoff,
  isFreshToolHandoff,
  isFreshToolTextHandoff,
  maximumWorkspaceFileBytes,
  mediaTypeMatches,
} from "./handoff";

const now = 1_000_000;

describe("workspace handoffs", () => {
  it("preserves the version 1 text handoff contract", () => {
    const value = {
      version: 1 as const,
      sourceTool: "json-formatter" as const,
      outputPortId: "primary-text-output",
      text: "result",
      format: "json",
      createdAt: now,
    };
    expect(isFreshToolTextHandoff(value, now)).toBe(true);
    expect(isFreshToolHandoff(value, now)).toBe(true);
    expect(isFreshToolTextHandoff({ ...value, createdAt: now + 1 }, now)).toBe(
      false,
    );
    expect(
      isFreshToolTextHandoff({ ...value, createdAt: now - 600_001 }, now),
    ).toBe(false);
  });

  it("accepts only bounded, fresh, registered in-memory files", () => {
    const file = new File(["image"], "resized-image.png", {
      type: "image/png",
    });
    const value = {
      version: 1 as const,
      kind: "file" as const,
      sourceTool: "image-resizer" as const,
      outputPortId: "primary-file-output",
      file,
      mediaType: "image/png",
      createdAt: now,
    };
    expect(isFreshToolFileHandoff(value, now)).toBe(true);
    expect(isFreshToolHandoff(value, now)).toBe(true);
    expect(
      isFreshToolFileHandoff(
        {
          ...value,
          file: new File([], "empty.bin", {
            type: "application/octet-stream",
          }),
          mediaType: "application/octet-stream",
        },
        now,
      ),
    ).toBe(true);
    expect(
      isFreshToolFileHandoff({ ...value, mediaType: "image/jpeg" }, now),
    ).toBe(false);
    const oversized = new File(["x"], "large.bin", {
      type: "application/octet-stream",
    });
    Object.defineProperty(oversized, "size", {
      value: maximumWorkspaceFileBytes + 1,
    });
    expect(
      isFreshToolFileHandoff(
        {
          ...value,
          file: oversized,
          mediaType: "application/octet-stream",
        },
        now,
      ),
    ).toBe(false);
  });

  it("matches wildcard media types and port byte limits", () => {
    const output = {
      id: "output",
      direction: "output" as const,
      kind: "file" as const,
      mediaTypes: ["image/png", "image/jpeg"],
      label: { zh: "输出", en: "Output" },
    };
    const input = {
      id: "input",
      direction: "input" as const,
      kind: "file" as const,
      mediaTypes: ["image/*"],
      maxBytes: 5,
      label: { zh: "输入", en: "Input" },
    };
    expect(mediaTypeMatches("image/*", "image/webp")).toBe(true);
    expect(mediaTypeMatches("application/pdf", "image/png")).toBe(false);
    expect(areWorkspacePortsCompatible(output, input)).toBe(true);
    expect(
      fileHandoffMatchesPort(
        {
          version: 1,
          kind: "file",
          sourceTool: "image-resizer",
          outputPortId: "output",
          file: new File(["image"], "image.png", { type: "image/png" }),
          mediaType: "image/png",
          createdAt: now,
        },
        input,
      ),
    ).toBe(true);
    expect(
      fileHandoffMatchesPort(
        {
          version: 1,
          kind: "file",
          sourceTool: "image-resizer",
          outputPortId: "output",
          file: new File(["larger"], "image.png", { type: "image/png" }),
          mediaType: "image/png",
          createdAt: now,
        },
        input,
      ),
    ).toBe(false);
  });
});
