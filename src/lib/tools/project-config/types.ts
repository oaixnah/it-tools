export const maximumProjectConfigInputBytes = 64 * 1024;
export const maximumProjectConfigOutputBytes = 256 * 1024;
export const maximumProjectConfigCustomLines = 500;
export const maximumProjectConfigLineBytes = 512;

export type ProjectConfigKind =
  "gitignore" | "editorconfig" | "prettier" | "eslint";

export interface GeneratedProjectConfig {
  schemaVersion: 1;
  kind: ProjectConfigKind;
  content: string;
  fileName: string;
  lineCount: number;
  outputBytes: number;
}
