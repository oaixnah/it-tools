import type { ToolExecutionResult } from "@/lib/tools/types";
import {
  measureProjectConfigOutput,
  projectConfigFailure,
  type GeneratedProjectConfig,
} from "./types";

export const prettierOverrideIds = ["markdown", "json", "yaml"] as const;
export type PrettierOverrideId = (typeof prettierOverrideIds)[number];
export type PrettierConfigFormat = "json" | "mjs";
export interface PrettierConfigRequest {
  version: 1;
  format: PrettierConfigFormat;
  printWidth: 80 | 100 | 120;
  tabWidth: 2 | 4 | 8;
  useTabs: boolean;
  semi: boolean;
  singleQuote: boolean;
  trailingComma: "none" | "es5" | "all";
  bracketSpacing: boolean;
  arrowParens: "always" | "avoid";
  endOfLine: "lf" | "crlf" | "auto";
  overrides: PrettierOverrideId[];
}
export interface GeneratedPrettierConfig extends GeneratedProjectConfig {
  kind: "prettier";
  fileName: ".prettierrc.json" | "prettier.config.mjs";
  format: PrettierConfigFormat;
  overrideCount: number;
}

export function generatePrettierConfig(
  request: PrettierConfigRequest,
): ToolExecutionResult<GeneratedPrettierConfig> {
  if (!request || request.version !== 1)
    return projectConfigFailure(
      "INVALID_INPUT",
      "Use Prettier config request version 1.",
      "version",
    );
  if (!["json", "mjs"].includes(request.format))
    return projectConfigFailure(
      "INVALID_INPUT",
      "Choose JSON or ESM output.",
      "format",
    );
  if (![80, 100, 120].includes(request.printWidth))
    return projectConfigFailure(
      "INVALID_INPUT",
      "Choose a print width of 80, 100, or 120.",
      "printWidth",
    );
  if (![2, 4, 8].includes(request.tabWidth))
    return projectConfigFailure(
      "INVALID_INPUT",
      "Choose a tab width of 2, 4, or 8.",
      "tabWidth",
    );
  for (const key of [
    "useTabs",
    "semi",
    "singleQuote",
    "bracketSpacing",
  ] as const)
    if (typeof request[key] !== "boolean")
      return projectConfigFailure(
        "INVALID_INPUT",
        `Choose a valid ${key} value.`,
        key,
      );
  if (!["none", "es5", "all"].includes(request.trailingComma))
    return projectConfigFailure(
      "INVALID_INPUT",
      "Choose a supported trailing-comma policy.",
      "trailingComma",
    );
  if (!["always", "avoid"].includes(request.arrowParens))
    return projectConfigFailure(
      "INVALID_INPUT",
      "Choose a supported arrow-parentheses policy.",
      "arrowParens",
    );
  if (!["lf", "crlf", "auto"].includes(request.endOfLine))
    return projectConfigFailure(
      "INVALID_INPUT",
      "Choose a supported end-of-line policy.",
      "endOfLine",
    );
  if (!Array.isArray(request.overrides))
    return projectConfigFailure(
      "INVALID_INPUT",
      "Choose valid overrides.",
      "overrides",
    );
  const selected = new Set<PrettierOverrideId>();
  for (const [index, value] of request.overrides.entries()) {
    if (!prettierOverrideIds.includes(value))
      return projectConfigFailure(
        "INVALID_INPUT",
        "Choose a supported Prettier override.",
        `overrides.${index}`,
      );
    selected.add(value);
  }
  const config: Record<string, unknown> = {
    printWidth: request.printWidth,
    tabWidth: request.tabWidth,
    useTabs: request.useTabs,
    semi: request.semi,
    singleQuote: request.singleQuote,
    trailingComma: request.trailingComma,
    bracketSpacing: request.bracketSpacing,
    arrowParens: request.arrowParens,
    endOfLine: request.endOfLine,
  };
  const overrideDefinitions: Record<PrettierOverrideId, object> = {
    markdown: { files: "*.md", options: { proseWrap: "preserve" } },
    json: { files: ["*.json", "*.jsonc"], options: { tabWidth: 2 } },
    yaml: { files: ["*.yml", "*.yaml"], options: { singleQuote: true } },
  };
  const overrides = prettierOverrideIds
    .filter((id) => selected.has(id))
    .map((id) => overrideDefinitions[id]);
  if (overrides.length > 0) config.overrides = overrides;
  const json = JSON.stringify(config, null, 2);
  const content =
    request.format === "json"
      ? `${json}\n`
      : `/** @type {import("prettier").Config} */\nconst config = ${json};\n\nexport default config;\n`;
  const measurement = measureProjectConfigOutput(
    content,
    "The generated Prettier config exceeds 256 KiB.",
  );
  if (!measurement.ok) return measurement;
  return {
    ok: true,
    value: {
      schemaVersion: 1,
      kind: "prettier",
      content,
      fileName:
        request.format === "json" ? ".prettierrc.json" : "prettier.config.mjs",
      format: request.format,
      ...measurement.value,
      overrideCount: overrides.length,
    },
  };
}
