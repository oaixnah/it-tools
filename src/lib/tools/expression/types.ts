export type ExpressionEngine =
  "jsonpath" | "jmespath" | "jq" | "xpath" | "xslt";
export interface ExpressionInput {
  engine: ExpressionEngine;
  source: string;
  expression: string;
  namespaces?: string;
  parameters?: string;
}
export interface ExpressionOutput {
  text: string;
  fileName: string;
  mimeType: string;
  exitCode?: number;
}
