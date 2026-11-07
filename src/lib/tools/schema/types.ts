export type SchemaMode = "validate" | "generate" | "mock";

export interface SchemaToolInput {
  mode: SchemaMode;
  schemaText?: string;
  dataText?: string;
  sampleText?: string;
  count?: number;
  seed?: number;
}

export interface SchemaIssue {
  instancePath: string;
  schemaPath: string;
  message: string;
}

export interface SchemaToolOutput {
  text: string;
  fileName: string;
  mimeType: "application/json";
  valid?: boolean;
  issues?: SchemaIssue[];
}
