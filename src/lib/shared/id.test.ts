import { describe, expect, it } from "vitest";

import { isUuid } from "./id";

describe("isUuid", () => {
  it("accepts versioned UUID values case-insensitively", () => {
    expect(isUuid("00000000-0000-4000-8000-000000000001")).toBe(true);
    expect(isUuid("ABCDEF00-0000-4000-8000-00000000000A")).toBe(true);
  });

  it("rejects malformed values and non-string inputs", () => {
    for (const value of [
      "",
      "not-a-uuid",
      "00000000-0000-0000-0000-000000000000",
      "00000000-0000-4000-0000-000000000000",
      "00000000-0000-4000-8000-00000000000",
      null,
      1,
    ]) {
      expect(isUuid(value)).toBe(false);
    }
  });
});
