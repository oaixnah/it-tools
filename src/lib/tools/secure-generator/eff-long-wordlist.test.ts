import { describe, expect, it } from "vitest";

import { effLongWordlist } from "./eff-long-wordlist";

describe("EFF Long Wordlist", () => {
  it("contains exactly 7,776 unique normalized words", () => {
    expect(effLongWordlist).toHaveLength(7_776);
    expect(new Set(effLongWordlist).size).toBe(7_776);
    expect(
      effLongWordlist.every((word) => /^[a-z]+(?:-[a-z]+)*$/u.test(word)),
    ).toBe(true);
  });
});
