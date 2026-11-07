import { describe, expect, it } from "vitest";

import { executeOpenAiDefinition } from "./openai-definition";
import { openAiDefinitionMaxUtf8Bytes } from "./openai-definition-types";

const schema = {
  type: "object",
  properties: {
    location: { type: "string", description: "City and country" },
    unit: { type: ["string", "null"], enum: ["C", "F", null] },
  },
  required: ["location", "unit"],
  additionalProperties: false,
};

function request(overrides = {}) {
  return {
    mode: "structured-output" as const,
    name: "weather_result",
    description: "Return normalized weather data.",
    schemaSource: JSON.stringify(schema),
    ...overrides,
  };
}

describe("OpenAI Structured Output & Tool Calling Definition", () => {
  it("generates the current Responses text.format strict definition", () => {
    const result = executeOpenAiDefinition(request());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(JSON.parse(result.value.definitionJson)).toEqual({
      text: {
        format: {
          type: "json_schema",
          name: "weather_result",
          description: "Return normalized weather data.",
          strict: true,
          schema,
        },
      },
    });
    expect(result.value.metrics).toMatchObject({
      properties: 2,
      objectSchemas: 1,
      maximumDepth: 2,
      enumValues: 3,
    });
  });

  it("generates a flat strict Responses function tool", () => {
    const result = executeOpenAiDefinition(
      request({ mode: "function-tool", name: "get_weather" }),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(JSON.parse(result.value.definitionJson)).toEqual({
      tools: [
        {
          type: "function",
          name: "get_weather",
          description: "Return normalized weather data.",
          parameters: schema,
          strict: true,
        },
      ],
    });
    expect(result.value.reportJson).toContain('"contentIncluded": false');
    expect(result.value.reportJson).not.toContain("get_weather");
    expect(result.value.reportJson).not.toContain("location");
  });

  it("rejects non-strict objects, missing required fields, and root anyOf", () => {
    expect(
      executeOpenAiDefinition(
        request({
          schemaSource: JSON.stringify({
            type: "object",
            properties: { value: { type: "string" } },
            required: ["value"],
          }),
        }),
      ),
    ).toMatchObject({
      ok: false,
      error: { code: "UNSUPPORTED_VALUE", path: "schema" },
    });
    expect(
      executeOpenAiDefinition(
        request({
          schemaSource: JSON.stringify({
            type: "object",
            properties: {
              value: { type: "string" },
              count: { type: "integer" },
            },
            required: ["value"],
            additionalProperties: false,
          }),
        }),
      ),
    ).toMatchObject({
      ok: false,
      error: { code: "UNSUPPORTED_VALUE" },
    });
    expect(
      executeOpenAiDefinition(
        request({
          schemaSource: JSON.stringify({
            type: "object",
            anyOf: [{ type: "object" }],
            properties: {},
            required: [],
            additionalProperties: false,
          }),
        }),
      ),
    ).toMatchObject({
      ok: false,
      error: { code: "UNSUPPORTED_VALUE" },
    });
    expect(
      executeOpenAiDefinition(
        request({
          schemaSource: JSON.stringify({
            type: "object",
            properties: { value: { $ref: "#/$defs/missing" } },
            required: ["value"],
            additionalProperties: false,
          }),
        }),
      ),
    ).toMatchObject({
      ok: false,
      error: { code: "UNSUPPORTED_VALUE" },
    });
  });

  it("supports nested arrays and anyOf while rejecting unsupported keywords", () => {
    const supported = executeOpenAiDefinition(
      request({
        schemaSource: JSON.stringify({
          type: "object",
          properties: {
            values: {
              type: "array",
              minItems: 1,
              items: {
                anyOf: [{ type: "string" }, { type: "integer" }],
              },
            },
          },
          required: ["values"],
          additionalProperties: false,
        }),
      }),
    );
    expect(supported.ok).toBe(true);

    expect(
      executeOpenAiDefinition(
        request({
          schemaSource: JSON.stringify({
            type: "object",
            properties: { value: { type: "string", minLength: 1 } },
            required: ["value"],
            additionalProperties: false,
          }),
        }),
      ),
    ).toMatchObject({
      ok: false,
      error: { code: "UNSUPPORTED_VALUE" },
    });
  });

  it("rejects malformed JSON, invalid names, null bytes, and input limits", () => {
    expect(
      executeOpenAiDefinition(request({ mode: "unsupported" as never })),
    ).toMatchObject({
      ok: false,
      error: { code: "UNSUPPORTED_VALUE", path: "mode" },
    });
    expect(
      executeOpenAiDefinition(request({ name: "not valid" })),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "name" },
    });
    expect(
      executeOpenAiDefinition(request({ schemaSource: "{" })),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "schemaSource" },
    });
    expect(
      executeOpenAiDefinition(request({ description: "bad\0" })),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT" },
    });
    expect(
      executeOpenAiDefinition(
        request({
          schemaSource: " ".repeat(openAiDefinitionMaxUtf8Bytes + 1),
        }),
      ),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "schemaSource" },
    });
  });
});
