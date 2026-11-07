export type CodegenSourceFormat = "json" | "yaml" | "xml";
export type CodegenLanguage =
  "typescript" | "javascript" | "go" | "java" | "python" | "csharp" | "rust";
export interface CodegenInput {
  sourceFormat: CodegenSourceFormat;
  language: CodegenLanguage;
  rootName: string;
  text: string;
}
export interface CodegenOutput {
  text: string;
  fileName: string;
  mimeType: "text/plain";
}
