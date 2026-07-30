import { describe, expect, it } from "vitest";

import { executePromptVariableTemplate } from "./prompt-variable-template";
import {
  promptVariableMaxEntries,
  promptVariableMaxUtf8Bytes,
} from "./prompt-variable-template-types";

describe("Prompt Variable Template", () => {
  it("renders variables verbatim in first-occurrence order", () => {
    const result = executePromptVariableTemplate({
      template:
        "Write {{language}} code for {{task}}. Keep {{language}} idiomatic.",
      variables: [
        { name: "task", value: "<parse & validate>" },
        { name: "language", value: "TypeScript" },
      ],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.rendered).toBe(
      "Write TypeScript code for <parse & validate>. Keep TypeScript idiomatic.",
    );
    expect(result.value.usage).toEqual([
      { name: "language", occurrences: 2, empty: false },
      { name: "task", occurrences: 1, empty: false },
    ]);
    expect(result.value.reportJson).toContain('"contentIncluded": false');
    expect(result.value.reportJson).not.toContain("TypeScript");
    expect(result.value.reportJson).not.toContain("parse & validate");
  });

  it("allows empty values, warns about unused definitions, and escapes literal openings", () => {
    const result = executePromptVariableTemplate({
      template: String.raw`Show \{{literal}} then "{{optional}}".`,
      variables: [
        { name: "optional", value: "" },
        { name: "unused_secret", value: "secret" },
      ],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.rendered).toBe('Show {{literal}} then "".');
    expect(result.value.unusedNames).toEqual(["unused_secret"]);
    expect(result.value.summary).toMatchObject({
      definitions: 2,
      variablesUsed: 1,
      occurrences: 1,
      unusedVariables: 1,
      emptyValues: 1,
    });
    expect(result.value.diagnostics).toHaveLength(1);
    expect(result.value.reportJson).not.toContain("unused_secret");
  });

  it("rejects malformed, missing, duplicate, and invalid variables", () => {
    expect(
      executePromptVariableTemplate({
        template: "{{ missing }}",
        variables: [],
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "template.0" },
    });
    expect(
      executePromptVariableTemplate({
        template: "{{missing}}",
        variables: [],
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT" },
    });
    expect(
      executePromptVariableTemplate({
        template: "{{name}}",
        variables: [
          { name: "name", value: "one" },
          { name: "name", value: "two" },
        ],
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "variables.1.name" },
    });
    expect(
      executePromptVariableTemplate({
        template: "{{name}}",
        variables: [{ name: "9name", value: "value" }],
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT" },
    });
  });

  it("enforces template, variable-data, entry, null-byte, and output limits", () => {
    expect(
      executePromptVariableTemplate({
        template: "a".repeat(promptVariableMaxUtf8Bytes + 1),
        variables: [],
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "template" },
    });
    expect(
      executePromptVariableTemplate({
        template: "{{value}}",
        variables: [
          {
            name: "value",
            value: "a".repeat(promptVariableMaxUtf8Bytes),
          },
        ],
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "variables" },
    });
    expect(
      executePromptVariableTemplate({
        template: "{{value}}{{value}}",
        variables: [{ name: "value", value: "a".repeat(600_000) }],
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "rendered" },
    });
    expect(
      executePromptVariableTemplate({
        template: "plain",
        variables: Array.from(
          { length: promptVariableMaxEntries + 1 },
          (_, index) => ({ name: `value_${index}`, value: "" }),
        ),
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "variables" },
    });
    expect(
      executePromptVariableTemplate({
        template: "bad\0",
        variables: [],
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "template" },
    });
  });
});
