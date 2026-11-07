import { describe, expect, it } from "vitest";

import {
  getHttpFields,
  maximumHttpInputBytes,
  parseHttpFieldSection,
} from "./transform";

describe("parseHttpFieldSection", () => {
  it("parses optional start lines, LF/CRLF, OWS, and ordered duplicates", () => {
    const result = parseHttpFieldSection(
      "HTTP/1.1 200 OK\r\nX-Test: one\r\nx-test:  two\r\nSet-Cookie: a=1\r\nSet-Cookie: b=2",
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.startLine).toBe("HTTP/1.1 200 OK");
    expect(
      getHttpFields(result.value, "X-Test").map((field) => field.value),
    ).toEqual(["one", "two"]);
    expect(getHttpFields(result.value, "set-cookie")).toHaveLength(2);
    expect(result.value.warnings).toContainEqual(
      expect.objectContaining({ code: "REPEATED_FIELD", path: "x-test" }),
    );
    expect(result.value.warnings).not.toContainEqual(
      expect.objectContaining({ path: "set-cookie" }),
    );
  });

  it.each([
    ["", "EMPTY_INPUT"],
    ["Bad Field: value", "INVALID_INPUT"],
    ["X-Test: ok\n folded", "INVALID_INPUT"],
    ["X-Test: a\u0000b", "INVALID_INPUT"],
    ["not a header", "INVALID_INPUT"],
  ])("rejects malformed input %#", (input, code) => {
    const result = parseHttpFieldSection(input);
    expect(result).toEqual({
      ok: false,
      error: expect.objectContaining({ code }),
    });
  });

  it("enforces the byte limit", () => {
    const result = parseHttpFieldSection(
      `X: ${"a".repeat(maximumHttpInputBytes)}`,
    );
    expect(result).toEqual({
      ok: false,
      error: expect.objectContaining({ code: "LIMIT_EXCEEDED" }),
    });
  });
});
