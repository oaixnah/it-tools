import { describe, expect, it } from "vitest";

import { searchTools } from "./search";

describe("searchTools", () => {
  it("returns all registered tools for an empty query", () => {
    expect(searchTools("", "zh")).toHaveLength(4);
  });

  it("matches Chinese names and keywords", () => {
    expect(searchTools("格式化", "zh")[0]?.slug).toBe("json-formatter");
    expect(searchTools("校验", "zh")[0]?.slug).toBe("json-formatter");
  });

  it("matches English names from the Chinese interface", () => {
    expect(searchTools("formatter", "zh")[0]?.slug).toBe("json-formatter");
  });

  it("finds every structured data format in either locale", () => {
    expect(searchTools("YAML", "zh")[0]?.slug).toBe("yaml-formatter");
    expect(searchTools("属性", "zh")[0]?.slug).toBe("xml-formatter");
    expect(searchTools("config", "zh")[0]?.slug).toBe("toml-formatter");
  });

  it("returns no tools for an unrelated query", () => {
    expect(searchTools("certificate", "en")).toEqual([]);
  });
});
