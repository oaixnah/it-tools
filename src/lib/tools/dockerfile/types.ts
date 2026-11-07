import type {
  ConfigDiagnostic,
  ConfigDiagnosticSummary,
} from "@/lib/tools/config-diagnostics/types";

export type DockerfileRuntimeForm = "exec" | "shell";

export interface DockerfileInstruction {
  keyword: string;
  argument: string;
  line: number;
  endLine: number;
  stage: number | null;
  sensitive: boolean;
  multiline: boolean;
  runtimeForm?: DockerfileRuntimeForm;
}

export interface RedactedDockerfileInstruction extends Omit<
  DockerfileInstruction,
  "argument"
> {
  argument?: never;
}

export interface DockerfileInspection {
  instructions: DockerfileInstruction[];
  stageCount: number;
  diagnostics: ConfigDiagnostic[];
  summary: ConfigDiagnosticSummary;
  report: string;
}

export interface RedactedDockerfileInspection {
  instructions: RedactedDockerfileInstruction[];
  stageCount: number;
  diagnostics: ConfigDiagnostic[];
  summary: ConfigDiagnosticSummary;
  report: string;
}
