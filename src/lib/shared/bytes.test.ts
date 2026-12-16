import { describe, expect, it } from "vitest";

import { utf8ByteLength } from "./bytes";

describe("utf8ByteLength", () => {
  it("counts UTF-8 bytes rather than UTF-16 code units", () => {
    expect(utf8ByteLength("")).toBe(0);
    expect(utf8ByteLength("abc")).toBe(3);
    expect(utf8ByteLength("你好")).toBe(6);
    expect(utf8ByteLength("👋")).toBe(4);
  });
});
