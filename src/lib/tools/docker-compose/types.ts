import type {
  ConfigDiagnostic,
  ConfigDiagnosticSummary,
} from "@/lib/tools/config-diagnostics/types";

export type DockerComposeResourceKind =
  "network" | "volume" | "secret" | "config";

export interface DockerComposeField {
  path: string;
  label: string;
  value: string;
  line: number;
  column: number;
  sensitive: boolean;
}

export interface RedactedDockerComposeField extends Omit<
  DockerComposeField,
  "value"
> {
  value?: never;
}

export interface DockerComposeService {
  name: string;
  line: number;
  fieldCount: number;
  dependencyCount: number;
  networkCount: number;
  volumeCount: number;
  portCount: number;
}

export interface DockerComposeResource {
  kind: DockerComposeResourceKind;
  name: string;
  line: number;
}

export interface DockerComposeInspection {
  services: DockerComposeService[];
  resources: DockerComposeResource[];
  fields: DockerComposeField[];
  diagnostics: ConfigDiagnostic[];
  summary: ConfigDiagnosticSummary;
  report: string;
}

export interface RedactedDockerComposeInspection {
  services: DockerComposeService[];
  resources: DockerComposeResource[];
  fields: RedactedDockerComposeField[];
  diagnostics: ConfigDiagnostic[];
  summary: ConfigDiagnosticSummary;
  report: string;
}
