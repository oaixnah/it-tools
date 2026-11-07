import { describe, expect, it } from "vitest";
import {
  editorConfigOverrideIds,
  generateEditorConfig,
  type EditorConfigRequest,
} from "./editorconfig";

const base: EditorConfigRequest = {
  version: 1,
  root: true,
  charset: "utf-8",
  endOfLine: "lf",
  insertFinalNewline: true,
  trimTrailingWhitespace: true,
  indentStyle: "space",
  indentSize: 2,
  overrides: [],
};

describe("generateEditorConfig", () => {
  it("generates deterministic base and canonical override sections", () => {
    const result = generateEditorConfig({
      ...base,
      overrides: ["go", "markdown", "yaml", "markdown"],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.fileName).toBe(".editorconfig");
    expect(result.value.overrideCount).toBe(3);
    expect(result.value.content).toBe(
      "root = true\n\n[*]\ncharset = utf-8\nend_of_line = lf\ninsert_final_newline = true\ntrim_trailing_whitespace = true\nindent_style = space\nindent_size = 2\n\n[*.md]\ntrim_trailing_whitespace = false\n\n[*.{yml,yaml}]\nindent_style = space\nindent_size = 2\n\n[*.go]\nindent_style = tab\nindent_size = tab\n",
    );
  });

  it("emits tab width and every override", () => {
    const result = generateEditorConfig({
      ...base,
      root: false,
      charset: "utf-16le",
      endOfLine: "crlf",
      indentStyle: "tab",
      indentSize: 4,
      overrides: [...editorConfigOverrideIds],
    });
    expect(result.ok && result.value.content).toContain(
      "indent_size = tab\ntab_width = 4",
    );
    expect(result.ok && result.value.overrideCount).toBe(6);
  });

  it.each([
    [{ ...base, version: 2 }, "version"],
    [{ ...base, charset: "ascii" }, "charset"],
    [{ ...base, endOfLine: "native" }, "endOfLine"],
    [{ ...base, indentStyle: "mixed" }, "indentStyle"],
    [{ ...base, indentSize: 3 }, "indentSize"],
    [{ ...base, overrides: ["unknown"] }, "overrides.0"],
  ])("rejects invalid request values", (request, path) => {
    expect(generateEditorConfig(request as EditorConfigRequest)).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path },
    });
  });
});
