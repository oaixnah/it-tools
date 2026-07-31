import { describe, expect, it } from "vitest";
import { generatePrettierConfig, type PrettierConfigRequest } from "./prettier";
const base: PrettierConfigRequest = {
  version: 1,
  format: "json",
  printWidth: 80,
  tabWidth: 2,
  useTabs: false,
  semi: true,
  singleQuote: false,
  trailingComma: "all",
  bracketSpacing: true,
  arrowParens: "always",
  endOfLine: "lf",
  overrides: [],
};
describe("generatePrettierConfig", () => {
  it("generates stable JSON with canonical overrides", () => {
    const result = generatePrettierConfig({
      ...base,
      overrides: ["yaml", "markdown", "json", "markdown"],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.fileName).toBe(".prettierrc.json");
    expect(JSON.parse(result.value.content)).toMatchObject({
      printWidth: 80,
      overrides: [
        { files: "*.md" },
        { files: ["*.json", "*.jsonc"] },
        { files: ["*.yml", "*.yaml"] },
      ],
    });
    expect(result.value.overrideCount).toBe(3);
  });
  it("generates import-free ESM configuration", () => {
    const result = generatePrettierConfig({
      ...base,
      format: "mjs",
      singleQuote: true,
    });
    expect(result.ok && result.value.fileName).toBe("prettier.config.mjs");
    expect(result.ok && result.value.content).toContain(
      'import("prettier").Config',
    );
    expect(result.ok && result.value.content).toContain(
      "export default config;",
    );
  });
  it.each([
    [{ ...base, printWidth: 90 }, "printWidth"],
    [{ ...base, tabWidth: 3 }, "tabWidth"],
    [{ ...base, format: "yaml" }, "format"],
    [{ ...base, overrides: ["css"] }, "overrides.0"],
  ])("rejects invalid values", (request, path) => {
    expect(
      generatePrettierConfig(request as PrettierConfigRequest),
    ).toMatchObject({ ok: false, error: { path } });
  });
});
