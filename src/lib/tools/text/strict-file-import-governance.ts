import { aesGcmEnvelopeTextByteLimit } from "@/lib/tools/aes-gcm/transform";
import { maximumConfigInputBytes } from "@/lib/tools/config-diagnostics/file";
import { maximumSensitiveDataInputBytes } from "@/lib/tools/sensitive-data/types";
import { maximumSvgInputBytes } from "@/lib/tools/svg-safety/types";
import { maxTextInputBytes } from "./types";

export type StrictFileImportRetention =
  | "existing-opt-in-after-edit"
  | "session-opt-in-after-edit"
  | "sanitized-opt-in-after-edit"
  | "zero";

export interface StrictFileImportPolicyContract {
  extensions: readonly string[];
  fileNames?: readonly string[];
  mimeTypes: readonly string[];
  mimePrefixes?: readonly string[];
}

const plainText = ["text/plain"] as const;
const broadTextExtensions = [
  ".txt",
  ".md",
  ".markdown",
  ".log",
  ".csv",
] as const;
const broadTextMimes = [
  "text/plain",
  "text/markdown",
  "text/x-markdown",
  "text/csv",
] as const;

export const strictFileImportPolicies = {
  json: {
    extensions: [".json"],
    mimeTypes: ["application/json", "text/json"],
  },
  yaml: {
    extensions: [".yaml", ".yml"],
    mimeTypes: [
      "application/yaml",
      "application/x-yaml",
      "text/yaml",
      "text/x-yaml",
    ],
  },
  xml: {
    extensions: [".xml"],
    mimeTypes: ["application/xml", "text/xml"],
  },
  toml: {
    extensions: [".toml"],
    mimeTypes: ["application/toml", "text/toml", "text/plain"],
  },
  ini: {
    extensions: [".ini"],
    mimeTypes: ["application/ini", "text/ini", "text/plain"],
  },
  properties: {
    extensions: [".properties"],
    mimeTypes: ["text/x-java-properties", "text/plain"],
  },
  "code-html": {
    extensions: [".html", ".htm"],
    mimeTypes: ["text/html", "text/plain"],
  },
  "code-css": {
    extensions: [".css"],
    mimeTypes: ["text/css", "text/plain"],
  },
  "code-javascript": {
    extensions: [".js", ".jsx", ".mjs", ".cjs"],
    mimeTypes: [
      "text/javascript",
      "application/javascript",
      "text/ecmascript",
      "application/ecmascript",
      "text/plain",
    ],
  },
  "code-sql": {
    extensions: [".sql"],
    mimeTypes: ["application/sql", "text/sql", "text/plain"],
  },
  "code-markdown": {
    extensions: [".md", ".markdown"],
    mimeTypes: ["text/markdown", "text/x-markdown", "text/plain"],
  },
  markdown: {
    extensions: [".md", ".markdown", ".txt"],
    mimeTypes: ["text/markdown", "text/x-markdown", "text/plain"],
  },
  html: {
    extensions: [".html", ".htm", ".txt"],
    mimeTypes: ["text/html", "text/plain"],
  },
  diff: {
    extensions: [".txt", ".md", ".js", ".ts", ".css", ".html", ".sql"],
    mimeTypes: [
      "application/javascript",
      "application/sql",
      "text/plain",
      "text/markdown",
      "text/javascript",
      "text/css",
      "text/html",
      "text/sql",
    ],
    mimePrefixes: ["text/"],
  },
  conflict: {
    extensions: [
      ".txt",
      ".md",
      ".js",
      ".jsx",
      ".ts",
      ".tsx",
      ".css",
      ".html",
      ".json",
      ".yaml",
      ".yml",
    ],
    mimeTypes: [
      "application/javascript",
      "application/json",
      "application/yaml",
      "application/x-yaml",
      "text/plain",
    ],
    mimePrefixes: ["text/"],
  },
  "broad-text": {
    extensions: broadTextExtensions,
    mimeTypes: broadTextMimes,
    mimePrefixes: ["text/"],
  },
  regex: {
    extensions: [".txt", ".md", ".markdown", ".log", ".csv", ".tsv"],
    mimeTypes: [...broadTextMimes, "text/tab-separated-values"],
    mimePrefixes: ["text/"],
  },
  escape: {
    extensions: [
      ".txt",
      ".html",
      ".htm",
      ".js",
      ".jsx",
      ".mjs",
      ".cjs",
      ".ts",
      ".tsx",
      ".json",
      ".xml",
      ".css",
      ".md",
      ".markdown",
      ".log",
    ],
    mimeTypes: [
      "text/plain",
      "text/html",
      "text/javascript",
      "application/javascript",
      "application/json",
      "application/xml",
      "text/xml",
      "text/css",
      "text/markdown",
      "text/x-markdown",
    ],
    mimePrefixes: ["text/"],
  },
  generator: {
    extensions: [
      ".txt",
      ".md",
      ".markdown",
      ".log",
      ".csv",
      ".tsv",
      ".html",
      ".htm",
      ".css",
      ".js",
      ".jsx",
      ".mjs",
      ".cjs",
      ".ts",
      ".tsx",
      ".json",
      ".xml",
      ".yaml",
      ".yml",
      ".toml",
      ".ini",
      ".properties",
      ".sql",
      ".py",
      ".rb",
      ".go",
      ".rs",
      ".java",
      ".kt",
      ".swift",
      ".sh",
      ".bash",
      ".zsh",
      ".ps1",
    ],
    mimeTypes: [
      "text/plain",
      "text/markdown",
      "text/x-markdown",
      "text/csv",
      "text/tab-separated-values",
      "application/javascript",
      "application/typescript",
      "application/json",
      "application/xml",
      "application/yaml",
      "application/toml",
      "application/sql",
      "video/mp2t",
    ],
    mimePrefixes: ["text/"],
  },
  url: {
    extensions: [
      ".txt",
      ".url",
      ".uri",
      ".md",
      ".markdown",
      ".log",
      ".csv",
      ".tsv",
    ],
    mimeTypes: [
      "text/plain",
      "text/uri-list",
      "text/markdown",
      "text/x-markdown",
      "text/csv",
      "text/tab-separated-values",
    ],
    mimePrefixes: ["text/"],
  },
  jose: {
    extensions: [".txt", ".json", ".jwt", ".jws", ".jwe", ".token"],
    mimeTypes: [
      "text/plain",
      "application/json",
      "application/jwt",
      "application/jose",
      "application/jose+json",
    ],
    mimePrefixes: ["text/"],
  },
  punycode: {
    extensions: [".txt", ".csv", ".tsv", ".url", ".uri", ".idn"],
    mimeTypes: [
      "text/plain",
      "text/csv",
      "text/tab-separated-values",
      "text/uri-list",
    ],
    mimePrefixes: ["text/"],
  },
  "aes-envelope": {
    extensions: [".json"],
    mimeTypes: ["application/json", "application/jose+json", "text/plain"],
  },
  "secret-scan": {
    extensions: [".txt", ".log", ".json", ".env", ".yaml", ".yml"],
    mimeTypes: [
      "text/plain",
      "application/json",
      "application/yaml",
      "text/yaml",
    ],
  },
  "personal-scan": {
    extensions: [".txt", ".log", ".json", ".csv", ".tsv"],
    mimeTypes: [
      "text/plain",
      "application/json",
      "text/csv",
      "text/tab-separated-values",
    ],
  },
  redactor: {
    extensions: [
      ".txt",
      ".log",
      ".json",
      ".csv",
      ".tsv",
      ".env",
      ".yaml",
      ".yml",
    ],
    mimeTypes: [
      "text/plain",
      "application/json",
      "text/csv",
      "text/tab-separated-values",
      "application/yaml",
      "text/yaml",
    ],
  },
  connection: { extensions: [".txt", ".conf"], mimeTypes: plainText },
  dotenv: { extensions: [".env"], mimeTypes: plainText },
  dockerfile: {
    extensions: [".dockerfile"],
    fileNames: ["Dockerfile"],
    mimeTypes: plainText,
  },
  "devops-yaml": {
    extensions: [".yaml", ".yml"],
    mimeTypes: ["application/yaml", "text/yaml", "text/plain"],
  },
  svg: {
    extensions: [".svg"],
    mimeTypes: ["image/svg+xml", "text/xml", "application/xml"],
  },
} as const satisfies Record<string, StrictFileImportPolicyContract>;

