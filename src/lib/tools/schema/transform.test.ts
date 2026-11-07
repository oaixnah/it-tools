import { describe, expect, it } from "vitest";
import { executeSchemaTool, generateSchema } from "./transform";

describe("schema tools", () => {
  it.each([
    "http://json-schema.org/draft-07/schema#",
    "https://json-schema.org/draft/2019-09/schema",
    "https://json-schema.org/draft/2020-12/schema",
  ])("validates %s and reports paths", async ($schema) => {
    const result = await executeSchemaTool({
      mode: "validate",
      schemaText: JSON.stringify({
        $schema,
        type: "object",
        properties: { age: { type: "integer" } },
        required: ["age"],
      }),
      dataText: '{"age":"old"}',
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.valid).toBe(false);
      expect(result.value.issues?.[0]?.instancePath).toBe("/age");
    }
  });
  it("rejects remote references", async () => {
    const result = await executeSchemaTool({
      mode: "validate",
      schemaText: '{"$ref":"https://example.com/schema"}',
      dataText: "{}",
    });
    expect(result).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT" },
    });
  });
  it("infers heterogeneous arrays and empty arrays", () => {
    expect(generateSchema({ values: [1, "x"], empty: [] })).toMatchObject({
      type: "object",
      properties: {
        values: { items: { anyOf: [{ type: "integer" }, { type: "string" }] } },
        empty: { items: true },
      },
    });
  });
  it("generates deterministic mocks and validates them", async () => {
    const input = {
      mode: "mock" as const,
      schemaText:
        '{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"id":{"type":"integer","minimum":1}},"required":["id"]}',
      count: 2,
      seed: 42,
    };
    const first = await executeSchemaTool(input);
    const second = await executeSchemaTool(input);
    expect(first).toEqual(second);
    expect(first).toMatchObject({ ok: true, value: { valid: true } });
  });
});
