import { describe, expect, it } from "vitest";

import { maxTextInputBytes } from "@/lib/tools/text/types";
import {
  getStructuredDataFileAccept,
  maximumStructuredDataFileBytes,
  readStructuredDataFile,
  structuredDataFileMetadata,
} from "./file-import";

function file(
  name: string,
  type: string,
  bytes: Uint8Array<ArrayBuffer> = new TextEncoder().encode("{}"),
) {
  return {
    name,
    type,
    size: bytes.byteLength,
    arrayBuffer: async () => bytes.buffer,
  };
}

describe("structured data file import", () => {
  it("shares the existing text input byte limit", () => {
    expect(maximumStructuredDataFileBytes).toBe(maxTextInputBytes);
  });

  it.each([
    ["json", "source.JSON", "application/json"],
    ["yaml", "source.yml", "application/yaml"],
    ["xml", "source.xml", "text/xml"],
    ["toml", "source.toml", "text/plain"],
    ["ini", "source.ini", "text/plain"],
    ["properties", "source.properties", "text/x-java-properties"],
  ] as const)(
    "accepts matching %s extension and MIME",
    async (format, name, type) => {
      await expect(
        readStructuredDataFile([file(name, type)], format),
      ).resolves.toEqual({
        ok: true,
        text: "{}",
      });
    },
  );

  it("accepts an empty browser MIME only when the extension matches", async () => {
    expect(
      await readStructuredDataFile([file("source.yaml", "")], "yaml"),
    ).toEqual({
      ok: true,
      text: "{}",
    });
    expect(
      await readStructuredDataFile([file("source.txt", "")], "yaml"),
    ).toEqual({
      ok: false,
      error: "UNSUPPORTED_FILE",
    });
  });

  it("rejects mismatched extensions, declared MIME types, and multiple files", async () => {
    expect(
      await readStructuredDataFile(
        [file("source.json", "application/xml")],
        "json",
      ),
    ).toEqual({
      ok: false,
      error: "UNSUPPORTED_FILE",
    });
    expect(
      await readStructuredDataFile(
        [file("source.xml", "application/json")],
        "json",
      ),
    ).toEqual({
      ok: false,
      error: "UNSUPPORTED_FILE",
    });
    expect(
      await readStructuredDataFile(
        [file("one.json", ""), file("two.json", "")],
        "json",
      ),
    ).toEqual({
      ok: false,
      error: "TOO_MANY_FILES",
    });
  });

  it("checks the declared and actual byte length before decoding", async () => {
    const declaredLarge = {
      ...file("source.json", "application/json"),
      size: maximumStructuredDataFileBytes + 1,
    };
    expect(await readStructuredDataFile([declaredLarge], "json")).toEqual({
      ok: false,
      error: "FILE_TOO_LARGE",
    });

    const actualLarge = file(
      "source.json",
      "application/json",
      new Uint8Array([1, 2, 3]),
    );
    expect(await readStructuredDataFile([actualLarge], "json", 2)).toEqual({
      ok: false,
      error: "FILE_TOO_LARGE",
    });
  });

  it("strictly rejects malformed UTF-8 and maps read failures", async () => {
    expect(
      await readStructuredDataFile(
        [file("source.json", "application/json", new Uint8Array([0xc3, 0x28]))],
        "json",
      ),
    ).toEqual({ ok: false, error: "INVALID_UTF8" });
    expect(
      await readStructuredDataFile(
        [
          {
            ...file("source.json", "application/json"),
            arrayBuffer: async () => {
              throw new Error("unreadable");
            },
          },
        ],
        "json",
      ),
    ).toEqual({ ok: false, error: "READ_FAILED" });
  });

  it("publishes picker accept metadata for all six formats", () => {
    expect(Object.keys(structuredDataFileMetadata)).toEqual([
      "json",
      "yaml",
      "xml",
      "toml",
      "ini",
      "properties",
    ]);
    expect(getStructuredDataFileAccept("yaml")).toContain(".yml");
    expect(getStructuredDataFileAccept("json")).toContain("application/json");
  });
});
