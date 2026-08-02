import { describe, expect, it } from "vitest";

import { maxTextInputBytes } from "./types";
import {
  getStrictTextFileAccept,
  maximumTextFileBytes,
  readStrictTextFile,
  type StrictTextFilePolicy,
} from "./file-import";

const policy = {
  extensions: [".txt", ".md"],
  fileNames: ["Dockerfile"],
  mimeTypes: ["text/plain", "text/markdown"],
  mimePrefixes: ["text/"],
} as const satisfies StrictTextFilePolicy;

function file(
  name: string,
  type: string,
  bytes: Uint8Array<ArrayBuffer> = new TextEncoder().encode("hello"),
) {
  return {
    name,
    type,
    size: bytes.byteLength,
    arrayBuffer: async () => bytes.buffer,
  };
}

describe("strict text file import", () => {
  it("shares the existing text transformation byte limit", () => {
    expect(maximumTextFileBytes).toBe(maxTextInputBytes);
  });

  it("accepts matching extensions with exact, prefixed, or empty MIME", async () => {
    await expect(
      readStrictTextFile([file("notes.TXT", "text/plain")], policy),
    ).resolves.toEqual({ ok: true, text: "hello" });
    await expect(
      readStrictTextFile([file("notes.md", "text/x-markdown")], policy),
    ).resolves.toEqual({ ok: true, text: "hello" });
    await expect(
      readStrictTextFile([file("notes.md", "")], policy),
    ).resolves.toEqual({ ok: true, text: "hello" });
    await expect(
      readStrictTextFile([file("Dockerfile", "text/plain")], policy),
    ).resolves.toEqual({ ok: true, text: "hello" });
  });

  it("rejects mismatched extensions, MIME, and multiple files", async () => {
    expect(
      await readStrictTextFile([file("notes.csv", "text/plain")], policy),
    ).toEqual({ ok: false, error: "UNSUPPORTED_FILE" });
    expect(
      await readStrictTextFile([file("NotDockerfile", "text/plain")], policy),
    ).toEqual({ ok: false, error: "UNSUPPORTED_FILE" });
    expect(
      await readStrictTextFile([file("notes.txt", "application/json")], policy),
    ).toEqual({ ok: false, error: "UNSUPPORTED_FILE" });
    expect(
      await readStrictTextFile(
        [file("one.txt", ""), file("two.txt", "")],
        policy,
      ),
    ).toEqual({ ok: false, error: "TOO_MANY_FILES" });
  });

  it("checks declared and actual bytes before decoding", async () => {
    expect(
      await readStrictTextFile(
        [{ ...file("notes.txt", ""), size: maximumTextFileBytes + 1 }],
        policy,
      ),
    ).toEqual({ ok: false, error: "FILE_TOO_LARGE" });
    expect(
      await readStrictTextFile(
        [file("notes.txt", "", new Uint8Array([1, 2, 3]))],
        policy,
        2,
      ),
    ).toEqual({ ok: false, error: "FILE_TOO_LARGE" });
  });

  it("rejects malformed UTF-8 and embedded NUL bytes", async () => {
    expect(
      await readStrictTextFile(
        [file("notes.txt", "", new Uint8Array([0xc3, 0x28]))],
        policy,
      ),
    ).toEqual({ ok: false, error: "INVALID_UTF8" });
    expect(
      await readStrictTextFile(
        [file("notes.txt", "", new Uint8Array([0x61, 0, 0x62]))],
        policy,
      ),
    ).toEqual({ ok: false, error: "BINARY_TEXT" });
  });

  it("maps read failures and publishes picker metadata", async () => {
    expect(
      await readStrictTextFile(
        [
          {
            ...file("notes.txt", ""),
            arrayBuffer: async () => {
              throw new Error("unreadable");
            },
          },
        ],
        policy,
      ),
    ).toEqual({ ok: false, error: "READ_FAILED" });
    expect(getStrictTextFileAccept(policy)).toContain("text/*");
  });
});
