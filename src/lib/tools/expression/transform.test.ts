import { describe, expect, it } from "vitest";
import { executeExpression } from "./transform";

describe("expression engines", () => {
  it.each([
    ["jsonpath", "$.items[*].name"],
    ["jmespath", "items[].name"],
  ] as const)("runs %s", async (engine, expression) => {
    const result = await executeExpression({
      engine,
      source: '{"items":[{"name":"Ada"},{"name":"Lin"}]}',
      expression,
    });
    expect(result.ok ? "" : result.error.message).toBe("");
    if (result.ok) expect(result.value.text).toContain("Ada");
  });
  it("runs XPath with explicit namespaces", async () => {
    const result = await executeExpression({
      engine: "xpath",
      source: '<root xmlns:x="urn:test"><x:item>Ada</x:item></root>',
      expression: "string(//x:item)",
      namespaces: '{"x":"urn:test"}',
    });
    expect(result.ok ? "" : result.error.message).toBe("");
    if (result.ok) expect(result.value.text).toContain("Ada");
  });
  it("runs jq through the local WASM runtime", async () => {
    const result = await executeExpression({
      engine: "jq",
      source: '{"items":[1,2,3]}',
      expression: ".items | add",
    });
    expect(result.ok ? "" : result.error.message).toBe("");
    if (result.ok) expect(result.value.text.trim()).toBe("6");
  });
  it("runs a safe XSLT 1.0 stylesheet", async () => {
    const result = await executeExpression({
      engine: "xslt",
      source: "<root><item>Ada</item></root>",
      expression:
        '<xsl:stylesheet version="1.0" xmlns:xsl="http://www.w3.org/1999/XSL/Transform"><xsl:template match="/"><names><xsl:copy-of select="root/item"/></names></xsl:template></xsl:stylesheet>',
    });
    expect(result.ok ? "" : result.error.message).toBe("");
    if (result.ok) expect(result.value.text).toContain("Ada");
  });
  it("blocks unsafe XSLT features", async () => {
    const result = await executeExpression({
      engine: "xslt",
      source: "<root/>",
      expression:
        '<xsl:stylesheet xmlns:xsl="http://www.w3.org/1999/XSL/Transform"><xsl:include href="remote.xsl"/></xsl:stylesheet>',
    });
    expect(result).toMatchObject({
      ok: false,
      error: { code: "INVALID_EXPRESSION" },
    });
  });
});
