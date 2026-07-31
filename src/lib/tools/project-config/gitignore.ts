import type { ToolExecutionResult } from "@/lib/tools/types";
import {
  maximumProjectConfigCustomLines,
  maximumProjectConfigInputBytes,
  maximumProjectConfigLineBytes,
  maximumProjectConfigOutputBytes,
  type GeneratedProjectConfig,
} from "./types";

export const gitignorePresetIds = [
  "node",
  "python",
  "java",
  "go",
  "rust",
  "macos",
  "windows",
  "jetbrains",
  "vscode",
] as const;

export type GitignorePresetId = (typeof gitignorePresetIds)[number];

export interface GitignoreRequest {
  version: 1;
  presets: GitignorePresetId[];
  includeComments: boolean;
  customPatterns: string;
}

export interface GeneratedGitignore extends GeneratedProjectConfig {
  kind: "gitignore";
  fileName: ".gitignore";
  presetCount: number;
  patternCount: number;
  customPatternCount: number;
  duplicateCount: number;
}

const templates: Record<GitignorePresetId, readonly string[]> = {
  node: [
    "node_modules/",
    ".pnp",
    ".pnp.js",
    "npm-debug.log*",
    "yarn-debug.log*",
    "pnpm-debug.log*",
    ".next/",
    "dist/",
    "coverage/",
    ".env*.local",
  ],
  python: [
    "__pycache__/",
    "*.py[cod]",
    "*$py.class",
    ".Python",
    ".venv/",
    "venv/",
    "build/",
    "dist/",
    "*.egg-info/",
    ".pytest_cache/",
    ".mypy_cache/",
  ],
  java: [
    "*.class",
    "*.jar",
    "*.war",
    "*.ear",
    ".gradle/",
    "build/",
    "target/",
    "out/",
    ".settings/",
    ".classpath",
    ".project",
  ],
  go: [
    "*.exe",
    "*.exe~",
    "*.dll",
    "*.so",
    "*.dylib",
    "*.test",
    "*.out",
    "vendor/",
  ],
  rust: ["target/", "Cargo.lock", "**/*.rs.bk"],
  macos: [
    ".DS_Store",
    ".AppleDouble",
    ".LSOverride",
    "Icon\r",
    "._*",
    ".Spotlight-V100",
    ".Trashes",
  ],
  windows: [
    "Thumbs.db",
    "Thumbs.db:encryptable",
    "ehthumbs.db",
    "Desktop.ini",
    "$RECYCLE.BIN/",
    "*.lnk",
  ],
  jetbrains: [".idea/", "*.iml", "*.ipr", "*.iws", "out/"],
  vscode: [
    ".vscode/*",
    "!.vscode/settings.json",
    "!.vscode/tasks.json",
    "!.vscode/launch.json",
    "!.vscode/extensions.json",
    "*.code-workspace",
  ],
};

function fail(
  code: "EMPTY_INPUT" | "INVALID_INPUT" | "LIMIT_EXCEEDED",
  message: string,
  path: string,
): ToolExecutionResult<never> {
  return { ok: false, error: { code, message, path } };
}

export function generateGitignore(
  request: GitignoreRequest,
): ToolExecutionResult<GeneratedGitignore> {
  if (!request || request.version !== 1)
    return fail("INVALID_INPUT", "Use Gitignore request version 1.", "version");
  if (
    !Array.isArray(request.presets) ||
    typeof request.includeComments !== "boolean" ||
    typeof request.customPatterns !== "string"
  )
    return fail(
      "INVALID_INPUT",
      "The Gitignore request is malformed.",
      "request",
    );
  const inputBytes = new TextEncoder().encode(
    request.customPatterns,
  ).byteLength;
  if (inputBytes > maximumProjectConfigInputBytes)
    return fail(
      "LIMIT_EXCEEDED",
      "Custom patterns must not exceed 64 KiB.",
      "customPatterns",
    );
  if (request.customPatterns.includes("\0"))
    return fail(
      "INVALID_INPUT",
      "Custom patterns must not contain NUL.",
      "customPatterns",
    );
  const requested = new Set<GitignorePresetId>();
  for (const [index, preset] of request.presets.entries()) {
    if (!gitignorePresetIds.includes(preset))
      return fail(
        "INVALID_INPUT",
        "Choose a supported Gitignore preset.",
        `presets.${index}`,
      );
    requested.add(preset);
  }
  const custom = request.customPatterns
    .replaceAll("\r\n", "\n")
    .replaceAll("\r", "\n")
    .split("\n")
    .filter((line) => line !== "");
  if (custom.length > maximumProjectConfigCustomLines)
    return fail(
      "LIMIT_EXCEEDED",
      "Use no more than 500 custom patterns.",
      "customPatterns",
    );
  for (const [index, line] of custom.entries()) {
    if (
      new TextEncoder().encode(line).byteLength > maximumProjectConfigLineBytes
    )
      return fail(
        "LIMIT_EXCEEDED",
        "Each custom pattern must not exceed 512 bytes.",
        `customPatterns.${index}`,
      );
  }
  if (requested.size === 0 && custom.length === 0)
    return fail(
      "EMPTY_INPUT",
      "Choose a preset or enter a custom pattern.",
      "presets",
    );

  const lines: string[] = [];
  const patterns = new Set<string>();
  let duplicateCount = 0;
  function addPattern(pattern: string) {
    if (patterns.has(pattern)) {
      duplicateCount += 1;
      return;
    }
    patterns.add(pattern);
    lines.push(pattern);
  }
  for (const preset of gitignorePresetIds) {
    if (!requested.has(preset)) continue;
    if (lines.length > 0) lines.push("");
    if (request.includeComments) lines.push(`# ${preset}`);
    for (const pattern of templates[preset]) addPattern(pattern);
  }
  if (custom.length > 0) {
    if (lines.length > 0) lines.push("");
    if (request.includeComments) lines.push("# custom");
    for (const pattern of custom) addPattern(pattern);
  }
  while (lines.at(-1) === "") lines.pop();
  const content = `${lines.join("\n")}\n`;
  const outputBytes = new TextEncoder().encode(content).byteLength;
  if (outputBytes > maximumProjectConfigOutputBytes)
    return fail(
      "LIMIT_EXCEEDED",
      "The generated .gitignore exceeds 256 KiB.",
      "output",
    );
  return {
    ok: true,
    value: {
      schemaVersion: 1,
      kind: "gitignore",
      content,
      fileName: ".gitignore",
      lineCount: lines.length,
      outputBytes,
      presetCount: requested.size,
      patternCount: patterns.size,
      customPatternCount: custom.length,
      duplicateCount,
    },
  };
}
