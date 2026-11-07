import type {
  ConfigDiagnostic,
  ConfigDiagnosticSummary,
} from "@/lib/tools/config-diagnostics/types";

export type KubernetesResourceCategory =
  "workload" | "service" | "config-map" | "secret" | "other";

export interface KubernetesField {
  path: string;
  label: string;
  value: string;
  line: number;
  column: number;
  sensitive: boolean;
}

export interface RedactedKubernetesField extends Omit<
  KubernetesField,
  "value"
> {
  value?: never;
}

export interface KubernetesResource {
  document: number;
  apiVersion: string;
  kind: string;
  name: string;
  namespace: string;
  category: KubernetesResourceCategory;
  line: number;
  containerCount: number;
}

export interface KubernetesContainer {
  document: number;
  resourceKind: string;
  role: "container" | "init-container" | "ephemeral-container";
  index: number;
  line: number;
}

export interface RedactedKubernetesResource extends Omit<
  KubernetesResource,
  "apiVersion" | "kind" | "name" | "namespace"
> {
  apiVersion?: never;
  kind?: never;
  name?: never;
  namespace?: never;
}

export interface RedactedKubernetesContainer extends Omit<
  KubernetesContainer,
  "resourceKind"
> {
  resourceKind?: never;
}

export interface KubernetesInspection {
  documentCount: number;
  resources: KubernetesResource[];
  containers: KubernetesContainer[];
  fields: KubernetesField[];
  diagnostics: ConfigDiagnostic[];
  summary: ConfigDiagnosticSummary;
  report: string;
}

export interface RedactedKubernetesInspection {
  documentCount: number;
  resources: RedactedKubernetesResource[];
  containers: RedactedKubernetesContainer[];
  fields: RedactedKubernetesField[];
  diagnostics: ConfigDiagnostic[];
  summary: ConfigDiagnosticSummary;
  report: string;
}
