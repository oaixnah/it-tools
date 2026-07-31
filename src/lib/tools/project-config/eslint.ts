import type { ToolExecutionResult } from "@/lib/tools/types";
import {
  measureProjectConfigOutput,
  projectConfigFailure,
  type GeneratedProjectConfig,
} from "./types";

export const eslintIgnoreIds = [
  "dependencies",
  "build",
  "coverage",
  "generated",
] as const;
export type EslintIgnoreId = (typeof eslintIgnoreIds)[number];
export type EslintLanguage = "javascript" | "typescript";
export type EslintEnvironment = "browser" | "node" | "both";
export type EslintRuleProfile = "recommended" | "strict";
export type EslintReactRuntime = "automatic" | "classic";

export interface EslintConfigRequest {
  version: 1;
  language: EslintLanguage;
  environment: EslintEnvironment;
  profile: EslintRuleProfile;
  react: boolean;
  reactRuntime: EslintReactRuntime;
  ignores: EslintIgnoreId[];
}

export interface GeneratedEslintConfig extends GeneratedProjectConfig {
  kind: "eslint";
  fileName: "eslint.config.mjs";
  requiredPackages: string[];
  installCommand: string;
  ignorePatternCount: number;
}

const ignorePatterns: Record<EslintIgnoreId, string[]> = {
  dependencies: ["node_modules/**"],
  build: [".next/**", "dist/**", "build/**", "out/**"],
  coverage: ["coverage/**"],
  generated: ["**/*.generated.*", "**/generated/**"],
};

function quotedList(values: string[], indentation: string): string {
  return values
    .map((value) => `${indentation}${JSON.stringify(value)},`)
    .join("\n");
}

export function generateEslintConfig(
  request: EslintConfigRequest,
): ToolExecutionResult<GeneratedEslintConfig> {
  if (!request || request.version !== 1)
    return projectConfigFailure(
      "INVALID_INPUT",
      "Use ESLint config request version 1.",
      "version",
    );
  if (!["javascript", "typescript"].includes(request.language))
    return projectConfigFailure(
      "INVALID_INPUT",
      "Choose JavaScript or TypeScript.",
      "language",
    );
  if (!["browser", "node", "both"].includes(request.environment))
    return projectConfigFailure(
      "INVALID_INPUT",
      "Choose a supported runtime environment.",
      "environment",
    );
  if (!["recommended", "strict"].includes(request.profile))
    return projectConfigFailure(
      "INVALID_INPUT",
      "Choose a supported rule profile.",
      "profile",
    );
  if (typeof request.react !== "boolean")
    return projectConfigFailure(
      "INVALID_INPUT",
      "Choose whether React support is required.",
      "react",
    );
  if (!["automatic", "classic"].includes(request.reactRuntime))
    return projectConfigFailure(
      "INVALID_INPUT",
      "Choose a supported React runtime.",
      "reactRuntime",
    );
  if (!Array.isArray(request.ignores))
    return projectConfigFailure(
      "INVALID_INPUT",
      "Choose valid ignore groups.",
      "ignores",
    );

  const selectedIgnores = new Set<EslintIgnoreId>();
  for (const [index, value] of request.ignores.entries()) {
    if (!eslintIgnoreIds.includes(value))
      return projectConfigFailure(
        "INVALID_INPUT",
        "Choose a supported ignore group.",
        `ignores.${index}`,
      );
    selectedIgnores.add(value);
  }
  const orderedIgnoreIds = eslintIgnoreIds.filter((id) =>
    selectedIgnores.has(id),
  );
  const patterns = orderedIgnoreIds.flatMap((id) => ignorePatterns[id]);

  const requiredPackages = ["eslint", "@eslint/js", "globals"];
  if (request.language === "typescript")
    requiredPackages.push("typescript", "typescript-eslint");
  if (request.react) requiredPackages.push("eslint-plugin-react");

  const imports = [
    `import js from "@eslint/js";`,
    `import { defineConfig } from "eslint/config";`,
    `import globals from "globals";`,
  ];
  if (request.language === "typescript")
    imports.push(`import tseslint from "typescript-eslint";`);
  if (request.react) imports.push(`import react from "eslint-plugin-react";`);

  const extensions = ["js.configs.recommended"];
  if (request.language === "typescript") {
    extensions.push("tseslint.configs.recommended");
    if (request.profile === "strict")
      extensions.push("tseslint.configs.strict");
  }
  if (request.react) {
    extensions.push("react.configs.flat.recommended");
    if (request.reactRuntime === "automatic")
      extensions.push(`react.configs.flat["jsx-runtime"]`);
  }

  const fileExtensions = ["js", "cjs", "mjs"];
  if (request.react) fileExtensions.push("jsx");
  if (request.language === "typescript")
    fileExtensions.push("ts", "cts", "mts", ...(request.react ? ["tsx"] : []));

  const globalSets =
    request.environment === "both"
      ? ["browser", "node"]
      : [request.environment];
  const blocks: string[] = [];
  if (patterns.length > 0) {
    blocks.push(
      `  {\n    name: "generated/ignores",\n    ignores: [\n${quotedList(patterns, "      ")}\n    ],\n  },`,
    );
  }
  const baseLines = [
    `  {`,
    `    name: "generated/base",`,
    `    files: ["**/*.{${fileExtensions.join(",")}}"],`,
    `    extends: [`,
    ...extensions.map((extension) => `      ${extension},`),
    `    ],`,
    `    languageOptions: {`,
    `      ecmaVersion: "latest",`,
    `      sourceType: "module",`,
    `      globals: {`,
    ...globalSets.map((globalSet) => `        ...globals.${globalSet},`),
    `      },`,
    `    },`,
  ];
  if (request.react) {
    baseLines.push(
      `    settings: {`,
      `      react: { version: "detect" },`,
      `    },`,
    );
  }
  if (request.profile === "strict") {
    baseLines.push(
      `    rules: {`,
      `      eqeqeq: ["error", "always", { null: "ignore" }],`,
      `      "no-console": "warn",`,
      `      "no-var": "error",`,
      `      "prefer-const": "error",`,
      `    },`,
    );
  }
  baseLines.push(`  },`);
  blocks.push(baseLines.join("\n"));

  const content = `// @ts-check\n${imports.join("\n")}\n\nexport default defineConfig([\n${blocks.join("\n")}\n]);\n`;
  const measurement = measureProjectConfigOutput(
    content,
    "The generated ESLint config exceeds 256 KiB.",
  );
  if (!measurement.ok) return measurement;
  return {
    ok: true,
    value: {
      schemaVersion: 1,
      kind: "eslint",
      content,
      fileName: "eslint.config.mjs",
      ...measurement.value,
      requiredPackages,
      installCommand: `pnpm add -D ${requiredPackages.join(" ")}`,
      ignorePatternCount: patterns.length,
    },
  };
}