type PolicyName = keyof typeof strictFileImportPolicies;

interface StrictFileImportFieldContract {
  field: string;
  policies: readonly PolicyName[];
}

export interface StrictFileImportToolContract {
  toolSlug: string;
  fields: readonly StrictFileImportFieldContract[];
  maximumBytes: number;
  retention: StrictFileImportRetention;
}

const oneField = (field: string, policy: PolicyName) =>
  [{ field, policies: [policy] }] as const;

export const strictFileImportTools = [
  ...(["json", "yaml", "xml", "toml", "ini", "properties"] as const).map(
    (format) => ({
      toolSlug: `${format}-formatter`,
      fields: oneField("input", format),
      maximumBytes: maxTextInputBytes,
      retention: "existing-opt-in-after-edit" as const,
    }),
  ),
  {
    toolSlug: "code-formatter",
    fields: [
      {
        field: "code input",
        policies: [
          "code-html",
          "code-css",
          "code-javascript",
          "code-sql",
          "code-markdown",
        ],
      },
    ],
    maximumBytes: maxTextInputBytes,
    retention: "existing-opt-in-after-edit",
  },
  {
    toolSlug: "markdown-workbench",
    fields: [
      { field: "Markdown input", policies: ["markdown"] },
      { field: "HTML input", policies: ["html"] },
    ],
    maximumBytes: maxTextInputBytes,
    retention: "existing-opt-in-after-edit",
  },
  {
    toolSlug: "text-diff",
    fields: [
      { field: "Original", policies: ["diff"] },
      { field: "Changed", policies: ["diff"] },
    ],
    maximumBytes: maxTextInputBytes,
    retention: "existing-opt-in-after-edit",
  },
  {
    toolSlug: "merge-conflict-resolver",
    fields: oneField("Conflicted text", "conflict"),
    maximumBytes: maxTextInputBytes,
    retention: "existing-opt-in-after-edit",
  },
  ...(
    ["text-case-converter", "line-processor", "text-statistics"] as const
  ).map((toolSlug) => ({
    toolSlug,
    fields: oneField("Input", "broad-text"),
    maximumBytes: maxTextInputBytes,
    retention: "existing-opt-in-after-edit" as const,
  })),
  ...(
    [
      ["regex-tester", "Test text", "regex"],
      ["text-escape", "Input", "escape"],
      ["text-generator", "Source text", "generator"],
      ["url-encoder", "Source text", "url"],
    ] as const
  ).map(([toolSlug, field, policy]) => ({
    toolSlug,
    fields: oneField(field, policy),
    maximumBytes: maxTextInputBytes,
    retention: "existing-opt-in-after-edit" as const,
  })),
  {
    toolSlug: "jose-inspector",
    fields: oneField("JOSE token", "jose"),
    maximumBytes: maxTextInputBytes,
    retention: "session-opt-in-after-edit",
  },
  {
    toolSlug: "punycode-converter",
    fields: oneField("Source text", "punycode"),
    maximumBytes: maxTextInputBytes,
    retention: "session-opt-in-after-edit",
  },
  {
    toolSlug: "aes-gcm",
    fields: oneField("Envelope JSON", "aes-envelope"),
    maximumBytes: aesGcmEnvelopeTextByteLimit,
    retention: "session-opt-in-after-edit",
  },
  {
    toolSlug: "secret-scanner",
    fields: oneField("Text to scan", "secret-scan"),
    maximumBytes: maximumSensitiveDataInputBytes,
    retention: "zero",
  },
  {
    toolSlug: "personal-data-scanner",
    fields: oneField("Text to scan", "personal-scan"),
    maximumBytes: maximumSensitiveDataInputBytes,
    retention: "zero",
  },
  {
    toolSlug: "text-redactor",
    fields: oneField("Source text", "redactor"),
    maximumBytes: maximumSensitiveDataInputBytes,
    retention: "zero",
  },
  {
    toolSlug: "database-connection-inspector",
    fields: oneField("Database connection string", "connection"),
    maximumBytes: maximumConfigInputBytes,
    retention: "sanitized-opt-in-after-edit",
  },
  ...(
    [
      ["env-inspector", "dotenv input", "dotenv"],
      ["dockerfile-analyzer", "Dockerfile input", "dockerfile"],
      ["docker-compose-analyzer", "Docker Compose YAML input", "devops-yaml"],
      ["kubernetes-manifest-analyzer", "Kubernetes YAML input", "devops-yaml"],
    ] as const
  ).map(([toolSlug, field, policy]) => ({
    toolSlug,
    fields: oneField(field, policy),
    maximumBytes: maximumConfigInputBytes,
    retention: "sanitized-opt-in-after-edit" as const,
  })),
  ...(
    ["svg-sanitizer", "svg-formatter-minifier", "svg-converter"] as const
  ).map((toolSlug) => ({
    toolSlug,
    fields: oneField("SVG source", "svg"),
    maximumBytes: maximumSvgInputBytes,
    retention: "zero" as const,
  })),
] as const satisfies readonly StrictFileImportToolContract[];

