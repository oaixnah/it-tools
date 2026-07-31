import { parse } from "@babel/parser";
import { describe, expect, it } from "vitest";
import {
  eslintIgnoreIds,
  generateEslintConfig,
  type EslintConfigRequest,
} from "./eslint";

const base: EslintConfigRequest = {
  version: 1,
  language: "javascript",
  environment: "browser",
  profile: "recommended",
  react: false,
  reactRuntime: "automatic",
  ignores: [],
};

describe("generateEslintConfig", () => {
  it("generates a stable JavaScript browser Flat Config", () => {
    const result = generateEslintConfig(base);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.fileName).toBe("eslint.config.mjs");
    expect(result.value.requiredPackages).toEqual([
      "eslint",
      "@eslint/js",
      "globals",
    ]);
    expect(result.value.content).toContain('files: ["**/*.{js,cjs,mjs}"]');
    expect(result.value.content).toContain("...globals.browser");
    expect(result.value.content).not.toContain("typescript-eslint");
    expect(() =>
      parse(result.value.content, { sourceType: "module" }),
    ).not.toThrow();
  });

  it("adds TypeScript, strict, React, Node, and classic runtime deterministically", () => {
    const result = generateEslintConfig({
      ...base,
      language: "typescript",
      environment: "both",
      profile: "strict",
      react: true,
      reactRuntime: "classic",
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.requiredPackages).toEqual([
      "eslint",
      "@eslint/js",
      "globals",
      "typescript",
      "typescript-eslint",
      "eslint-plugin-react",
    ]);
    expect(result.value.content).toContain("tseslint.configs.strict");
    expect(result.value.content).toContain("react.configs.flat.recommended");
    expect(result.value.content).not.toContain(
      'react.configs.flat["jsx-runtime"]',
    );
    expect(result.value.content).toContain("...globals.browser");
    expect(result.value.content).toContain("...globals.node");
    expect(result.value.content).toContain('"no-console": "warn"');
    expect(() =>
      parse(result.value.content, { sourceType: "module" }),
    ).not.toThrow();
  });

  it("deduplicates ignore groups into canonical pattern order", () => {
    const result = generateEslintConfig({
      ...base,
      ignores: ["coverage", "build", "coverage", "dependencies"],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.ignorePatternCount).toBe(6);
    expect(result.value.content.indexOf("node_modules/**")).toBeLessThan(
      result.value.content.indexOf(".next/**"),
    );
    expect(result.value.content.indexOf(".next/**")).toBeLessThan(
      result.value.content.indexOf("coverage/**"),
    );
  });

  it.each([
    [{ ...base, version: 2 }, "version"],
    [{ ...base, language: "coffee" }, "language"],
    [{ ...base, environment: "edge" }, "environment"],
    [{ ...base, profile: "all" }, "profile"],
    [{ ...base, react: "yes" }, "react"],
    [{ ...base, reactRuntime: "legacy" }, "reactRuntime"],
    [{ ...base, ignores: ["vendor"] }, "ignores.0"],
  ])("rejects invalid request fields", (request, path) => {
    const result = generateEslintConfig(request as EslintConfigRequest);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.path).toBe(path);
  });

  it("keeps the public ignore order fixed", () => {
    expect(eslintIgnoreIds).toEqual([
      "dependencies",
      "build",
      "coverage",
      "generated",
    ]);
  });
});