export const deliberateFileTextSourceFiles = [
  "src/features/tools/base-encoder/base-encoder.tsx",
  "src/features/tools/binary-serialization/binary-serialization.tsx",
  "src/features/tools/mail-encoding/mail-encoding.tsx",
] as const;

export const strictFileImporterSourceFiles = [
  "src/features/tools/aes-gcm/aes-gcm-workbench.tsx",
  "src/features/tools/code-formatter/code-formatter.tsx",
  "src/features/tools/data-format/data-formatter.tsx",
  "src/features/tools/database-connection-inspector/database-connection-inspector.tsx",
  "src/features/tools/docker-compose-analyzer/docker-compose-analyzer.tsx",
  "src/features/tools/dockerfile-analyzer/dockerfile-analyzer.tsx",
  "src/features/tools/env-inspector/env-inspector.tsx",
  "src/features/tools/jose-inspector/jose-inspector.tsx",
  "src/features/tools/kubernetes-manifest-analyzer/kubernetes-manifest-analyzer.tsx",
  "src/features/tools/markdown-workbench/markdown-workbench.tsx",
  "src/features/tools/merge-conflict-resolver/merge-conflict-resolver.tsx",
  "src/features/tools/punycode-converter/punycode-converter.tsx",
  "src/features/tools/regex-tester/regex-tester.tsx",
  "src/features/tools/sensitive-data-scanner/sensitive-data-scanner.tsx",
  "src/features/tools/svg-converter/svg-converter.tsx",
  "src/features/tools/svg-formatter-minifier/svg-formatter-minifier.tsx",
  "src/features/tools/svg-sanitizer/svg-sanitizer.tsx",
  "src/features/tools/text-diff/text-diff-tool.tsx",
  "src/features/tools/text-escape/text-escape.tsx",
  "src/features/tools/text-generator/text-generator.tsx",
  "src/features/tools/text/strict-text-file-import.tsx",
  "src/features/tools/text/text-tool-shared.tsx",
  "src/features/tools/text-redactor/text-redactor.tsx",
  "src/features/tools/url-encoder/url-encoder.tsx",
] as const;
